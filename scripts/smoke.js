// Smoke test: boots the real server, hits HTTP routes, and drives a full
// ConversationRelay WebSocket call (setup -> prompt... -> booking). Exit 1 on failure.
import { createConnection } from 'node:net';
import { randomBytes } from 'node:crypto';
import { createApp } from '../src/server.js';
import { encodeFrame, decodeFrame } from '../src/websocket.js';

const server = createApp({});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;
let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`); if (!ok) failures++; };

try {
  const health = await (await fetch(`${base}/health`)).json();
  check('GET /health', health.status === 'ok', health.mode);
  check('health lists 6 services + 23 languages', health.services?.length === 6 && health.languages?.length === 23,
    `services=${health.services?.length} languages=${health.languages?.length}`);

  const twiml = await (await fetch(`${base}/voice/incoming?lang=id`, { method: 'POST', body: 'CallSid=CA-test&From=%2B6281200000000' })).text();
  check('POST /voice/incoming returns ConversationRelay TwiML', twiml.includes('<ConversationRelay') && twiml.includes('id-ID') && twiml.includes('/ws'));

  const dash = await (await fetch(`${base}/dashboard`)).text();
  check('GET /dashboard renders', dash.includes('CareRelay') && dash.includes('Appointments'));
  check('dashboard shows emergency services', /Pemadam|Fire/i.test(dash) && /Ambulance|Ambulans/i.test(dash));

  // --- WebSocket ConversationRelay simulation ---
  const messages = [];
  const socket = createConnection(port, '127.0.0.1');
  await new Promise((resolve, reject) => {
    socket.once('error', reject);
    socket.write(
      `GET /ws HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
      `Sec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
    let buf = Buffer.alloc(0); let upgraded = false;
    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (!upgraded) {
        const idx = buf.indexOf('\r\n\r\n');
        if (idx === -1) return;
        check('WS upgrade 101', buf.subarray(0, idx).toString().includes('101'));
        buf = buf.subarray(idx + 4); upgraded = true; resolve();
      }
      for (;;) {
        const parsed = decodeFrame(buf);
        if (!parsed) break;
        buf = parsed.rest;
        if (parsed.frame.opcode === 0x1) { try { messages.push(JSON.parse(parsed.frame.payload.toString())); } catch { /* noop */ } }
      }
    });
  });

  // Client frames must be masked (RFC 6455) — build masked frames manually.
  const sendMasked = (obj) => {
    const payload = Buffer.from(JSON.stringify(obj));
    const mask = randomBytes(4);
    const masked = Buffer.from(payload.map((b, i) => b ^ mask[i % 4]));
    const header = payload.length < 126
      ? Buffer.from([0x81, 0x80 | payload.length])
      : Buffer.from([0x81, 0x80 | 126, payload.length >> 8, payload.length & 0xff]);
    socket.write(Buffer.concat([header, mask, masked]));
  };
  const waitFor = async (pred, label) => {
    for (let i = 0; i < 50; i++) { if (messages.some(pred)) { check(label, true); return true; } await new Promise((r) => setTimeout(r, 100)); }
    check(label, false, 'timeout'); return false;
  };

  sendMasked({ type: 'setup', sessionId: 'smoke-1', callSid: 'CA-smoke', from: '+6281200000000', to: '+15550000000', customParameters: { lang: 'en' } });
  sendMasked({ type: 'prompt', voicePrompt: 'Hello, I have a fever', lang: 'en-US', last: true });
  await waitFor((m) => m.type === 'text' && /How long/.test(m.token || ''), 'WS prompt -> asks duration');

  for (const say of ['two days', '7', 'adult', 'Jakarta', '1', 'My name is Smoke Tester']) {
    sendMasked({ type: 'prompt', voicePrompt: say, lang: 'en-US', last: true });
    await new Promise((r) => setTimeout(r, 150));
  }
  const booked = await waitFor((m) => m.type === 'text' && /booking code is CR-/.test(m.token || ''), 'WS full flow -> booking code spoken');
  check('WS booking completed', booked);
  await waitFor((m) => m.type === 'end', 'WS end message after booking');
  socket.destroy();

  const api = await (await fetch(`${base}/api/dashboard`)).json();
  check('GET /api/dashboard has 1 booking + 1 SMS queued', api.metrics.bookings === 1 && api.smsOutbox.length === 1,
    `bookings=${api.metrics.bookings} sms=${api.smsOutbox.length}`);

  const sim = await (await fetch(`${base}/api/simulate`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ service: 'fire', lang: 'id', turns: ['Tolong, kebakaran di pasar', 'Jalan Merdeka 10, Jakarta', 'satu ruangan', 'tidak ada yang terjebak', 'tidak ada tabung gas'] }),
  })).json();
  check('POST /api/simulate fire ID -> incident', /^FR-/.test(sim.incident?.code || ''), sim.incident?.code);
  const incidents = await (await fetch(`${base}/api/incidents?service=fire`)).json();
  check('GET /api/incidents?service=fire filter', incidents.length === 1 && incidents[0].service === 'fire');
} catch (err) {
  check('smoke run', false, String(err?.message || err));
} finally {
  server.close();
}
console.log(failures === 0 ? '\nSMOKE: ALL PASS' : `\nSMOKE: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
