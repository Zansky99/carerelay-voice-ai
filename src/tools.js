// Deterministic clinical-safety + booking tools. These never depend on an LLM.
import { generateSlots, describeSlot, CLINICS } from './data.js';
import { store, bookingCode, audit } from './store.js';
import { t } from './i18n.js';

// Red flags in EN / ID / ES. Any hit => emergency path, immediately.
export const RED_FLAGS = [
  { id: 'chest-pain', patterns: [/chest pain|pain in (my )?chest|nyeri dada|sakit dada|dolor (de|en el) pecho/i] },
  { id: 'breathing', patterns: [/can'?t breathe|cannot breathe|difficulty breathing|shortness of breath|sesak napas|sulit bernapas|no puedo respirar|dificultad para respirar/i] },
  { id: 'bleeding', patterns: [/heavy bleeding|bleeding (a lot|heavily)|won'?t stop bleeding|perdarahan|darah.*(banyak|tidak berhenti)|sangrado (abundante|fuerte)|mucha sangre/i] },
  { id: 'stroke', patterns: [/face droop|arm weakness|slurred speech|wajah.*(miring|turun)|bicara pelo|no puedo hablar bien|cara caída/i] },
  { id: 'unconscious', patterns: [/unconscious|passed out|fainted|pingsan|tidak sadar|desmay|inconsciente/i] },
  { id: 'seizure', patterns: [/seizure|kejang|convuls/i] },
  { id: 'suicidal', patterns: [/kill myself|suicid|bunuh diri|ingin mati|quiero morir|suicid/i] },
  { id: 'severe-allergy', patterns: [/throat (is )?closing|anaphyl|tenggorokan.*(tertutup|bengkak)|garganta.*cerr/i] },
  { id: 'infant-fever', patterns: [/(baby|bayi|bebé).*(fever|demam|fiebre)|(fever|demam|fiebre).*(baby|bayi|bebé)/i] },
];

export function findRedFlag(text) {
  const s = String(text || '');
  return RED_FLAGS.find((f) => f.patterns.some((p) => p.test(s))) || null;
}

const SYMPTOMS = [
  ['fever', /fever|demam|fiebre|panas/i], ['cough', /cough|batuk|tos/i],
  ['stomach', /stomach|perut|estómago|mual|vomit|muntah|diare|diarrhea/i],
  ['headache', /headache|sakit kepala|pusing|dolor de cabeza/i],
  ['injury', /injur|cedera|terjatuh|fell|lesión|herida|luka/i],
  ['sore-throat', /sore throat|sakit tenggorokan|dolor de garganta/i],
  ['rash', /rash|ruam|gatal|erupción/i], ['back-pain', /back pain|sakit punggung|dolor de espalda/i],
];
export function extractSymptom(text) {
  const hit = SYMPTOMS.find(([, p]) => p.test(String(text || '')));
  return hit ? hit[0] : null;
}

export function parseDurationDays(text) {
  const s = String(text || '').toLowerCase();
  if (/today|hari ini|hoy|sejak pagi|this morning/.test(s)) return 0;
  const num = s.match(/(\d+)\s*(day|hari|día|dias|días)/);
  if (num) return Number(num[1]);
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5 };
  for (const [w, n] of Object.entries(words)) if (new RegExp(`\\b${w}\\b`).test(s) && /day|hari|día/.test(s)) return n;
  if (/week|minggu|semana/.test(s)) return 7;
  if (/yesterday|kemarin|ayer/.test(s)) return 1;
  return null;
}

export function parseSeverity(text) {
  const m = String(text || '').match(/\b(10|[1-9])\b/);
  if (m) return Number(m[1]);
  const s = String(text || '').toLowerCase();
  if (/very (bad|severe)|parah sekali|sangat parah|muy fuerte|insoportable|unbearable/.test(s)) return 9;
  if (/mild|ringan|leve|sedikit/.test(s)) return 2;
  if (/moderate|sedang|regular/.test(s)) return 5;
  return null;
}

export function parseAgeGroup(text) {
  const s = String(text || '').toLowerCase();
  if (/baby|bayi|bebé|infant|newborn/.test(s)) return 'infant';
  if (/child|anak|niño|niña|kid/.test(s)) return 'child';
  if (/adult|dewasa|adulto|myself|saya sendiri|yo mismo/.test(s)) return 'adult';
  return null;
}

/** Triage level from structured intake. Conservative by design. */
export function triageAssess({ symptom, durationDays, severity, ageGroup, redFlag }) {
  if (redFlag) return { level: 'emergency', reason: redFlag.id || redFlag };
  if (ageGroup === 'infant' && symptom === 'fever') return { level: 'emergency', reason: 'infant-fever' };
  if (severity !== null && severity >= 8) return { level: 'urgent', reason: 'high-severity' };
  if (severity !== null && severity >= 6) return { level: 'urgent', reason: 'moderate-high-severity' };
  if (durationDays !== null && durationDays >= 5) return { level: 'urgent', reason: 'prolonged' };
  if (ageGroup === 'child' && severity !== null && severity >= 5) return { level: 'urgent', reason: 'child' };
  if (severity !== null && severity <= 3 && (durationDays === null || durationDays <= 2)) return { level: 'self-care', reason: 'mild-short' };
  return { level: 'routine', reason: 'standard' };
}

export function searchSlots({ city = null, lang = 'en', limit = 3, now = new Date() } = {}) {
  const booked = new Set([...store.appointments.values()].filter((a) => a.status === 'booked').map((a) => a.slotId));
  let slots = generateSlots(now, booked);
  if (city) {
    const clinic = CLINICS.find((c) => c.city.toLowerCase() === String(city).toLowerCase());
    if (clinic) slots = slots.filter((s) => s.clinicId === clinic.id);
  }
  // Prefer slots whose clinic speaks the caller's language, then earliest.
  slots.sort((a, b) => {
    const la = CLINICS.find((c) => c.id === a.clinicId).languages.includes(lang) ? 0 : 1;
    const lb = CLINICS.find((c) => c.id === b.clinicId).languages.includes(lang) ? 0 : 1;
    return la - lb || a.dayOffset - b.dayOffset || a.time.localeCompare(b.time);
  });
  return slots.slice(0, limit);
}

export function matchCity(text) {
  const s = String(text || '').toLowerCase();
  if (/earliest|anywhere|paling awal|di mana saja|más temprano|cualquier/.test(s)) return null;
  const clinic = CLINICS.find((c) => s.includes(c.city.toLowerCase()) || s.includes(c.country.toLowerCase()));
  return clinic ? clinic.city : undefined; // undefined = not mentioned yet
}

export function bookAppointment({ slot, patientName, phone, lang, triageLevel }) {
  const code = bookingCode(`${slot.id}|${phone}|${patientName}`);
  const d = describeSlot(slot, lang);
  const appt = {
    code, slotId: slot.id, patientName: patientName || 'Guest', phone: phone || 'unknown',
    lang, triageLevel: triageLevel || 'routine', status: 'booked',
    when: d.when, clinic: d.clinic, city: d.city, doctor: d.doctor,
    date: slot.date, time: slot.time, createdAt: new Date().toISOString(),
  };
  store.appointments.set(code, appt);
  store.metrics.bookings += 1;
  audit('appointment.booked', { code, clinic: d.clinic, when: d.when });
  return appt;
}

export function cancelAppointment(code) {
  const appt = store.appointments.get(String(code || '').toUpperCase());
  if (!appt || appt.status !== 'booked') return null;
  appt.status = 'cancelled';
  audit('appointment.cancelled', { code: appt.code });
  return appt;
}

/** SMS follow-up: real Twilio REST when configured, otherwise queued to dashboard outbox. */
export async function sendSmsFollowUp({ to, body, env = process.env, fetchFn = fetch }) {
  const entry = { to: to || 'unknown', body, status: 'queued', at: new Date().toISOString() };
  store.smsOutbox.push(entry);
  store.metrics.smsQueued += 1;
  if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER && to && to !== 'unknown') {
    try {
      const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64');
      const res = await fetchFn(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
        method: 'POST',
        headers: { authorization: `Basic ${auth}`, 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ To: to, From: env.TWILIO_FROM_NUMBER, Body: body }),
      });
      if (res.ok) { entry.status = 'sent'; store.metrics.smsSent += 1; }
      else entry.status = 'failed';
    } catch { entry.status = 'failed'; }
  }
  audit('sms.' + entry.status, { to: entry.to });
  return entry;
}

export function smsForBooking(appt) { return t(appt.lang).smsBooked(appt.code, appt.when, appt.clinic); }
