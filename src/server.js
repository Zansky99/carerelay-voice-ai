// CareRelay server — zero dependencies, Node >= 20.
// Routes: POST /voice/incoming (TwiML) · WS /ws (ConversationRelay) ·
//         POST /voice/connect-status · POST /sms/incoming · GET /health · GET /dashboard · GET /api/*
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { incomingCallTwiml, connectStatusTwiml, smsReplyTwiml } from './twiml.js';
import { handleUpgrade } from './websocket.js';
import { createSession, handlePrompt, handleDtmf, endSession } from './conversation.js';
import { dashboardHtml, dashboardData } from './dashboard.js';
import { cancelAppointment, sendSmsFollowUp } from './tools.js';
import { store, audit } from './store.js';
import { t } from './i18n.js';
import { llmConfigured } from './llm.js';
import { SERVICES, SERVICE_IDS, serviceLabel } from './services.js';
import { LANGUAGES } from './i18n.js';

function baseUrl(req, env) {
  if (env.PUBLIC_BASE_URL) return env.PUBLIC_BASE_URL.replace(/\/$/, '');
  const proto = req.headers['x-forwarded-proto'] || 'http';
  return `${proto}://${req.headers.host}`;
}

async function readBody(req, limit = 64 * 1024) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw new Error('body too large'); chunks.push(c); }
  return Buffer.concat(chunks).toString('utf8');
}

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' });
  res.end(body);
}
const sendJson = (res, status, obj) => send(res, status, JSON.stringify(obj, null, 2), 'application/json; charset=utf-8');
const sendXml = (res, xml) => send(res, 200, xml, 'text/xml; charset=utf-8');

