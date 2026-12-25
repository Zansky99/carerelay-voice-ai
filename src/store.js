// In-memory store (demo/hackathon). Swap for Postgres/Redis in production — same interface.
import { createHash } from 'node:crypto';

export const store = {
  sessions: new Map(),      // sessionId -> session
  appointments: new Map(),  // code -> appointment
  incidents: new Map(),     // code -> incident (fire/ambulance/police/disaster/utility)
  smsOutbox: [],            // {to, body, status, at, providerId?}
  escalations: [],          // {sessionId, reason, at, lang}
  audit: [],                // {at, event, detail}
  metrics: { calls: 0, prompts: 0, bookings: 0, escalations: 0, emergencies: 0, smsQueued: 0, smsSent: 0, interrupts: 0, incidents: 0, incidentsByService: { clinic: 0, fire: 0, ambulance: 0, police: 0, disaster: 0, utility: 0 } },
};

export function audit(event, detail = {}) {
  store.audit.push({ at: new Date().toISOString(), event, detail });
  if (store.audit.length > 500) store.audit.splice(0, store.audit.length - 500);
}

export function bookingCode(seed) {
  const h = createHash('sha256').update(String(seed)).digest('hex').slice(0, 6).toUpperCase();
  return `CR-${h}`;
}
export function incidentCode(prefix, seed) {
  const h = createHash('sha256').update(String(seed)).digest('hex').slice(0, 6).toUpperCase();
  return `${prefix}-${h}`;
}

export function redactPhone(p) {
  if (!p) return 'unknown';
  const s = String(p);
  return s.length <= 5 ? '***' : `${s.slice(0, 4)}***${s.slice(-2)}`;
}

export function resetStore() {
  store.sessions.clear(); store.appointments.clear(); store.incidents.clear();
  store.smsOutbox.length = 0; store.escalations.length = 0; store.audit.length = 0;
  Object.keys(store.metrics).forEach((k) => {
    if (k === 'incidentsByService') Object.keys(store.metrics[k]).forEach((s) => { store.metrics[k][s] = 0; });
    else store.metrics[k] = 0;
  });
}
