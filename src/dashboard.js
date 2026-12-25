// CareRelay operator dashboard — one self-contained file, zero dependencies.
// Server-rendered first paint + client-side live refresh (fetch /api/dashboard),
// live call simulation (POST /api/simulate), incident filtering, activity tabs.
// Security: every store/user value is esc()-escaped server-side; client code
// builds DOM with textContent/createElement only (never innerHTML with data).
import { store, redactPhone } from './store.js';
import { esc } from './twiml.js';
import { llmConfigured } from './llm.js';
import { SERVICES, serviceLabel } from './services.js';
import { LANGUAGES } from './i18n.js';

export const SERVICE_ORDER = ['clinic', 'fire', 'ambulance', 'police', 'disaster', 'utility'];
const PRIORITIES = ['critical', 'high', 'medium', 'low'];

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const asArray = (v) => (Array.isArray(v) ? v : []);
const mapValues = (v) => (v instanceof Map ? [...v.values()] : asArray(v));
const last = (arr, n) => arr.slice(Math.max(0, arr.length - n));

function languagesList() {
  if (Array.isArray(LANGUAGES)) {
    return LANGUAGES.map((l) => ({
      key: String(l?.key ?? l?.code ?? ''),
      code: String(l?.code ?? ''),
      label: String(l?.label ?? l?.native ?? l?.key ?? ''),
      native: String(l?.native ?? l?.label ?? ''),
    })).filter((l) => l.key);
  }
  return Object.entries(LANGUAGES || {}).map(([key, v]) => ({
    key,
    code: String(v?.code ?? ''),
    label: String(v?.label ?? v?.native ?? key),
    native: String(v?.native ?? v?.label ?? key),
  }));
}

function servicesList() {
  return SERVICE_ORDER.map((id) => ({
    id,
    label: serviceLabel(id, 'en') || SERVICES?.[id]?.label?.en || id,
    dtmf: SERVICES?.[id]?.dtmf ?? null,
  }));
}

export function dashboardData(env = process.env) {
  const m = store?.metrics || {};
  const byService = m.incidentsByService || {};
  const incidents = mapValues(store?.incidents)
    .map((i) => ({
      code: i?.code ?? '',
      service: i?.service ?? '',
      lang: i?.lang ?? '',
      phone: redactPhone(i?.phone),
      answers: i?.answers && typeof i.answers === 'object' ? { ...i.answers } : {},
      priority: i?.priority ?? 'medium',
      status: i?.status ?? 'dispatched',
      unit: i?.unit ?? null,
      city: i?.city ?? null,
      shelter: i?.shelter ?? null,
      createdAt: i?.createdAt ?? null,
    }))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 50);

  return {
    service: 'CareRelay',
    mode: llmConfigured(env) ? 'llm-assisted' : 'deterministic-demo',
    smsMode: env?.TWILIO_ACCOUNT_SID ? 'twilio-rest' : 'queued-outbox',
    metrics: {
      calls: num(m.calls),
      prompts: num(m.prompts),
      bookings: num(m.bookings),
      escalations: num(m.escalations),
      emergencies: num(m.emergencies),
      smsQueued: num(m.smsQueued),
      smsSent: num(m.smsSent),
      interrupts: num(m.interrupts),
      incidents: num(m.incidents) || incidents.length,
      incidentsByService: Object.fromEntries(
        SERVICE_ORDER.map((id) => [id, num(byService[id])]),
      ),
    },
    sessions: last(mapValues(store?.sessions), 20).reverse().map((s) => ({
      sessionId: s?.sessionId ?? '',
      from: redactPhone(s?.from),
      lang: s?.lang ?? '',
      state: s?.state ?? '',
      service: s?.service ?? null,
      triage: s?.triage?.level || (typeof s?.triage === 'string' ? s.triage : null),
      startedAt: s?.startedAt ?? null,
      endedAt: s?.endedAt ?? null,
      turns: Array.isArray(s?.transcript) ? s.transcript.length : num(s?.turns),
    })),
    appointments: last(mapValues(store?.appointments), 20).reverse()
      .map((a) => ({ ...(a || {}), phone: redactPhone(a?.phone) })),
    escalations: last(asArray(store?.escalations), 20).reverse().map((e) => ({ ...(e || {}) })),
    smsOutbox: last(asArray(store?.smsOutbox), 20).reverse()
      .map((msg) => ({ ...(msg || {}), to: redactPhone(msg?.to) })),
    incidents,
    services: servicesList(),
    languages: languagesList(),
  };
}

/* ------------------------------------------------------------------ */
/* Presentation metadata (icons are inline SVG stroke paths, no emoji) */
/* ------------------------------------------------------------------ */

const SERVICE_META = {
  clinic: {
    accent: '#2dd4bf',
    tagline: 'Symptoms, triage & appointments',
    desc: 'Describe how you feel. CareRelay triages urgency, books the earliest clinic slot, and texts a confirmation.',
    icon: '<path d="M12 21s-7.5-4.6-9.7-9.2C.7 8.4 2.6 5 6.1 5c2 0 3.4 1.1 4.2 2.4h3.4C14.5 6.1 15.9 5 17.9 5c3.5 0 5.4 3.4 3.8 6.8C19.5 16.4 12 21 12 21Z" transform="scale(.92) translate(1 0)"/><path d="M4 12h4l2-3 3 6 2-3h5"/>',
  },
  fire: {
    accent: '#fb7185',
    tagline: 'Fire & rescue dispatch',
    desc: 'Report a fire in your own words. Location, scale, trapped people and hazards are relayed to the nearest crew.',
    icon: '<path d="M12 3c1 3.2-.6 4.9-2 6.4C8.7 10.8 7.5 12.2 7.5 14a4.6 4.6 0 0 0 9.2 0c0-1.2-.5-2.2-1.1-3.1-.3 1-.9 1.7-1.8 2.1.4-3.4-.4-7-1.8-10Z"/><path d="M5.5 21h13"/>',
  },
  ambulance: {
    accent: '#38bdf8',
    tagline: 'Medical emergency response',
    desc: 'Chest pain, collapse, bleeding — structured intake, priority scoring and the closest ambulance unit assigned.',
    icon: '<path d="M3 16V7a1 1 0 0 1 1-1h9v10"/><path d="M13 9h4.2L21 13v3h-2.2"/><path d="M3 16h2.2M10 16h5.4"/><circle cx="7.4" cy="17.6" r="1.9"/><circle cx="16.6" cy="17.6" r="1.9"/><path d="M8 8.2v4M6 10.2h4"/>',
  },
  police: {
    accent: '#a78bfa',
    tagline: 'Police & public safety',
    desc: 'Robbery, break-in, active threat. Calm guided questions capture what happened and whether danger is still present.',
    icon: '<path d="M12 3l7 2.6v5.2c0 4.8-3 8.1-7 10.2-4-2.1-7-5.4-7-10.2V5.6L12 3Z"/><path d="m12 8.2 1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.3-2.3 1.3.5-2.5-1.8-1.7 2.5-.3L12 8.2Z"/>',
  },
  disaster: {
    accent: '#fbbf24',
    tagline: 'Flood, quake & evacuation',
    desc: 'Floods, earthquakes, landslides. Evacuation needs and the nearest shelter are worked out while you stay on the line.',
    icon: '<path d="M2.5 15c2.4-2.2 4.8-2.2 7.2 0s4.8 2.2 7.2 0 3-1.8 4.6-.8"/><path d="M2.5 19.5c2.4-2.2 4.8-2.2 7.2 0s4.8 2.2 7.2 0 3-1.8 4.6-.8"/><path d="M12 3.5 3.8 11h16.4L12 3.5Z"/><path d="M12 7.6v1.8M12 10.6h.01"/>',
  },
  utility: {
    accent: '#34d399',
    tagline: 'Gas, power & water danger',
    desc: 'Gas leaks, fallen cables, burst pipes. Danger signs are screened first, then the right utility crew is dispatched.',
    icon: '<path d="M13 2.5 4.8 13.2h5.4L9 21.5l8.2-10.7h-5.4L13 2.5Z"/>',
  },
};