export function createApp(env = process.env) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;

      if (req.method === 'GET' && path === '/health') {
        return sendJson(res, 200, { status: 'ok', service: 'carerelay', mode: llmConfigured(env) ? 'llm-assisted' : 'deterministic-demo', uptimeSeconds: Math.round(process.uptime()), services: SERVICE_IDS, languages: Object.keys(LANGUAGES), metrics: store.metrics });
      }
      if (req.method === 'GET' && (path === '/' || path === '/dashboard')) {
        const filter = { service: url.searchParams.get('service') || '', priority: url.searchParams.get('priority') || '', status: url.searchParams.get('status') || '' };
        return send(res, 200, dashboardHtml(env, filter), 'text/html; charset=utf-8');
      }
      if (req.method === 'GET' && path === '/api/dashboard') return sendJson(res, 200, dashboardData(env));
      if (req.method === 'GET' && path === '/api/appointments') return sendJson(res, 200, dashboardData(env).appointments);
      if (req.method === 'GET' && path === '/api/incidents') {
        const f = { service: url.searchParams.get('service'), priority: url.searchParams.get('priority'), status: url.searchParams.get('status') };
        const list = dashboardData(env).incidents.filter((i) =>
          (!f.service || i.service === f.service) && (!f.priority || i.priority === f.priority) && (!f.status || i.status === f.status));
        return sendJson(res, 200, list);
      }
      if (req.method === 'POST' && path === '/api/simulate') {
        const body = JSON.parse(await readBody(req).catch(() => '{}') || '{}');
        const lang = LANGUAGES[body.lang] ? body.lang : 'en';
        const session = createSession({ sessionId: randomUUID(), from: '+15550000000', lang });
        session.state = 'menu';
        const turns = Array.isArray(body.turns) ? body.turns.slice(0, 20) : [];
        let last = null;
        // Optional service shortcut: first turn is the service keyword in English.
        const script = body.service && SERVICES[body.service] && body.service !== 'clinic' && !turns.length
          ? [serviceLabel(body.service, 'en')] : turns;
        for (const turn of script) {
          if (String(turn).startsWith('dtmf:')) last = await handleDtmf(session, String(turn).slice(5), env);
          else last = await handlePrompt(session, String(turn), env);
          if (last?.action) break;
        }
        return sendJson(res, 200, {
          transcript: session.transcript, state: session.state, lang: session.lang,
          service: session.service, action: last?.action || null,
          incident: session.incident || null, appointment: session.appointment || null,
          triage: session.triage || null,
        });
      }

      if (req.method === 'POST' && path === '/voice/incoming') {
        await readBody(req).catch(() => '');
        const lang = url.searchParams.get('lang') || 'en';
        audit('voice.incoming', { lang });
        return sendXml(res, incomingCallTwiml({ baseUrl: baseUrl(req, env), lang, env }));
      }
      if (req.method === 'POST' && path === '/voice/connect-status') {
        const params = new URLSearchParams(await readBody(req).catch(() => ''));
        return sendXml(res, connectStatusTwiml({ handoffData: params.get('HandoffData') || '', env }));
      }
      if (req.method === 'POST' && path === '/voice/status') {
        await readBody(req).catch(() => '');
        return send(res, 204, '');
      }
      if (req.method === 'POST' && path === '/sms/incoming') {
        const params = new URLSearchParams(await readBody(req).catch(() => ''));
        const body = (params.get('Body') || '').trim();
        const from = params.get('From') || 'unknown';
        const cancel = body.toUpperCase().match(/CANCEL\s+(CR-[A-Z0-9]{6})/);
        if (cancel) {
          const appt = cancelAppointment(cancel[1]);
          const msg = appt ? t(appt.lang).cancelled(appt.code) : t('en').noBooking;
          await sendSmsFollowUp({ to: from, body: msg, env });
          return sendXml(res, smsReplyTwiml(msg));
        }
        return sendXml(res, smsReplyTwiml('CareRelay: call our hotline to book or check symptoms. Reply CANCEL <code> to cancel a booking.'));
      }
      return sendJson(res, 404, { error: 'not found', routes: ['GET /health', 'GET /dashboard', 'GET /api/dashboard', 'GET /api/incidents', 'POST /api/simulate', 'POST /voice/incoming', 'WS /ws', 'POST /sms/incoming'] });
    } catch (err) {
      return sendJson(res, 500, { error: 'internal error' });
    }
  });

  server.on('upgrade', (req, socket) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== '/ws') { socket.destroy(); return; }
    handleUpgrade(req, socket, (conn) => {
      let session = null;
      const speak = (result) => {
        // Language switch first if needed, then stream tokens sentence-by-sentence.
        if (result.language) conn.send(JSON.stringify({ type: 'language', transcriptionLanguage: result.language, ttsLanguage: result.language }));
        result.texts.forEach((text, i) => {
          conn.send(JSON.stringify({ type: 'text', token: text, last: i === result.texts.length - 1, interruptible: true, preemptible: false }));
        });
        if (result.action === 'escalate' || result.action === 'end') {
          conn.send(JSON.stringify({ type: 'end', handoffData: result.handoffData || JSON.stringify({ reason: result.action }) }));
        }
      };
      conn.onMessage = async (raw) => {
        let msg;
        try { msg = JSON.parse(raw); } catch { return; }
        try {
          if (msg.type === 'setup') {
            session = createSession({
              sessionId: msg.sessionId || randomUUID(), callSid: msg.callSid,
              from: msg.from, to: msg.to, lang: msg.customParameters?.lang || 'en',
            });
            session.state = 'menu';
          } else if (!session) {
            session = createSession({ sessionId: randomUUID(), from: msg.from || 'unknown' });
            session.state = 'menu';
          }
          if (msg.type === 'prompt' && msg.last !== false) {
            speak(await handlePrompt(session, msg.voicePrompt || '', env));
          } else if (msg.type === 'dtmf') {
            speak(await handleDtmf(session, msg.digit));
          } else if (msg.type === 'interrupt') {
            store.metrics.interrupts += 1;
            audit('call.interrupt', { sessionId: session.sessionId });
          } else if (msg.type === 'error') {
            audit('call.error', { description: String(msg.description || '').slice(0, 200) });
          }
        } catch (err) {
          conn.send(JSON.stringify({ type: 'text', token: 'Sorry, something went wrong. Press 0 to talk to a human operator.', last: true }));
        }
      };
      conn.onClose = () => { if (session) endSession(session); };
    });
  });

  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8080);
  const server = createApp();
  server.listen(port, () => console.log(`CareRelay listening on :${port} — dashboard http://localhost:${port}/dashboard health /health ws /ws`));
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
}
