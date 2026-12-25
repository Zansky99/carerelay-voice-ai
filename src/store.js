// In-memory store (demo/hackathon). Swap for Postgres/Redis in production — same interface.
import { createHash } from 'node:crypto';

export const store = {
  sessions: new Map(),      // sessionId -> session
  appointments: new Map(),  // code -> appointment
  smsOutbox: [],            // {to, body, status, at, providerId?}
  escalations: [],          // {sessionId, reason, at, lang}
  audit: [],                // {at, event, detail}
  metrics: { calls: 0, prompts: 0, bookings: 0, escalations: 0, emergencies: 0, smsQueued: 0, smsSent: 0, interrupts: 0 },
};

export function audit(event, detail = {}) {
  store.audit.push({ at: new Date().toISOString(), event, detail });
  if (store.audit.length > 500) store.audit.splice(0, store.audit.length - 500);
}

export function bookingCode(seed) {
  const h = createHash('sha256').update(String(seed)).digest('hex').slice(0, 6).toUpperCase();
  return `CR-${h}`;
}

export function redactPhone(p) {
  if (!p) return 'unknown';
  const s = String(p);
  return s.length <= 5 ? '***' : `${s.slice(0, 4)}***${s.slice(-2)}`;
}

export function resetStore() {
  store.sessions.clear(); store.appointments.clear();
  store.smsOutbox.length = 0; store.escalations.length = 0; store.audit.length = 0;
  Object.keys(store.metrics).forEach((k) => { store.metrics[k] = 0; });
}