const iconSvg = (id, cls = 'svc-icon') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${SERVICE_META[id]?.icon || ''}</svg>`;

const logoSvg = (uid = 'a') => `<svg class="logo-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true" focusable="false">
<defs><linearGradient id="logo-g-${uid}" x1="0" y1="0" x2="40" y2="40"><stop offset="0" stop-color="#2dd4bf"/><stop offset=".55" stop-color="#38bdf8"/><stop offset="1" stop-color="#a78bfa"/></linearGradient></defs>
<rect x="2" y="2" width="36" height="36" rx="11" fill="url(#logo-g-${uid})" opacity=".16"/>
<rect x="2" y="2" width="36" height="36" rx="11" stroke="url(#logo-g-${uid})" stroke-width="1.6"/>
<path d="M7 20h6l3-7 5 14 3.4-7H33" stroke="url(#logo-g-${uid})" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="33" cy="20" r="2.2" fill="#a78bfa"/></svg>`;

/* Stylised dotted world map: simplified continent polygons (equirectangular
   1000x500) filled with a dot pattern, glowing city nodes, animated arcs. */
const CONTINENTS = [
  // North America
  'M58 118 L96 82 L150 66 L214 58 L268 70 L300 92 L292 118 L318 132 L306 158 L282 168 L286 192 L262 214 L238 224 L226 248 L206 262 L196 244 L178 236 L168 214 L146 208 L128 188 L104 182 L82 158 L60 142 Z',
  // South America
  'M222 272 L252 258 L282 272 L296 306 L288 348 L268 392 L248 424 L234 398 L226 352 L214 310 Z',
  // Africa
  'M452 196 L500 178 L548 186 L574 214 L566 258 L548 312 L524 356 L502 330 L486 282 L462 244 L448 220 Z',
  // Europe
  'M448 128 L478 102 L522 92 L556 104 L548 130 L520 142 L528 162 L500 176 L472 164 L452 150 Z',
  // Asia
  'M556 104 L640 66 L742 58 L838 78 L884 112 L856 140 L872 168 L828 190 L800 176 L786 210 L756 238 L730 214 L706 238 L682 206 L650 214 L624 186 L596 196 L572 162 L548 130 Z',
  // SE-Asia islands
  'M742 252 L782 244 L812 258 L796 276 L756 274 Z M820 286 L862 282 L884 300 L850 314 L822 304 Z',
  // Australia
  'M806 330 L862 318 L902 342 L894 382 L842 394 L808 372 Z',
];
const CITIES = [
  { name: 'Mexico City', x: 225, y: 196, dx: -8, dy: -16, anchor: 'end' },
  { name: 'Nairobi', x: 602, y: 254, dx: 14, dy: 4, anchor: 'start' },
  { name: 'Jakarta', x: 797, y: 267, dx: -12, dy: 22, anchor: 'end' },
  { name: 'Manila', x: 836, y: 209, dx: 14, dy: -8, anchor: 'start' },
];
const ARCS = [
  'M225 196 Q420 92 602 254',
  'M602 254 Q706 168 836 209',
  'M836 209 Q838 244 797 267',
  'M602 254 Q706 300 797 267',
  'M225 196 Q520 40 836 209',
];

function worldMapSvg() {
  const land = CONTINENTS.map((d) => `<path d="${d}"/>`).join('');
  const arcs = ARCS.map((d, i) =>
    `<path class="map-arc" style="animation-delay:${(i * 0.7).toFixed(1)}s" d="${d}"/>`).join('');
  const nodes = CITIES.map((c) => `
    <g class="map-node">
      <circle class="map-ring" cx="${c.x}" cy="${c.y}" r="7"/>
      <circle class="map-ring map-ring-2" cx="${c.x}" cy="${c.y}" r="7"/>
      <circle class="map-dot" cx="${c.x}" cy="${c.y}" r="4.5"/>
      <text class="map-label" x="${c.x + c.dx}" y="${c.y + c.dy}" text-anchor="${c.anchor}">${esc(c.name)}</text>
    </g>`).join('');
  return `<svg class="world-map" viewBox="0 0 1000 500" role="img"
    aria-label="World map showing CareRelay coverage cities: Jakarta, Nairobi, Manila and Mexico City">
    <defs>
      <pattern id="map-dots" width="13" height="13" patternUnits="userSpaceOnUse">
        <circle cx="2.4" cy="2.4" r="2.4" fill="#5eead4" opacity=".5"/>
      </pattern>
      <linearGradient id="map-land" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#164e63"/><stop offset=".55" stop-color="#1e3a5f"/><stop offset="1" stop-color="#312e5f"/>
      </linearGradient>
      <linearGradient id="arc-g" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#2dd4bf"/><stop offset="1" stop-color="#a78bfa"/>
      </linearGradient>
      <clipPath id="land-clip">${land}</clipPath>
    </defs>
    <g fill="url(#map-land)" stroke="rgba(94,234,212,.35)" stroke-width="1.2">${land}</g>
    <rect width="1000" height="500" fill="url(#map-dots)" clip-path="url(#land-clip)"/>
    <g fill="none" stroke="url(#arc-g)" stroke-width="1.8" stroke-linecap="round">${arcs}</g>
    ${nodes}
  </svg>`;
}

/* ------------------------- server row builders ------------------------- */

const langLabel = (data, key) => {
  const l = data.languages.find((x) => x.key === key);
  if (!l) return key || '—';
  return l.native && l.native !== l.label ? `${l.label} · ${l.native}` : l.label;
};
const svcLabel = (data, id) => data.services.find((s) => s.id === id)?.label || id || '—';
const prioClass = (p) => (PRIORITIES.includes(p) ? `p-${p}` : 'p-medium');
const fmtTime = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
};
const answersSummary = (answers) => {
  if (!answers || typeof answers !== 'object') return '—';
  const parts = Object.values(answers).filter(Boolean).map(String);
  return parts.length ? parts.join(' · ') : '—';
};
const emptyRow = (cols, msg) =>
  `<tr class="empty-row"><td colspan="${cols}"><span class="empty-note">${esc(msg)}</span></td></tr>`;

function incidentRows(data, incidents) {
  if (!incidents.length) {
    return emptyRow(10, 'No incidents match yet — run a live simulation below and the first dispatch will appear here.');
  }
  return incidents.map((i) => `<tr>
    <td class="mono strong">${esc(i.code || '—')}</td>
    <td><span class="svc-dot" style="--dot:${esc(SERVICE_META[i.service]?.accent || '#94a3b8')}"></span>${esc(svcLabel(data, i.service))}</td>
    <td><span class="badge ${prioClass(i.priority)}">${esc(i.priority || 'medium')}</span></td>
    <td><span class="badge badge-status">${esc(i.status || '—')}</span></td>
    <td>${esc(langLabel(data, i.lang))}</td>
    <td class="mono">${esc(i.phone || '—')}</td>
    <td>${esc(i.unit || '—')}${i.city ? `<span class="cell-sub">${esc(i.city)}</span>` : ''}</td>
    <td>${esc(i.shelter || '—')}</td>
    <td class="report-cell">${esc(answersSummary(i.answers))}</td>
    <td class="nowrap">${esc(fmtTime(i.createdAt))}</td>
  </tr>`).join('');
}

function appointmentRows(data) {
  if (!data.appointments.length) return emptyRow(7, 'No appointments yet — a clinic simulation books one in under a minute.');
  return data.appointments.map((a) => `<tr>
    <td class="mono strong">${esc(a.code || '—')}</td>
    <td>${esc(a.patientName || a.patient || a.name || '—')}</td>
    <td>${esc(a.when || a.time || a.slot || '—')}</td>
    <td>${esc(a.clinic || '—')}</td>
    <td>${esc(a.doctor || '—')}</td>
    <td>${a.triageLevel || a.triage ? `<span class="badge badge-status">${esc(a.triageLevel || a.triage)}</span>` : '—'}</td>
    <td><span class="badge badge-status">${esc(a.status || 'booked')}</span></td>
  </tr>`).join('');
}

function sessionRows(data) {
  if (!data.sessions.length) return emptyRow(7, 'No calls yet — every simulated or real call will be listed here.');
  return data.sessions.map((s) => `<tr>
    <td class="mono">${esc(s.from || '—')}</td>
    <td>${esc(langLabel(data, s.lang))}</td>
    <td>${esc(s.service ? svcLabel(data, s.service) : '—')}</td>
    <td><span class="badge badge-status">${esc(s.state || '—')}</span></td>
    <td>${s.triage ? `<span class="badge badge-status">${esc(s.triage)}</span>` : '—'}</td>
    <td class="mono">${esc(s.turns)}</td>
    <td class="nowrap">${esc(fmtTime(s.startedAt))}</td>
  </tr>`).join('');
}

function escalationRows(data) {
  if (!data.escalations.length) return emptyRow(4, 'No escalations — critical cases hand off to a human here.');
  return data.escalations.map((e) => `<tr>
    <td>${esc(e.reason || '—')}</td>
    <td>${esc(langLabel(data, e.lang))}</td>
    <td class="mono">${esc(e.sessionId || '—')}</td>
    <td class="nowrap">${esc(fmtTime(e.at || e.createdAt))}</td>
  </tr>`).join('');
}

function smsRows(data) {
  if (!data.smsOutbox.length) return emptyRow(4, 'SMS outbox is empty — confirmations queue here when Twilio REST is not configured.');
  return data.smsOutbox.map((m) => `<tr>
    <td class="mono">${esc(m.to || '—')}</td>
    <td class="report-cell">${esc(m.body || m.message || '—')}</td>
    <td><span class="badge badge-status">${esc(m.status || 'queued')}</span></td>
    <td class="nowrap">${esc(fmtTime(m.at || m.createdAt))}</td>
  </tr>`).join('');
}

/* ------------------------------------------------------------------ */
/* Styles — dark glass, gradient mesh, no external assets              */
/* ------------------------------------------------------------------ */

const CSS = `
:root{
  --bg:#050914;--bg2:#081020;--ink:#eef4ff;--muted:#9db1cc;--faint:#647b9c;
  --line:rgba(148,184,255,.14);--line2:rgba(148,184,255,.24);
  --glass:rgba(15,26,48,.58);--glass2:rgba(20,34,60,.72);
  --teal:#2dd4bf;--sky:#38bdf8;--violet:#a78bfa;--rose:#fb7185;--amber:#fbbf24;--green:#34d399;
  --radius:20px;--shadow:0 24px 60px rgba(0,0,0,.45);
  --font:"Inter","SF Pro Display",system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
  --mono:ui-monospace,"SF Mono","Cascadia Code",Menlo,Consolas,monospace;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;font-family:var(--font);background:var(--bg);color:var(--ink);line-height:1.55;
  -webkit-font-smoothing:antialiased;overflow-x:hidden}
