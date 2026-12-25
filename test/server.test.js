import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';
import { incomingCallTwiml, connectStatusTwiml } from '../src/twiml.js';
import { encodeFrame, decodeFrame, acceptKey } from '../src/websocket.js';
import { resetStore } from '../src/store.js';
import { llmConfigured, classifyIntentWithLLM } from '../src/llm.js';

let server; let base;
before(async () => {
  resetStore();
  server = createApp({});
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test('TwiML: ConversationRelay with 3 languages + wss url', () => {
  const xml = incomingCallTwiml({ baseUrl: 'https://example.com', lang: 'id', env: {} });
  assert.match(xml, /<ConversationRelay url="wss:\/\/example\.com\/ws"/);
  assert.match(xml, /language="id-ID"/);
  assert.match(xml, /code="en-US"/); assert.match(xml, /code="es-ES"/);
  assert.match(xml, /dtmfDetection="true"/);
  assert.match(xml, /welcomeGreeting="Halo/);
});

test('connect-status: dial human when configured, fallback otherwise', () => {
  assert.match(connectStatusTwiml({ handoffData: '{}', env: { HUMAN_ESCALATION_NUMBER: '+15550001111' } }), /<Dial[^>]*>\+15550001111<\/Dial>/);
  assert.match(connectStatusTwiml({ handoffData: '{"reason":"red-flag:chest-pain"}', env: {} }), /emergency number/);
});

test('websocket frame codec round-trip + accept key', () => {
  const frame = encodeFrame('{"type":"prompt"}');
  const { frame: decoded, rest } = decodeFrame(frame);
  assert.equal(decoded.payload.toString(), '{"type":"prompt"}');
  assert.equal(rest.length, 0);
  assert.equal(acceptKey('dGhlIHNhbXBsZSBub25jZQ=='), 's3pPLMBiTxaQ9kYGzzhZRbK+xOo='); // RFC 6455 example
  assert.equal(decodeFrame(Buffer.from([0x81])), null); // incomplete
});

test('LLM layer: unconfigured => null, configured => allowlisted intent', async () => {
  assert.equal(llmConfigured({}), false);
  assert.equal(await classifyIntentWithLLM('book please', {}), null);
  const fakeFetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'book' } }] }) });
  assert.equal(await classifyIntentWithLLM('book please', { LLM_BASE_URL: 'https://x', LLM_API_KEY: 'k', LLM_MODEL: 'm' }, fakeFetch), 'book');
  const evilFetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'delete-everything' } }] }) });
  assert.equal(await classifyIntentWithLLM('x', { LLM_BASE_URL: 'https://x', LLM_API_KEY: 'k', LLM_MODEL: 'm' }, evilFetch), null);
});

test('HTTP routes: health, twiml, dashboard, sms cancel, 404', async () => {
  const health = await (await fetch(`${base}/health`)).json();
  assert.equal(health.status, 'ok'); assert.equal(health.mode, 'deterministic-demo');

  const twimlRes = await fetch(`${base}/voice/incoming`, { method: 'POST', body: 'CallSid=CA1' });
  assert.match(twimlRes.headers.get('content-type'), /text\/xml/);
  assert.match(await twimlRes.text(), /ConversationRelay/);

  const dash = await (await fetch(`${base}/dashboard`)).text();
  assert.match(dash, /One number\. Every emergency\. 23 languages\./);
  assert.match(dash, /Appointments/);

  const sms = await (await fetch(`${base}/sms/incoming`, { method: 'POST', body: new URLSearchParams({ Body: 'CANCEL CR-XXXXXX', From: '+1555' }) })).text();
  assert.match(sms, /<Message>/);

  assert.equal((await fetch(`${base}/nope`)).status, 404);
});
