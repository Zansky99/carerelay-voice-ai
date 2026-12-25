import { store, redactPhone } from './store.js';
import { esc } from './twiml.js';
import { llmConfigured } from './llm.js';

export function dashboardData(env = process.env) {
  return {
    service: 'CareRelay', mode: llmConfigured(env) ? 'llm-assisted' : 'deterministic-demo',
    smsMode: env.TWILIO_ACCOUNT_SID ? 'twilio-rest' : 'queued-outbox',
    metrics: store.metrics,
    sessions: [...store.sessions.values()].slice(-20).map((s) => ({
      sessionId: s.sessionId, from: redactPhone(s.from), lang: s.lang, state: s.state,
      triage: s.triage?.level || null, startedAt: s.startedAt, endedAt: s.endedAt,
      turns: s.transcript.length,
    })),
    appointments: [...store.appointments.values()].slice(-20).map((a) => ({ ...a, phone: redactPhone(a.phone) })),
    escalations: store.escalations.slice(-20),
    smsOutbox: store.smsOutbox.slice(-20).map((m) => ({ ...m, to: redactPhone(m.to) })),
  };
}

export function dashboardHtml(env = process.env) {
  const d = dashboardData(env);
  const rows = (items, cols) => items.map((i) => `<tr>${cols.map((c) => `<td>${esc(i[c] ?? '')}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="9">— none yet — call the number or run npm run demo</td></tr>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>CareRelay Operator Dashboard</title><style>
body{font-family:system-ui,sans-serif;margin:2rem;background:#0b1220;color:#e6edf3}h1{margin:0}.sub{color:#8b98a9}
.cards{display:flex;gap:1rem;flex-wrap:wrap;margin:1.2rem 0}.card{background:#131c2e;border:1px solid #22314d;border-radius:12px;padding:1rem 1.2rem;min-width:130px}
.card b{font-size:1.8rem;display:block}table{width:100%;border-collapse:collapse;background:#131c2e;border-radius:12px;overflow:hidden;margin-bottom:1.5rem}
th,td{text-align:left;padding:.55rem .8rem;border-bottom:1px solid #22314d;font-size:.92rem}th{color:#8b98a9}
.badge{background:#0e3a2e;color:#3ddc97;border-radius:999px;padding:.15rem .6rem;font-size:.8rem}
</style></head><body>
<h1>CareRelay <span class="badge">${esc(d.mode)}</span></h1>
<p class="sub">Any phone. Any language. Care in minutes. — Operator dashboard (auto-refresh 10s) · SMS: ${esc(d.smsMode)}</p>
<div class="cards">
${[['Calls', d.metrics.calls], ['Bookings', d.metrics.bookings], ['Escalations', d.metrics.escalations], ['Emergencies', d.metrics.emergencies], ['SMS queued', d.metrics.smsQueued], ['SMS sent', d.metrics.smsSent]].map(([k, v]) => `<div class="card"><b>${v}</b>${k}</div>`).join('')}
</div>
<h2>Appointments</h2><table><tr><th>Code</th><th>Patient</th><th>When</th><th>Clinic</th><th>Doctor</th><th>Triage</th><th>Status</th></tr>
${rows(d.appointments, ['code', 'patientName', 'when', 'clinic', 'doctor', 'triageLevel', 'status'])}</table>
<h2>Recent calls</h2><table><tr><th>From</th><th>Lang</th><th>State</th><th>Triage</th><th>Turns</th><th>Started</th></tr>
${rows(d.sessions, ['from', 'lang', 'state', 'triage', 'turns', 'startedAt'])}</table>
<h2>Escalations</h2><table><tr><th>Reason</th><th>Lang</th><th>At</th></tr>
${rows(d.escalations, ['reason', 'lang', 'at'])}</table>
<h2>SMS outbox</h2><table><tr><th>To</th><th>Body</th><th>Status</th></tr>
${rows(d.smsOutbox, ['to', 'body', 'status'])}</table>
<script>setTimeout(()=>location.reload(),10000)</script></body></html>`;
}