::selection{background:rgba(45,212,191,.35)}
::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-thumb{background:#22355c;border-radius:8px;border:2px solid var(--bg)}
::-webkit-scrollbar-track{background:transparent}
a{color:inherit}
:focus-visible{outline:2px solid var(--teal);outline-offset:3px;border-radius:6px}
.mono{font-family:var(--mono);font-size:.86em}
.strong{font-weight:700;color:#fff}
.nowrap{white-space:nowrap}

/* ambient background */
.ambient{position:fixed;inset:0;z-index:-2;background:
  radial-gradient(900px 560px at 12% -6%,rgba(45,212,191,.20),transparent 60%),
  radial-gradient(1000px 640px at 88% 4%,rgba(167,139,250,.18),transparent 62%),
  radial-gradient(820px 620px at 55% 108%,rgba(56,189,248,.14),transparent 60%),
  linear-gradient(180deg,#050914 0%,#071021 46%,#050914 100%)}
.ambient::after{content:"";position:absolute;inset:0;
  background-image:linear-gradient(rgba(148,184,255,.045) 1px,transparent 1px),
    linear-gradient(90deg,rgba(148,184,255,.045) 1px,transparent 1px);
  background-size:56px 56px;
  -webkit-mask-image:radial-gradient(ellipse 90% 62% at 50% 0%,#000 30%,transparent 78%);
          mask-image:radial-gradient(ellipse 90% 62% at 50% 0%,#000 30%,transparent 78%)}
.glow-orb{position:fixed;border-radius:50%;filter:blur(90px);z-index:-1;opacity:.5;pointer-events:none;
  animation:drift 22s ease-in-out infinite alternate}
.orb-a{width:460px;height:460px;background:rgba(45,212,191,.20);top:-160px;left:-120px}
.orb-b{width:520px;height:520px;background:rgba(124,93,250,.18);top:6%;right:-200px;animation-delay:-8s}
@keyframes drift{from{transform:translate(0,0) scale(1)}to{transform:translate(70px,50px) scale(1.12)}}

.wrap{width:min(1240px,100% - 40px);margin-inline:auto}
section{padding:72px 0 8px}
.eyebrow{display:inline-flex;align-items:center;gap:9px;font-size:.78rem;font-weight:700;
  letter-spacing:.22em;text-transform:uppercase;color:var(--teal)}
.eyebrow::before{content:"";width:26px;height:1px;background:linear-gradient(90deg,transparent,var(--teal))}
h2.section-title{font-size:clamp(1.9rem,4vw,2.9rem);line-height:1.08;letter-spacing:-.02em;margin:14px 0 10px}
.section-sub{color:var(--muted);max-width:680px;margin:0 0 34px;font-size:1.04rem}
.reveal{transition:opacity .8s cubic-bezier(.2,.7,.2,1),transform .8s cubic-bezier(.2,.7,.2,1)}
.reveal-init{opacity:0;transform:translateY(26px)}
.reveal.in{opacity:1;transform:none}

/* nav */
.nav{position:sticky;top:0;z-index:50;backdrop-filter:blur(16px) saturate(1.4);
  -webkit-backdrop-filter:blur(16px) saturate(1.4);
  background:rgba(5,10,24,.66);border-bottom:1px solid var(--line)}
.nav-in{display:flex;align-items:center;gap:22px;padding:13px 0}
.brand{display:flex;align-items:center;gap:12px;text-decoration:none;font-weight:800;font-size:1.24rem;letter-spacing:-.02em}
.logo-mark{width:38px;height:38px;flex:none}
.brand small{display:block;font-size:.66rem;font-weight:700;letter-spacing:.24em;text-transform:uppercase;color:var(--faint)}
.nav-links{display:flex;gap:4px;margin-left:auto}
.nav-links a{padding:8px 13px;border-radius:999px;text-decoration:none;color:var(--muted);
  font-size:.92rem;font-weight:600;transition:color .2s,background .2s}
.nav-links a:hover{color:#fff;background:rgba(148,184,255,.10)}
.live-pill{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border-radius:999px;
  border:1px solid rgba(52,211,153,.4);background:rgba(52,211,153,.10);
  font-size:.76rem;font-weight:800;letter-spacing:.14em;color:#6ee7b7;white-space:nowrap}
.live-dot{width:8px;height:8px;border-radius:50%;background:var(--green);animation:pulse-dot 1.8s infinite}
@keyframes pulse-dot{0%{box-shadow:0 0 0 0 rgba(52,211,153,.55)}70%{box-shadow:0 0 0 9px rgba(52,211,153,0)}100%{box-shadow:0 0 0 0 rgba(52,211,153,0)}}
.mode-pill{font-size:.76rem;color:var(--muted);border:1px solid var(--line2);border-radius:999px;
  padding:7px 12px;white-space:nowrap;background:rgba(15,26,48,.5)}
.mode-pill b{color:var(--ink)}

/* hero */
.hero{padding:86px 0 30px;text-align:center;position:relative}
.hero .eyebrow{justify-content:center}
.hero .eyebrow::after{content:"";width:26px;height:1px;background:linear-gradient(90deg,var(--teal),transparent)}
h1{font-size:clamp(2.7rem,7.4vw,5.6rem);line-height:1.02;letter-spacing:-.033em;margin:22px auto 20px;max-width:1020px;font-weight:850}
h1 .grad{background:linear-gradient(94deg,var(--teal) 0%,var(--sky) 48%,var(--violet) 100%);
  -webkit-background-clip:text;background-clip:text;color:transparent}
h1 .grad-warm{background:linear-gradient(94deg,#fda4af,var(--amber));
  -webkit-background-clip:text;background-clip:text;color:transparent}
.hero-sub{color:var(--muted);font-size:clamp(1.02rem,2vw,1.22rem);max-width:760px;margin:0 auto}
.hero-sub b{color:var(--ink)}
.hero-cta{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin:34px 0 8px}
.btn{display:inline-flex;align-items:center;gap:9px;padding:14px 26px;border-radius:999px;border:1px solid transparent;
  font:inherit;font-weight:750;font-size:.98rem;cursor:pointer;text-decoration:none;
  transition:transform .22s,box-shadow .22s,background .22s,border-color .22s}
.btn:hover{transform:translateY(-2px)}
.btn:active{transform:translateY(0)}
.btn-primary{background:linear-gradient(94deg,#14b8a6,#0ea5e9 55%,#8b5cf6);color:#fff;
  box-shadow:0 14px 38px rgba(14,165,233,.35)}
.btn-primary:hover{box-shadow:0 20px 48px rgba(14,165,233,.48)}
.btn-ghost{background:rgba(15,26,48,.55);border-color:var(--line2);color:var(--ink);backdrop-filter:blur(10px)}
.btn-ghost:hover{border-color:rgba(94,234,212,.55)}
.hero-note{color:var(--faint);font-size:.88rem;margin-top:14px}

.stats{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;margin:52px 0 6px;text-align:left}
.stat{background:var(--glass);border:1px solid var(--line);border-radius:var(--radius);
  padding:20px 20px 16px;backdrop-filter:blur(14px);position:relative;overflow:hidden;
  transition:transform .25s,border-color .25s}
.stat:hover{transform:translateY(-4px);border-color:var(--line2)}
.stat::before{content:"";position:absolute;inset:0 0 auto;height:2px;
  background:linear-gradient(90deg,var(--teal),var(--sky),var(--violet));opacity:.75}
.stat-num{font-size:2.15rem;font-weight:850;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums}
.stat-label{color:var(--muted);font-size:.84rem;font-weight:650;margin-top:7px}
.stat-sub{color:var(--faint);font-size:.76rem;margin-top:2px}

/* map */
.map-panel{background:var(--glass);border:1px solid var(--line);border-radius:26px;
  padding:26px 26px 18px;backdrop-filter:blur(14px);box-shadow:var(--shadow);overflow:hidden;position:relative}
.map-panel::before{content:"";position:absolute;inset:0;background:
  radial-gradient(620px 300px at 78% 20%,rgba(45,212,191,.10),transparent 65%),
  radial-gradient(560px 300px at 14% 30%,rgba(167,139,250,.10),transparent 65%);pointer-events:none}
.world-map{width:100%;height:auto;display:block;position:relative}
.map-arc{stroke-dasharray:5 7;opacity:.75;animation:arc-flow 2.6s linear infinite}
@keyframes arc-flow{to{stroke-dashoffset:-48}}
.map-dot{fill:#5eead4;filter:drop-shadow(0 0 7px rgba(94,234,212,.95))}
.map-ring{fill:none;stroke:rgba(94,234,212,.75);stroke-width:1.6;transform-origin:center;
  transform-box:fill-box;animation:ring-out 2.8s ease-out infinite}
.map-ring-2{animation-delay:1.4s}
@keyframes ring-out{0%{transform:scale(.45);opacity:.95}100%{transform:scale(3.1);opacity:0}}
.map-label{fill:#dbeafe;font-size:16.5px;font-weight:750;letter-spacing:.02em;
  paint-order:stroke;stroke:rgba(5,10,24,.85);stroke-width:4px}
.map-caption{display:flex;flex-wrap:wrap;gap:10px 26px;justify-content:space-between;align-items:center;
  color:var(--muted);font-size:.92rem;padding:6px 4px 2px;position:relative}
.map-caption b{color:var(--ink)}
.city-chips{display:flex;gap:8px;flex-wrap:wrap}
.city-chip{border:1px solid var(--line2);border-radius:999px;padding:5px 12px;font-size:.8rem;font-weight:650;color:var(--ink);
  background:rgba(8,16,34,.55)}

/* service cards */
.services-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.svc-card{--accent:var(--teal);text-align:left;font:inherit;color:var(--ink);cursor:pointer;
  background:linear-gradient(160deg,rgba(22,38,68,.72),rgba(10,18,38,.62));
  border:1px solid var(--line);border-radius:24px;padding:26px;position:relative;overflow:hidden;
  backdrop-filter:blur(14px);transition:transform .28s cubic-bezier(.2,.7,.2,1),border-color .28s,box-shadow .28s}
.svc-card::before{content:"";position:absolute;inset:0;opacity:0;transition:opacity .3s;
  background:radial-gradient(420px 240px at 18% 0%,color-mix(in srgb,var(--accent) 22%,transparent),transparent 65%)}
.svc-card:hover,.svc-card:focus-visible{transform:translateY(-6px);border-color:color-mix(in srgb,var(--accent) 60%,transparent);
  box-shadow:0 26px 54px rgba(0,0,0,.5),0 0 0 1px color-mix(in srgb,var(--accent) 28%,transparent)}
.svc-card:hover::before,.svc-card:focus-visible::before{opacity:1}
.svc-card>*{position:relative}
.svc-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.svc-icon-wrap{width:56px;height:56px;border-radius:17px;display:grid;place-items:center;color:var(--accent);
  background:color-mix(in srgb,var(--accent) 13%,transparent);
  border:1px solid color-mix(in srgb,var(--accent) 38%,transparent)}
.svc-icon{width:30px;height:30px}
.svc-count{text-align:right}
.svc-count b{display:block;font-size:1.5rem;line-height:1;font-variant-numeric:tabular-nums}
.svc-count span{font-size:.7rem;letter-spacing:.13em;text-transform:uppercase;color:var(--faint);font-weight:700}
.svc-name{display:block;margin:18px 0 3px;font-size:1.28rem;font-weight:800;letter-spacing:-.015em}
.svc-tag{color:var(--accent);font-size:.82rem;font-weight:750;letter-spacing:.05em;text-transform:uppercase}
.svc-desc{display:block;color:var(--muted);font-size:.95rem;margin:11px 0 18px;min-height:66px}
.svc-foot{display:flex;align-items:center;justify-content:space-between;gap:10px}
.dtmf{font-size:.8rem;font-weight:700;color:var(--muted);border:1px dashed var(--line2);
  border-radius:999px;padding:5px 11px}
.dtmf b{color:#fff;font-family:var(--mono)}
.svc-start{display:inline-flex;align-items:center;gap:7px;font-weight:800;font-size:.9rem;color:var(--accent)}
.svc-start svg{width:16px;height:16px;transition:transform .25s}
.svc-card:hover .svc-start svg{transform:translateX(4px)}

/* simulation */
.sim-shell{display:grid;grid-template-columns:400px 1fr;gap:16px;align-items:stretch}
.sim-side,.sim-main{background:var(--glass);border:1px solid var(--line);border-radius:26px;
  backdrop-filter:blur(16px);box-shadow:var(--shadow)}
.sim-side{padding:26px}
.sim-side h3{margin:0 0 6px;font-size:1.15rem}
.sim-side p{color:var(--muted);font-size:.92rem;margin:0 0 20px}
.field-label{display:block;font-size:.74rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;
  color:var(--faint);margin:18px 0 9px}
.pill-row{display:flex;flex-wrap:wrap;gap:8px}
.svc-pill{--accent:var(--teal);font:inherit;font-size:.86rem;font-weight:700;color:var(--muted);cursor:pointer;
  display:inline-flex;align-items:center;gap:7px;padding:8px 13px;border-radius:999px;
  border:1px solid var(--line2);background:rgba(8,16,34,.5);transition:all .2s}
.svc-pill .svc-icon{width:16px;height:16px}
.svc-pill:hover{color:#fff;transform:translateY(-1px)}
.svc-pill[aria-pressed="true"]{color:#06121f;background:var(--accent);border-color:var(--accent);
  box-shadow:0 8px 24px color-mix(in srgb,var(--accent) 42%,transparent)}
select,input[type="text"]{font:inherit;color:var(--ink);background:rgba(6,12,28,.78);
  border:1px solid var(--line2);border-radius:13px;padding:12px 14px;width:100%;
  transition:border-color .2s,box-shadow .2s}
select:hover,input[type="text"]:hover{border-color:rgba(148,184,255,.42)}
select:focus,input[type="text"]:focus{outline:none;border-color:var(--teal);
  box-shadow:0 0 0 3px rgba(45,212,191,.22)}
select option{background:#0b1730;color:var(--ink)}
.chips{display:flex;flex-direction:column;gap:8px}
.chip{font:inherit;text-align:left;font-size:.88rem;color:var(--muted);cursor:pointer;
  padding:10px 14px;border-radius:13px;border:1px solid var(--line);
  background:rgba(8,16,34,.45);transition:all .2s}
.chip:hover{color:#fff;border-color:rgba(94,234,212,.5);transform:translateX(3px)}
.sim-note{margin-top:20px;font-size:.82rem;color:var(--faint);border-top:1px solid var(--line);padding-top:16px}

.sim-main{display:flex;flex-direction:column;overflow:hidden;min-height:640px}
.call-head{display:flex;align-items:center;gap:15px;padding:19px 24px;border-bottom:1px solid var(--line);
  background:linear-gradient(90deg,rgba(45,212,191,.09),rgba(167,139,250,.09))}
.avatar-ring{width:52px;height:52px;flex:none;border-radius:50%;display:grid;place-items:center;color:#5eead4;
  background:radial-gradient(circle at 35% 30%,rgba(94,234,212,.35),rgba(10,22,44,.9));
  border:1.5px solid rgba(94,234,212,.55);position:relative}
.avatar-ring::after{content:"";position:absolute;inset:-6px;border-radius:50%;
  border:1px solid rgba(94,234,212,.4);animation:ring-out 2.8s ease-out infinite}
.avatar-ring svg{width:26px;height:26px}
.call-title{font-weight:820;font-size:1.06rem;letter-spacing:-.01em}
.call-sub{color:var(--muted);font-size:.86rem}
.call-meta{margin-left:auto;display:flex;align-items:center;gap:16px}
.wave{display:flex;align-items:center;gap:3px;height:30px}
.wave i{width:3.5px;border-radius:3px;background:linear-gradient(180deg,var(--teal),var(--sky));
  height:7px;transition:height .3s}
.wave.on i{animation:wave-bar 1s ease-in-out infinite}
.wave i:nth-child(2){animation-delay:.12s}.wave i:nth-child(3){animation-delay:.24s}
.wave i:nth-child(4){animation-delay:.36s}.wave i:nth-child(5){animation-delay:.48s}
.wave i:nth-child(6){animation-delay:.6s}.wave i:nth-child(7){animation-delay:.72s}
@keyframes wave-bar{0%,100%{height:7px}50%{height:27px}}
.call-timer{font-family:var(--mono);font-size:.92rem;color:var(--muted);font-variant-numeric:tabular-nums}
.reset-btn{font:inherit;font-size:.84rem;font-weight:750;color:var(--muted);cursor:pointer;
  border:1px solid var(--line2);background:rgba(8,16,34,.5);border-radius:999px;padding:8px 15px;transition:all .2s}
.reset-btn:hover{color:#fff;border-color:rgba(251,113,133,.6)}

.transcript{flex:1;overflow-y:auto;padding:24px;display:flex;flex-direction:column;gap:14px;
  scroll-behavior:smooth;min-height:330px;max-height:560px}
.transcript-empty{margin:auto;text-align:center;color:var(--faint);max-width:420px;padding:28px 10px}
.transcript-empty svg{width:54px;height:54px;color:rgba(94,234,212,.55);margin-bottom:12px}
.transcript-empty b{color:var(--muted);display:block;font-size:1.02rem;margin-bottom:5px}
.msg{display:flex;flex-direction:column;max-width:82%;animation:msg-in .45s cubic-bezier(.2,.8,.25,1)}
@keyframes msg-in{from{opacity:0;transform:translateY(12px) scale(.98)}to{opacity:1;transform:none}}
.msg-who{font-size:.7rem;font-weight:800;letter-spacing:.15em;text-transform:uppercase;color:var(--faint);margin:0 6px 5px}
.msg-bubble{padding:13px 17px;border-radius:19px;font-size:.98rem;white-space:pre-wrap;word-break:break-word}
.msg-agent{align-self:flex-start}
.msg-agent .msg-bubble{background:rgba(22,38,68,.85);border:1px solid var(--line2);border-bottom-left-radius:6px}
.msg-caller{align-self:flex-end;align-items:flex-end}
.msg-caller .msg-bubble{background:linear-gradient(130deg,#0d9488,#0284c7 60%,#7c3aed);color:#fff;
  border-bottom-right-radius:6px;box-shadow:0 12px 30px rgba(2,132,199,.3)}
.msg-system{align-self:center;max-width:92%}
.msg-system .msg-bubble{background:rgba(251,191,36,.10);border:1px solid rgba(251,191,36,.4);
  color:#fde68a;font-size:.9rem;text-align:center;border-radius:14px}
.typing{align-self:flex-start;display:flex;gap:5px;align-items:center;padding:15px 18px;border-radius:19px;
  border-bottom-left-radius:6px;background:rgba(22,38,68,.85);border:1px solid var(--line2);animation:msg-in .3s}
.typing i{width:7px;height:7px;border-radius:50%;background:#7dd3fc;animation:typing-b 1.15s infinite}
.typing i:nth-child(2){animation-delay:.16s}.typing i:nth-child(3){animation-delay:.32s}
@keyframes typing-b{0%,60%,100%{transform:translateY(0);opacity:.45}30%{transform:translateY(-6px);opacity:1}}

.result-card{margin:0 24px 18px;border-radius:19px;padding:19px 21px;display:none;position:relative;overflow:hidden;
  background:linear-gradient(135deg,rgba(45,212,191,.14),rgba(56,189,248,.08) 45%,rgba(167,139,250,.14));
  border:1px solid rgba(94,234,212,.42);animation:msg-in .5s cubic-bezier(.2,.8,.25,1)}
.result-card.show{display:block}
.result-kicker{font-size:.72rem;font-weight:850;letter-spacing:.2em;text-transform:uppercase;color:#5eead4}
.result-code{font-family:var(--mono);font-size:1.85rem;font-weight:800;letter-spacing:.04em;margin:5px 0 10px;color:#fff}
.result-grid{display:flex;flex-wrap:wrap;gap:9px 26px;color:var(--muted);font-size:.92rem}
.result-grid b{color:var(--ink)}
.composer{display:flex;gap:11px;padding:17px 20px;border-top:1px solid var(--line);background:rgba(6,12,28,.55)}
.composer input{flex:1;border-radius:999px;padding:14px 20px}
.send-btn{flex:none;display:inline-flex;align-items:center;gap:8px;padding:0 24px;border-radius:999px;border:none;
  font:inherit;font-weight:800;color:#fff;cursor:pointer;
  background:linear-gradient(94deg,#14b8a6,#0ea5e9 55%,#8b5cf6);
  box-shadow:0 12px 30px rgba(14,165,233,.32);transition:transform .2s,opacity .2s,box-shadow .2s}
.send-btn:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 17px 38px rgba(14,165,233,.45)}
.send-btn:disabled{opacity:.5;cursor:wait}
.send-btn svg{width:17px;height:17px}

/* tables, filters, badges */
.panel{background:var(--glass);border:1px solid var(--line);border-radius:26px;
  backdrop-filter:blur(14px);box-shadow:var(--shadow);overflow:hidden}
.filter-bar{display:flex;flex-wrap:wrap;gap:12px;align-items:end;padding:20px 22px;border-bottom:1px solid var(--line);
  background:rgba(8,16,34,.4)}
.filter-field{min-width:170px;flex:0 1 210px}
.filter-field label{display:block;font-size:.72rem;font-weight:800;letter-spacing:.15em;
  text-transform:uppercase;color:var(--faint);margin-bottom:7px}
.filter-count{margin-left:auto;color:var(--muted);font-size:.9rem;padding-bottom:11px}
.filter-count b{color:#fff;font-variant-numeric:tabular-nums}
.clear-btn{font:inherit;font-size:.88rem;font-weight:750;color:var(--muted);cursor:pointer;
  border:1px solid var(--line2);background:transparent;border-radius:12px;padding:12px 17px;transition:all .2s}
.clear-btn:hover{color:#fff;border-color:rgba(94,234,212,.55)}
.table-scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;min-width:760px}
thead th{position:sticky;top:0;text-align:left;font-size:.72rem;font-weight:850;letter-spacing:.15em;
  text-transform:uppercase;color:var(--faint);padding:15px 18px;background:rgba(9,18,38,.94);
  border-bottom:1px solid var(--line2);white-space:nowrap;z-index:1}
tbody td{padding:14px 18px;border-bottom:1px solid rgba(148,184,255,.07);font-size:.93rem;color:#d7e4f8;vertical-align:top}
tbody tr{transition:background .18s}
tbody tr:hover{background:rgba(56,189,248,.055)}
.cell-sub{display:block;color:var(--faint);font-size:.8rem}
.report-cell{max-width:300px;color:var(--muted)}
.empty-row td{text-align:center;padding:42px 22px}
.empty-note{color:var(--faint);font-size:.95rem}
.svc-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--dot,#94a3b8);
  margin-right:9px;box-shadow:0 0 9px var(--dot,#94a3b8)}
.badge{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;
  font-size:.76rem;font-weight:820;letter-spacing:.05em;text-transform:capitalize;white-space:nowrap;border:1px solid}
.badge::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.p-critical{color:#fda4af;background:rgba(244,63,94,.14);border-color:rgba(244,63,94,.55)}
.p-high{color:#fdba74;background:rgba(249,115,22,.13);border-color:rgba(249,115,22,.5)}
.p-medium{color:#fcd34d;background:rgba(245,158,11,.12);border-color:rgba(245,158,11,.45)}
.p-low{color:#6ee7b7;background:rgba(16,185,129,.12);border-color:rgba(16,185,129,.45)}
.badge-status{color:#a5c8f5;background:rgba(56,130,246,.11);border-color:rgba(96,165,250,.38)}

/* activity tabs */
.tabs{display:flex;gap:7px;flex-wrap:wrap;padding:17px 20px 0}
.tab-btn{font:inherit;font-size:.92rem;font-weight:750;color:var(--muted);cursor:pointer;
  padding:10px 18px;border-radius:999px;border:1px solid transparent;background:transparent;transition:all .2s}
.tab-btn:hover{color:#fff}
.tab-btn[aria-selected="true"]{color:#06121f;background:linear-gradient(94deg,var(--teal),var(--sky));border-color:transparent}
.tab-btn .tab-n{font-family:var(--mono);font-size:.8em;opacity:.75;margin-left:6px}
.tab-panel{padding-top:8px}
.tab-panel[hidden]{display:none}
.updated-line{display:flex;justify-content:flex-end;gap:8px;align-items:center;color:var(--faint);
  font-size:.82rem;margin:13px 4px 0}
.updated-line .live-dot{width:7px;height:7px}

/* footer */
footer{margin-top:96px;border-top:1px solid var(--line);background:rgba(5,10,24,.6);backdrop-filter:blur(12px)}
.footer-in{display:flex;flex-wrap:wrap;gap:20px 40px;align-items:flex-start;justify-content:space-between;padding:42px 0 48px}
.footer-brand{max-width:430px;color:var(--muted);font-size:.93rem}
.footer-brand .brand{margin-bottom:12px}
.footer-meta{display:flex;flex-direction:column;gap:9px;color:var(--faint);font-size:.88rem}
.safety-note{border:1px solid rgba(251,191,36,.35);background:rgba(251,191,36,.07);color:#fde68a;
  border-radius:14px;padding:13px 17px;font-size:.88rem;max-width:470px}

/* responsive */
@media (max-width:1020px){
  .stats{grid-template-columns:repeat(3,1fr)}
  .services-grid{grid-template-columns:repeat(2,1fr)}
  .sim-shell{grid-template-columns:1fr}
  .nav-links{display:none}
  .mode-pill{display:none}
}
@media (max-width:620px){
  .wrap{width:calc(100% - 28px)}
  section{padding:52px 0 4px}
  .hero{padding:56px 0 18px}
  .stats{grid-template-columns:repeat(2,1fr)}
  .services-grid{grid-template-columns:1fr}
  .svc-desc{min-height:0}
  .map-panel{padding:15px 10px 12px}
  .map-label{font-size:21px}
  .sim-main{min-height:560px}
  .transcript{padding:17px 14px;max-height:480px}
  .msg{max-width:92%}
  .composer{padding:13px}
  .send-btn{padding:0 18px}
  .call-head{padding:15px 16px}
  .wave{display:none}
  .filter-field{flex:1 1 140px;min-width:140px}
  .filter-count{margin-left:0;width:100%;padding-bottom:0}
  .result-card{margin:0 14px 14px}
}
@media (prefers-reduced-motion:reduce){
  html{scroll-behavior:auto}
  *,*::before,*::after{animation-duration:.001s!important;animation-iteration-count:1!important;
    transition-duration:.001s!important}
  .reveal{opacity:1;transform:none}
  .map-ring,.avatar-ring::after{display:none}
}
`;

/* ------------------------------------------------------------------ */
/* Client JS — data is only ever inserted via textContent              */
/* ------------------------------------------------------------------ */

const CLIENT_JS = `
(function () {
  "use strict";
  var PHRASES = {
    clinic: {
      en: ["Hello, I have had a fever and a cough for two days.", "I need to book a clinic appointment, please.", "My child has stomach pain since this morning.", "I have chest pain and I feel short of breath."],
      id: ["Halo, saya demam dan batuk sudah dua hari.", "Saya mau buat janji ke klinik, tolong.", "Anak saya sakit perut sejak pagi ini.", "Saya nyeri dada dan sesak napas."],
      es: ["Hola, tengo fiebre y tos desde hace dos días.", "Necesito reservar una cita en la clínica, por favor.", "Mi hijo tiene dolor de estómago desde esta mañana.", "Tengo dolor de pecho y me falta el aire."]
    },
    fire: {
      en: ["Help, my house is on fire and there is smoke everywhere!", "There is a fire in our building, one room is burning.", "A kitchen fire is spreading to the next room."],
      id: ["Tolong, rumah saya kebakaran dan asap di mana-mana!", "Ada kebakaran di gedung kami, satu ruangan terbakar.", "Api dapur menyebar ke ruangan sebelah."],
      es: ["¡Ayuda, mi casa está en llamas y hay humo por todas partes!", "Hay un incendio en nuestro edificio, una habitación arde.", "Un fuego en la cocina se extiende a la otra habitación."]
    },
    ambulance: {
      en: ["We need an ambulance, my father collapsed and is not responding.", "There was a road accident and a man is bleeding heavily.", "My grandmother has severe chest pain."],
      id: ["Kami butuh ambulans, ayah saya pingsan dan tidak merespons.", "Ada kecelakaan di jalan dan seorang pria perdarahan hebat.", "Nenek saya nyeri dada hebat."],
      es: ["Necesitamos una ambulancia, mi padre se desmayó y no responde.", "Hubo un accidente y un hombre sangra mucho.", "Mi abuela tiene un dolor de pecho fuerte."]
    },
    police: {
      en: ["Someone broke into our house, please send the police.", "I was robbed just now near the market.", "There is a suspicious man with a weapon outside."],
      id: ["Seseorang membobol rumah kami, tolong kirim polisi.", "Saya baru saja dirampok dekat pasar.", "Ada pria mencurigakan membawa senjata di luar."],
      es: ["Alguien entró a nuestra casa, envíen a la policía, por favor.", "Me acaban de robar cerca del mercado.", "Hay un hombre sospechoso con un arma afuera."]
    },
    disaster: {
      en: ["Our street is flooded and the water is rising fast.", "There was an earthquake and our building is damaged.", "A landslide blocked the road and people are trapped."],
      id: ["Jalan kami banjir dan air naik cepat.", "Ada gempa dan bangunan kami rusak.", "Longsor menutup jalan dan ada orang terjebak."],
      es: ["Nuestra calle está inundada y el agua sube rápido.", "Hubo un terremoto y nuestro edificio está dañado.", "Un deslizamiento bloqueó la calle y hay personas atrapadas."]
    },
    utility: {
      en: ["I smell gas strongly in our kitchen and hear hissing.", "A power line fell down and it is sparking.", "A water pipe burst and the street is flooding."],
      id: ["Saya mencium bau gas menyengat di dapur dan ada suara mendesis.", "Kabel listrik jatuh dan berpercik.", "Pipa air pecah dan jalan banjir."],
      es: ["Huele mucho a gas en la cocina y se escucha un silbido.", "Un cable eléctrico cayó y está chispeando.", "Una tubería se rompió y la calle se inunda."]
    }
  };
  var PRIORITIES = ["critical", "high", "medium", "low"];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }
  function fmtTime(v) {
    if (!v) return "—";
    var d = new Date(v);
    if (isNaN(d.getTime())) return String(v);
    return d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  var initial = {};
  try { initial = JSON.parse($("#initial-data").textContent); } catch (e) { initial = {}; }
  var state = {
    data: initial,
    incidentView: initial.incidents || [],
    sim: { service: "clinic", lang: "en", turns: [], busy: false, startedAt: null, timer: null }
  };

  function langLabel(key) {
    var list = (state.data && state.data.languages) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === key) {
        return list[i].native && list[i].native !== list[i].label
          ? list[i].label + " · " + list[i].native : list[i].label;
      }
    }
    return key || "—";
  }
  function svcLabel(id) {
    var list = (state.data && state.data.services) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label;
    return id || "—";
  }
  function answersSummary(answers) {
    if (!answers || typeof answers !== "object") return "—";
    var parts = Object.keys(answers).map(function (k) { return answers[k]; })
      .filter(Boolean).map(String);
    return parts.length ? parts.join(" · ") : "—";
  }
  function badge(text, cls) { return el("span", "badge " + cls, text); }
  function td(text, cls) { return el("td", cls || "", text == null || text === "" ? "—" : text); }
  function emptyRow(cols, msg) {
    var tr = el("tr", "empty-row");
    var cell = el("td", "");
    cell.colSpan = cols;
    cell.appendChild(el("span", "empty-note", msg));
    tr.appendChild(cell);
    return tr;
  }
  function fillBody(id, rows, cols, emptyMsg) {
    var body = document.getElementById(id);
    if (!body) return;
    body.textContent = "";
    if (!rows.length) { body.appendChild(emptyRow(cols, emptyMsg)); return; }
    rows.forEach(function (r) { body.appendChild(r); });
  }

  /* ---------------- tables ---------------- */
  function renderIncidents(list) {
    var rows = (list || []).map(function (i) {
      var tr = el("tr");
      tr.appendChild(td(i.code, "mono strong"));
      var svc = el("td");
      var dot = el("span", "svc-dot");
      dot.style.setProperty("--dot", { clinic: "#2dd4bf", fire: "#fb7185", ambulance: "#38bdf8", police: "#a78bfa", disaster: "#fbbf24", utility: "#34d399" }[i.service] || "#94a3b8");
      svc.appendChild(dot);
      svc.appendChild(document.createTextNode(svcLabel(i.service)));
      tr.appendChild(svc);
      var p = el("td");
      p.appendChild(badge(i.priority || "medium", PRIORITIES.indexOf(i.priority) >= 0 ? "p-" + i.priority : "p-medium"));
      tr.appendChild(p);
      var s = el("td"); s.appendChild(badge(i.status || "—", "badge-status")); tr.appendChild(s);
      tr.appendChild(td(langLabel(i.lang)));
      tr.appendChild(td(i.phone, "mono"));
      var unit = td(i.unit || "—");
      if (i.city) unit.appendChild(el("span", "cell-sub", i.city));
      tr.appendChild(unit);
      tr.appendChild(td(i.shelter));
      tr.appendChild(td(answersSummary(i.answers), "report-cell"));
      tr.appendChild(td(fmtTime(i.createdAt), "nowrap"));
      return tr;
    });
    fillBody("incidents-body", rows, 10,
      "No incidents match yet — run a live simulation above and the first dispatch will appear here.");
    var count = $("#filter-count");
    if (count) {
      count.textContent = "";
      count.appendChild(el("b", "", String((list || []).length)));
      count.appendChild(document.createTextNode(" incident" + ((list || []).length === 1 ? "" : "s") + " shown"));
    }
  }
  function currentFilters() {
    return {
      service: $("#filter-service").value,
      priority: $("#filter-priority").value,
      status: $("#filter-status").value
    };
  }
  function applyFiltersLocal() {
    var f = currentFilters();
    var list = ((state.data && state.data.incidents) || []).filter(function (i) {
      return (!f.service || i.service === f.service)
        && (!f.priority || i.priority === f.priority)
        && (!f.status || i.status === f.status);
    });
    state.incidentView = list;
    renderIncidents(list);
  }
  function refreshIncidentsFromServer() {
    var f = currentFilters();
    var q = new URLSearchParams();
    if (f.service) q.set("service", f.service);
    if (f.priority) q.set("priority", f.priority);
    if (f.status) q.set("status", f.status);
    fetch("/api/incidents" + (q.toString() ? "?" + q.toString() : ""), { headers: { accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("bad status"); return r.json(); })
      .then(function (data) {
        var list = Array.isArray(data) ? data : (data && data.incidents) || null;
        if (list) { state.incidentView = list; renderIncidents(list); }
      })
      .catch(function () { /* local filter already applied */ });
  }
  function renderActivity() {
    var d = state.data || {};
    fillBody("appointments-body", (d.appointments || []).map(function (a) {
      var tr = el("tr");
      tr.appendChild(td(a.code, "mono strong"));
      tr.appendChild(td(a.patientName || a.patient || a.name));
      tr.appendChild(td(a.when || a.time || a.slot));
      tr.appendChild(td(a.clinic));
      tr.appendChild(td(a.doctor));
      var t = el("td");
      if (a.triageLevel || a.triage) t.appendChild(badge(a.triageLevel || a.triage, "badge-status"));
      else t.textContent = "—";
      tr.appendChild(t);
      var s = el("td"); s.appendChild(badge(a.status || "booked", "badge-status")); tr.appendChild(s);
      return tr;
    }), 7, "No appointments yet — a clinic simulation books one in under a minute.");

    fillBody("sessions-body", (d.sessions || []).map(function (s) {
      var tr = el("tr");
      tr.appendChild(td(s.from, "mono"));
      tr.appendChild(td(langLabel(s.lang)));
      tr.appendChild(td(s.service ? svcLabel(s.service) : "—"));
      var st = el("td"); st.appendChild(badge(s.state || "—", "badge-status")); tr.appendChild(st);
      var t = el("td");
      if (s.triage) t.appendChild(badge(s.triage, "badge-status")); else t.textContent = "—";
      tr.appendChild(t);
      tr.appendChild(td(s.turns, "mono"));
      tr.appendChild(td(fmtTime(s.startedAt), "nowrap"));
      return tr;
    }), 7, "No calls yet — every simulated or real call will be listed here.");

    fillBody("escalations-body", (d.escalations || []).map(function (e) {
      var tr = el("tr");
      tr.appendChild(td(e.reason));
      tr.appendChild(td(langLabel(e.lang)));
      tr.appendChild(td(e.sessionId, "mono"));
      tr.appendChild(td(fmtTime(e.at || e.createdAt), "nowrap"));
      return tr;
    }), 4, "No escalations — critical cases hand off to a human here.");

    fillBody("sms-body", (d.smsOutbox || []).map(function (m) {
      var tr = el("tr");
      tr.appendChild(td(m.to, "mono"));
      tr.appendChild(td(m.body || m.message, "report-cell"));
      var s = el("td"); s.appendChild(badge(m.status || "queued", "badge-status")); tr.appendChild(s);
      tr.appendChild(td(fmtTime(m.at || m.createdAt), "nowrap"));
      return tr;
    }), 4, "SMS outbox is empty — confirmations queue here when Twilio REST is not configured.");

    var counts = { appointments: (d.appointments || []).length, sessions: (d.sessions || []).length,
      escalations: (d.escalations || []).length, sms: (d.smsOutbox || []).length };
    $$("[data-tab-count]").forEach(function (n) {
      n.textContent = String(counts[n.getAttribute("data-tab-count")] || 0);
    });
  }
  function syncStatusOptions() {
    var sel = $("#filter-status");
    if (!sel) return;
    var keep = sel.value;
    var seen = {};
    ((state.data && state.data.incidents) || []).forEach(function (i) { if (i.status) seen[i.status] = true; });
    ["dispatched", "escalated", "resolved", "pending", "completed"].forEach(function (s) { seen[s] = true; });
    if (keep) seen[keep] = true;
    sel.textContent = "";
    var all = el("option", "", "All statuses"); all.value = ""; sel.appendChild(all);
    Object.keys(seen).sort().forEach(function (s) {
      var o = el("option", "", s.charAt(0).toUpperCase() + s.slice(1)); o.value = s; sel.appendChild(o);
    });
    sel.value = keep;
  }
  function applyData(data) {
    if (!data || typeof data !== "object") return;
    state.data = data;
    var m = data.metrics || {};
    $$("[data-metric]").forEach(function (n) {
      var v = m[n.getAttribute("data-metric")];
      if (typeof v === "number") { n.setAttribute("data-count", String(v)); if (n.dataset.counted) n.textContent = v.toLocaleString(); }
    });
    var langStat = $("[data-stat-languages]");
    if (langStat && data.languages) {
      langStat.setAttribute("data-count", String(data.languages.length));
      if (langStat.dataset.counted) langStat.textContent = String(data.languages.length);
    }
    $$("[data-service-count]").forEach(function (n) {
      var v = (m.incidentsByService || {})[n.getAttribute("data-service-count")];
      n.textContent = String(typeof v === "number" ? v : 0);
    });
    $$(".js-mode").forEach(function (n) { n.textContent = data.mode || ""; });
    $$(".js-sms").forEach(function (n) { n.textContent = data.smsMode || ""; });
    syncStatusOptions();
    applyFiltersLocal();
    renderActivity();
    var up = $("#updated-at");
    if (up) up.textContent = "Updated " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }
  function fetchDashboard() {
    if (document.hidden) return;
    fetch("/api/dashboard", { headers: { accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("bad status"); return r.json(); })
      .then(applyData)
      .catch(function () { /* keep last data */ });
  }

  /* ---------------- simulation ---------------- */
  var transcriptEl = $("#transcript");
  function scrollTranscript() { transcriptEl.scrollTop = transcriptEl.scrollHeight; }
  function hideEmpty() { var e = $("#transcript-empty"); if (e) e.remove(); }
  function showEmpty() {
    transcriptEl.textContent = "";
    var wrap = el("div", "transcript-empty");
    wrap.id = "transcript-empty";
    wrap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9Z"/></svg>';
    wrap.appendChild(el("b", "", "The line is open."));
    wrap.appendChild(document.createTextNode(
      "Pick a service card above, tap a quick phrase, or type as the caller. The real CareRelay engine answers — triage, dispatch, booking and SMS included."));
    transcriptEl.appendChild(wrap);
  }
  function addMessage(role, text, animate) {
    hideEmpty();
    var kind = role === "caller" ? "caller" : role === "system" ? "system" : "agent";
    var wrap = el("div", "msg msg-" + kind);
    if (animate === false) wrap.style.animation = "none";
    if (kind !== "system") {
      wrap.appendChild(el("div", "msg-who", kind === "caller" ? "Caller" : "CareRelay"));
    }
    wrap.appendChild(el("div", "msg-bubble", text));
    transcriptEl.appendChild(wrap);
    scrollTranscript();
    return wrap;
  }
  function addTyping() {
    hideEmpty();
    var t = el("div", "typing");
    t.id = "typing-indicator";
    t.setAttribute("aria-label", "CareRelay is responding");
    t.appendChild(el("i")); t.appendChild(el("i")); t.appendChild(el("i"));
    transcriptEl.appendChild(t);
    scrollTranscript();
  }
  function removeTyping() { var t = $("#typing-indicator"); if (t) t.remove(); }
  function renderTranscript(list) {
    transcriptEl.textContent = "";
    (list || []).forEach(function (m, idx) {
      var role = String(m.role || "agent").toLowerCase();
      var kind = (role === "caller" || role === "user" || role === "human") ? "caller"
        : role === "system" ? "system" : "agent";
      addMessage(kind, m.text || "", idx >= list.length - 2);
    });
    scrollTranscript();
  }
  function resultItem(label, value) {
    var span = el("span");
    span.appendChild(document.createTextNode(label + " "));
    span.appendChild(el("b", "", value == null || value === "" ? "—" : value));
    return span;
  }
  function showResult(data) {
    var card = $("#result-card");
    var grid = $("#result-grid");
    grid.textContent = "";
    if (data.incident) {
      var i = data.incident;
      $("#result-kicker").textContent = i.status === "escalated" ? "Incident escalated to a human" : "Incident dispatched";
      $("#result-code").textContent = i.code || "—";
      grid.appendChild(resultItem("Service", svcLabel(i.service)));
      var p = el("span");
      p.appendChild(document.createTextNode("Priority "));
      p.appendChild(badge(i.priority || "medium", PRIORITIES.indexOf(i.priority) >= 0 ? "p-" + i.priority : "p-medium"));
      grid.appendChild(p);
      grid.appendChild(resultItem("Status", i.status));
      grid.appendChild(resultItem("Unit", i.unit));
      grid.appendChild(resultItem("City", i.city));
      if (i.shelter) grid.appendChild(resultItem("Shelter", i.shelter));
      grid.appendChild(resultItem("Caller language", langLabel(i.lang)));
      card.classList.add("show");
    } else if (data.appointment) {
      var a = data.appointment;
      $("#result-kicker").textContent = "Appointment booked";
      $("#result-code").textContent = a.code || "—";
      grid.appendChild(resultItem("Patient", a.patientName || a.patient || a.name));
      grid.appendChild(resultItem("When", a.when || a.time || a.slot));
      grid.appendChild(resultItem("Clinic", a.clinic));
      grid.appendChild(resultItem("Doctor", a.doctor));
      grid.appendChild(resultItem("Status", a.status || "booked"));
      card.classList.add("show");
    } else if (data.action) {
      var act = data.action;
      $("#result-kicker").textContent = "Action taken";
      $("#result-code").textContent = typeof act === "string" ? act : (act.type || act.action || "—");
      if (typeof act === "object" && (act.message || act.detail || act.reason)) {
        grid.appendChild(resultItem("Detail", act.message || act.detail || act.reason));
      }
      card.classList.add("show");
    } else {
      card.classList.remove("show");
    }
  }
  function phrasesFor(service, lang) {
    var byLang = PHRASES[service] || PHRASES.clinic;
    return byLang[lang] || byLang.en;
  }
  function renderChips() {
    var box = $("#chips");
    box.textContent = "";
    phrasesFor(state.sim.service, state.sim.lang).forEach(function (text) {
      var b = el("button", "chip", "“" + text + "”");
      b.type = "button";
      b.setAttribute("aria-label", "Send quick phrase: " + text);
      b.addEventListener("click", function () { sendTurn(text); });
      box.appendChild(b);
    });
  }
  function updateCallSub() {
    $("#call-sub").textContent = svcLabel(state.sim.service) + " · " + langLabel(state.sim.lang)
      + (state.sim.turns.length ? " · on call" : " · ready");
  }
  function setService(id) {
    state.sim.service = id;
    $$("[data-sim-service]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-sim-service") === id ? "true" : "false");
    });
    renderChips();
    updateCallSub();
  }
  function stopTimer() {
    if (state.sim.timer) { clearInterval(state.sim.timer); state.sim.timer = null; }
    state.sim.startedAt = null;
    $("#call-timer").textContent = "00:00";
  }
  function startTimer() {
    if (state.sim.timer) return;
    state.sim.startedAt = Date.now();
    state.sim.timer = setInterval(function () {
      var s = Math.floor((Date.now() - state.sim.startedAt) / 1000);
      var mm = String(Math.floor(s / 60)).padStart(2, "0");
      var ss = String(s % 60).padStart(2, "0");
      $("#call-timer").textContent = mm + ":" + ss;
    }, 500);
  }
  function resetSim() {
    state.sim.turns = [];
    state.sim.busy = false;
    $("#sim-send").disabled = false;
    $("#result-card").classList.remove("show");
    $("#wave").classList.remove("on");
    stopTimer();
    showEmpty();
    updateCallSub();
  }
  function sendTurn(text) {
    text = String(text || "").trim();
    if (!text || state.sim.busy) return;
    state.sim.busy = true;
    $("#sim-send").disabled = true;
    $("#wave").classList.add("on");
    startTimer();
    state.sim.turns.push(text);
    addMessage("caller", text, true);
    addTyping();
    updateCallSub();
    fetch("/api/simulate", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ service: state.sim.service, lang: state.sim.lang, turns: state.sim.turns })
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) {
          if (!r.ok) throw new Error(data.error || "Simulation request failed");
          return data;
        });
      })
      .then(function (data) {
        removeTyping();
        if (data.transcript && data.transcript.length) renderTranscript(data.transcript);
        else if (data.action) addMessage("agent", typeof data.action === "string" ? data.action : "Done.", true);
        showResult(data);
        fetchDashboard();
      })
      .catch(function () {
        removeTyping();
        addMessage("system", "Connection hiccup — your words are kept on the line. Send another message and CareRelay will pick up from here.", true);
      })
      .then(function () {
        state.sim.busy = false;
        $("#sim-send").disabled = false;
        $("#sim-input").focus();
      });
  }
  function startSimulation(id) {
    if (state.sim.busy) return;
    setService(id);
    resetSim();
    document.getElementById("simulate").scrollIntoView({ behavior: "smooth", block: "start" });
    var starter = phrasesFor(id, state.sim.lang)[0];
    setTimeout(function () { sendTurn(starter); }, 450);
  }

  /* ---------------- wiring ---------------- */
  $$("[data-start-service]").forEach(function (card) {
    card.addEventListener("click", function () { startSimulation(card.getAttribute("data-start-service")); });
  });
  $$("[data-sim-service]").forEach(function (b) {
    b.addEventListener("click", function () { setService(b.getAttribute("data-sim-service")); resetSim(); });
  });
  var langSel = $("#sim-lang");
  if (langSel) {
    if (langSel.querySelector('option[value="en"]')) langSel.value = "en";
    state.sim.lang = langSel.value || "en";
    langSel.addEventListener("change", function () {
      state.sim.lang = langSel.value;
      renderChips();
      updateCallSub();
    });
  }
  $("#composer").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var input = $("#sim-input");
    var value = input.value;
    input.value = "";
    sendTurn(value);
  });
  $("#sim-reset").addEventListener("click", resetSim);
  ["filter-service", "filter-priority", "filter-status"].forEach(function (id) {
    document.getElementById(id).addEventListener("change", function () {
      applyFiltersLocal();
      refreshIncidentsFromServer();
    });
  });
  $("#filter-clear").addEventListener("click", function () {
    $("#filter-service").value = "";
    $("#filter-priority").value = "";
    $("#filter-status").value = "";
    applyFiltersLocal();
    refreshIncidentsFromServer();
  });

  var tabBtns = $$(".tab-btn");
  function selectTab(btn, focus) {
    tabBtns.forEach(function (b) {
      var on = b === btn;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
      var panel = document.getElementById("panel-" + b.getAttribute("data-tab"));
      if (panel) panel.hidden = !on;
    });
    if (focus) btn.focus();
  }
  tabBtns.forEach(function (btn, idx) {
    btn.addEventListener("click", function () { selectTab(btn, false); });
    btn.addEventListener("keydown", function (ev) {
      var next = null;
      if (ev.key === "ArrowRight") next = tabBtns[(idx + 1) % tabBtns.length];
      else if (ev.key === "ArrowLeft") next = tabBtns[(idx - 1 + tabBtns.length) % tabBtns.length];
      else if (ev.key === "Home") next = tabBtns[0];
      else if (ev.key === "End") next = tabBtns[tabBtns.length - 1];
      if (next) { ev.preventDefault(); selectTab(next, true); }
    });
  });

  /* count-up + reveal */
  function countUp(node) {
    var target = parseInt(node.getAttribute("data-count"), 10) || 0;
    var t0 = null;
    function frame(ts) {
      if (!t0) t0 = ts;
      var p = Math.min(1, (ts - t0) / 1500);
      var eased = 1 - Math.pow(1 - p, 4);
      node.textContent = Math.round(target * eased).toLocaleString();
      if (p < 1) requestAnimationFrame(frame);
      else node.dataset.counted = "1";
    }
    requestAnimationFrame(frame);
  }
  var io = ("IntersectionObserver" in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in"); entry.target.classList.remove("reveal-init");
      $$("[data-count]", entry.target).forEach(function (n) { if (!n.dataset.counted) countUp(n); });
      if (entry.target.hasAttribute("data-count") && !entry.target.dataset.counted) countUp(entry.target);
      io.unobserve(entry.target);
    });
  }, { threshold: 0.14 }) : null;
  $$(".reveal").forEach(function (n) { if (io) { var r = n.getBoundingClientRect(); if (r.top > window.innerHeight * 0.92) n.classList.add("reveal-init"); io.observe(n); } else n.classList.add("in"); });
  $$("[data-count]").forEach(function (n) { if (io) io.observe(n); else { n.textContent = n.getAttribute("data-count"); n.dataset.counted = "1"; } });

  setService("clinic");
  applyData(initial);
  setInterval(fetchDashboard, 8000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) fetchDashboard(); });
})();
`;

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const phoneSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9Z"/></svg>`;
const arrowSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 12h15M13 6l6 6-6 6"/></svg>`;

export function dashboardHtml(env = process.env, filter = {}) {
  const data = dashboardData(env);
  const f = {
    service: SERVICE_ORDER.includes(filter?.service) ? filter.service : '',
    priority: PRIORITIES.includes(filter?.priority) ? filter.priority : '',
    status: typeof filter?.status === 'string' ? filter.status : '',
  };
  const visibleIncidents = data.incidents.filter((i) =>
    (!f.service || i.service === f.service)
    && (!f.priority || i.priority === f.priority)
    && (!f.status || i.status === f.status));

  const statusValues = [...new Set([
    ...data.incidents.map((i) => i.status).filter(Boolean),
    'dispatched', 'escalated', 'resolved', 'pending', 'completed',
    ...(f.status ? [f.status] : []),
  ])].sort();
  const option = (value, label, selected) =>
    `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;

  const stat = (value, label, sub, attrs = '') => `
      <div class="stat">
        <div class="stat-num" data-count="${esc(value)}" ${attrs}>${esc(value)}</div>
        <div class="stat-label">${esc(label)}</div>
        <div class="stat-sub">${esc(sub)}</div>
      </div>`;

  const serviceCards = data.services.map((s) => {
    const meta = SERVICE_META[s.id];
    const count = data.metrics.incidentsByService[s.id] ?? 0;
    return `
      <button type="button" class="svc-card reveal" style="--accent:${esc(meta.accent)}"
        data-start-service="${esc(s.id)}"
        aria-label="Start a live ${esc(s.label)} simulation">
        <span class="svc-top">
          <span class="svc-icon-wrap">${iconSvg(s.id)}</span>
          <span class="svc-count"><b data-service-count="${esc(s.id)}">${esc(count)}</b><span>incidents</span></span>
        </span>
        <span class="svc-name">${esc(s.label)}</span>
        <span class="svc-tag">${esc(meta.tagline)}</span>
        <span class="svc-desc">${esc(meta.desc)}</span>
        <span class="svc-foot">
          <span class="dtmf">${s.dtmf ? `Keypad <b>${esc(s.dtmf)}</b>` : 'Just talk — no keypad'}</span>
          <span class="svc-start">Simulate a call ${arrowSvg}</span>
        </span>
      </button>`;
  }).join('');

  const servicePills = data.services.map((s) => `
        <button type="button" class="svc-pill" style="--accent:${esc(SERVICE_META[s.id].accent)}"
          data-sim-service="${esc(s.id)}" aria-pressed="${s.id === 'clinic' ? 'true' : 'false'}"
          aria-label="Simulate ${esc(s.label)}">${iconSvg(s.id)}${esc(s.label)}</button>`).join('');

  const langOptions = data.languages.map((l) =>
    option(l.key, l.native && l.native !== l.label ? `${l.label} — ${l.native}` : l.label, 'en')).join('');

  const initialJson = JSON.stringify(data)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#050914">
<meta name="description" content="CareRelay — one phone number for clinic, fire, ambulance, police, disaster and utility emergencies, in 23 languages. No app, no smartphone, no literacy required.">
<title>CareRelay — One number. Every emergency. 23 languages.</title>
<style>${CSS}</style>
</head>
<body>
<div class="ambient" aria-hidden="true"></div>
<div class="glow-orb orb-a" aria-hidden="true"></div>
<div class="glow-orb orb-b" aria-hidden="true"></div>

<header class="nav">
  <div class="wrap nav-in">
    <a class="brand" href="#top" aria-label="CareRelay home">${logoSvg('nav')}<span>CareRelay<small>Emergency voice relay</small></span></a>
    <nav class="nav-links" aria-label="Dashboard sections">
      <a href="#services">Services</a>
      <a href="#simulate">Live simulation</a>
      <a href="#incidents">Incidents</a>
      <a href="#activity">Activity</a>
    </nav>
    <span class="mode-pill">Engine <b class="js-mode">${esc(data.mode)}</b> · SMS <b class="js-sms">${esc(data.smsMode)}</b></span>
    <span class="live-pill"><span class="live-dot" aria-hidden="true"></span>LIVE</span>
  </div>
</header>

<main id="top" class="wrap">

  <section class="hero" aria-labelledby="hero-title" style="padding-top:86px">
    <span class="eyebrow">Twilio ConversationRelay · Voice AI for everyone</span>
    <h1 id="hero-title">One number.<br><span class="grad-warm">Every emergency.</span><br><span class="grad">23 languages.</span></h1>
    <p class="hero-sub">Clinic, fire, ambulance, police, disaster, utility — <b>one phone call</b> reaches them all.
      CareRelay listens in the caller&rsquo;s own language, triages, dispatches the nearest unit and texts a confirmation.
      <b>No app. No smartphone. No reading required.</b> Any phone that can dial can save a life.</p>
    <div class="hero-cta">
      <a class="btn btn-primary" href="#simulate">${phoneSvg.replace('<svg', '<svg width="18" height="18"')} Try a live simulated call</a>
      <a class="btn btn-ghost" href="#services">Explore the six services</a>
    </div>
    <p class="hero-note">The simulation below runs the real engine — same triage, dispatch, booking and SMS pipeline as a phone call.</p>
    <div class="stats reveal" aria-label="CareRelay at a glance">
      ${stat(data.languages.length, 'Languages', 'spoken, not typed', 'data-stat-languages')}
      ${stat(data.services.length, 'Emergency services', 'one shared number')}
      ${stat(4, 'Coverage cities', 'and growing')}
      ${stat(data.metrics.calls, 'Calls handled', 'live counter', 'data-metric="calls"')}
      ${stat(data.metrics.incidents, 'Incidents dispatched', 'live counter', 'data-metric="incidents"')}
      ${stat(data.metrics.bookings, 'Clinic bookings', 'live counter', 'data-metric="bookings"')}
    </div>
  </section>

  <section aria-labelledby="map-title" class="reveal">
    <span class="eyebrow">Coverage</span>
    <h2 class="section-title" id="map-title">Where a basic phone<br>is already enough.</h2>
    <p class="section-sub">Four launch cities across four continents — chosen where feature phones outnumber smartphones
      and emergency numbers differ by district. CareRelay answers in the language the caller actually speaks.</p>
    <div class="map-panel">
      ${worldMapSvg()}
      <div class="map-caption">
        <span><b>Jakarta · Nairobi · Manila · Mexico City</b> — nearest-unit dispatch in every city.</span>
        <span class="city-chips" aria-hidden="true">
          <span class="city-chip">Bahasa Indonesia</span><span class="city-chip">Kiswahili</span>
          <span class="city-chip">Filipino</span><span class="city-chip">Español</span><span class="city-chip">+19 more</span>
        </span>
      </div>
    </div>
  </section>

  <section id="services" aria-labelledby="services-title">
    <span class="eyebrow">Six services, one call</span>
    <h2 class="section-title" id="services-title">Say what happened.<br>We route the rest.</h2>
    <p class="section-sub">Callers never memorise six numbers. They describe the problem — or press one key —
      and deterministic safety rules (never the LLM alone) score priority and assign the closest unit.
      Tap any card to hear how it feels.</p>
    <div class="services-grid">${serviceCards}
    </div>
  </section>

  <section id="simulate" aria-labelledby="simulate-title">
    <span class="eyebrow">Live simulation</span>
    <h2 class="section-title" id="simulate-title">Be the caller.</h2>
    <p class="section-sub">Type as if you were speaking on the phone. The real CareRelay engine replies,
      asks the intake questions a dispatcher would, and creates a genuine incident or booking you can watch
      land in the tables below.</p>
    <div class="sim-shell reveal">
      <div class="sim-side">
        <h3>Call setup</h3>
        <p>Choose who you need and the language you speak. Quick phrases are realistic openers — or write your own.</p>
        <span class="field-label" id="sim-service-label">Service</span>
        <div class="pill-row" role="group" aria-labelledby="sim-service-label">${servicePills}
        </div>
        <label class="field-label" for="sim-lang">Caller language (${esc(data.languages.length)} supported)</label>
        <select id="sim-lang" aria-label="Caller language">${langOptions}</select>
        <span class="field-label">Quick phrases</span>
        <div class="chips" id="chips"></div>
        <p class="sim-note">Red-flag words — trapped, weapon, not breathing, strong gas smell — escalate instantly,
          in every language, before any model is consulted. Safety rules always win.</p>
      </div>

      <div class="sim-main">
        <div class="call-head">
          <span class="avatar-ring" aria-hidden="true">${phoneSvg}</span>
          <div>
            <div class="call-title">CareRelay dispatch</div>
            <div class="call-sub" id="call-sub">Clinic · English · ready</div>
          </div>
          <div class="call-meta">
            <span class="wave" id="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
            <span class="call-timer" id="call-timer" aria-label="Call duration">00:00</span>
            <button type="button" class="reset-btn" id="sim-reset" aria-label="Reset the simulated call">Reset call</button>
          </div>
        </div>
        <div class="transcript" id="transcript" aria-live="polite" aria-label="Simulated call transcript">
          <div class="transcript-empty" id="transcript-empty">
            ${phoneSvg}
            <b>The line is open.</b>
            Pick a service card above, tap a quick phrase, or type as the caller.
            The real CareRelay engine answers — triage, dispatch, booking and SMS included.
          </div>
        </div>
        <div class="result-card" id="result-card" role="status">
          <div class="result-kicker" id="result-kicker">Incident dispatched</div>
          <div class="result-code" id="result-code">—</div>
          <div class="result-grid" id="result-grid"></div>
        </div>
        <form class="composer" id="composer">
          <label class="field-label" for="sim-input" style="position:absolute;left:-9999px">Speak as the caller</label>
          <input type="text" id="sim-input" autocomplete="off" maxlength="500"
            placeholder="Speak as the caller… e.g. Help, my house is on fire!">
          <button type="submit" class="send-btn" id="sim-send" aria-label="Send caller message">
            Send ${arrowSvg}
          </button>
        </form>
      </div>
    </div>
  </section>

  <section id="incidents" aria-labelledby="incidents-title">
    <span class="eyebrow">Dispatch board</span>
    <h2 class="section-title" id="incidents-title">Incidents, as they land.</h2>
    <p class="section-sub">Every dispatch with its priority, assigned unit, shelter and the caller&rsquo;s language.
      Phone numbers are always redacted. Filter by service, priority or status — the board refreshes itself.</p>
    <div class="panel reveal">
      <div class="filter-bar">
        <div class="filter-field">
          <label for="filter-service">Service</label>
          <select id="filter-service" aria-label="Filter incidents by service">
            ${option('', 'All services', f.service)}
            ${data.services.map((s) => option(s.id, s.label, f.service)).join('')}
          </select>
        </div>
        <div class="filter-field">
          <label for="filter-priority">Priority</label>
          <select id="filter-priority" aria-label="Filter incidents by priority">
            ${option('', 'All priorities', f.priority)}
            ${PRIORITIES.map((p) => option(p, p[0].toUpperCase() + p.slice(1), f.priority)).join('')}
          </select>
        </div>
        <div class="filter-field">
          <label for="filter-status">Status</label>
          <select id="filter-status" aria-label="Filter incidents by status">
            ${option('', 'All statuses', f.status)}
            ${statusValues.map((s) => option(s, s[0].toUpperCase() + s.slice(1), f.status)).join('')}
          </select>
        </div>
        <button type="button" class="clear-btn" id="filter-clear">Clear filters</button>
        <span class="filter-count" id="filter-count"><b>${esc(visibleIncidents.length)}</b> incident${visibleIncidents.length === 1 ? '' : 's'} shown</span>
      </div>
      <div class="table-scroll">
        <table aria-label="Incidents">
          <thead><tr>
            <th scope="col">Code</th><th scope="col">Service</th><th scope="col">Priority</th>
            <th scope="col">Status</th><th scope="col">Caller language</th><th scope="col">Phone</th>
            <th scope="col">Unit</th><th scope="col">Shelter</th><th scope="col">Report</th><th scope="col">Created</th>
          </tr></thead>
          <tbody id="incidents-body">${incidentRows(data, visibleIncidents)}</tbody>
        </table>
      </div>
    </div>
    <p class="updated-line"><span class="live-dot" aria-hidden="true"></span>
      <span id="updated-at">Live — refreshes every 8 seconds, no reload</span></p>
  </section>

  <section id="activity" aria-labelledby="activity-title">
    <span class="eyebrow">Operations</span>
    <h2 class="section-title" id="activity-title">Bookings, calls,<br>escalations &amp; SMS.</h2>
    <p class="section-sub">The full operational trail behind every call:
      <b>${esc(data.metrics.prompts)}</b> prompts heard,
      <b>${esc(data.metrics.emergencies)}</b> emergencies flagged,
      <b>${esc(data.metrics.escalations)}</b> human escalations,
      <b>${esc(data.metrics.interrupts)}</b> barge-in interrupts handled,
      <b>${esc(data.metrics.smsQueued)}</b> SMS queued / <b>${esc(data.metrics.smsSent)}</b> sent.</p>
    <div class="panel reveal">
      <div class="tabs" role="tablist" aria-label="Activity tables">
        <button type="button" class="tab-btn" role="tab" id="tab-appointments" data-tab="appointments"
          aria-selected="true" aria-controls="panel-appointments">Appointments<span class="tab-n" data-tab-count="appointments">${esc(data.appointments.length)}</span></button>
        <button type="button" class="tab-btn" role="tab" id="tab-sessions" data-tab="sessions" tabindex="-1"
          aria-selected="false" aria-controls="panel-sessions">Recent calls<span class="tab-n" data-tab-count="sessions">${esc(data.sessions.length)}</span></button>
        <button type="button" class="tab-btn" role="tab" id="tab-escalations" data-tab="escalations" tabindex="-1"
          aria-selected="false" aria-controls="panel-escalations">Escalations<span class="tab-n" data-tab-count="escalations">${esc(data.escalations.length)}</span></button>
        <button type="button" class="tab-btn" role="tab" id="tab-sms" data-tab="sms" tabindex="-1"
          aria-selected="false" aria-controls="panel-sms">SMS outbox<span class="tab-n" data-tab-count="sms">${esc(data.smsOutbox.length)}</span></button>
      </div>

      <div class="tab-panel" role="tabpanel" id="panel-appointments" aria-labelledby="tab-appointments">
        <div class="table-scroll"><table aria-label="Appointments">
          <thead><tr><th scope="col">Code</th><th scope="col">Patient</th><th scope="col">When</th>
          <th scope="col">Clinic</th><th scope="col">Doctor</th><th scope="col">Triage</th><th scope="col">Status</th></tr></thead>
          <tbody id="appointments-body">${appointmentRows(data)}</tbody>
        </table></div>
      </div>
      <div class="tab-panel" role="tabpanel" id="panel-sessions" aria-labelledby="tab-sessions" hidden>
        <div class="table-scroll"><table aria-label="Recent calls">
          <thead><tr><th scope="col">From</th><th scope="col">Language</th><th scope="col">Service</th>
          <th scope="col">State</th><th scope="col">Triage</th><th scope="col">Turns</th><th scope="col">Started</th></tr></thead>
          <tbody id="sessions-body">${sessionRows(data)}</tbody>
        </table></div>
      </div>
      <div class="tab-panel" role="tabpanel" id="panel-escalations" aria-labelledby="tab-escalations" hidden>
        <div class="table-scroll"><table aria-label="Escalations">
          <thead><tr><th scope="col">Reason</th><th scope="col">Language</th>
          <th scope="col">Session</th><th scope="col">At</th></tr></thead>
          <tbody id="escalations-body">${escalationRows(data)}</tbody>
        </table></div>
      </div>
      <div class="tab-panel" role="tabpanel" id="panel-sms" aria-labelledby="tab-sms" hidden>
        <div class="table-scroll"><table aria-label="SMS outbox">
          <thead><tr><th scope="col">To</th><th scope="col">Message</th>
          <th scope="col">Status</th><th scope="col">At</th></tr></thead>
          <tbody id="sms-body">${smsRows(data)}</tbody>
        </table></div>
      </div>
    </div>
  </section>
</main>

<footer>
  <div class="wrap footer-in">
    <div class="footer-brand">
      <a class="brand" href="#top" aria-label="CareRelay home">${logoSvg('foot')}<span>CareRelay<small>Emergency voice relay</small></span></a>
      One number for clinic, fire, ambulance, police, disaster and utility emergencies —
      answered in 23 languages on any phone that can dial. Built on Twilio ConversationRelay.
    </div>
    <div class="footer-meta">
      <span>Engine mode: <b class="js-mode">${esc(data.mode)}</b></span>
      <span>SMS mode: <b class="js-sms">${esc(data.smsMode)}</b></span>
      <span>${esc(data.languages.length)} languages · ${esc(data.services.length)} services · 4 cities</span>
      <span>Caller numbers are redacted everywhere on this board.</span>
    </div>
    <p class="safety-note"><b>Real emergency?</b> This dashboard is a hackathon demonstration.
      If someone is in danger right now, call your local emergency number first.</p>
  </div>
</footer>

<script type="application/json" id="initial-data">${initialJson}</script>
<script>${CLIENT_JS}</script>
</body>
</html>`;
}
