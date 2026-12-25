// ConversationRelay session engine: deterministic state machine + optional LLM intent assist.
// Reply shape: { texts: [..spoken..], action?: 'escalate'|'end', handoffData?, language? }
import { t, detectLanguage, LANGUAGES } from './i18n.js';
import { findRedFlag, extractSymptom, parseDurationDays, parseSeverity, parseAgeGroup, triageAssess, searchSlots, matchCity, bookAppointment, cancelAppointment, sendSmsFollowUp, smsForBooking } from './tools.js';
import { describeSlot } from './data.js';
import { store, audit } from './store.js';
import { classifyIntentWithLLM } from './llm.js';

export function createSession({ sessionId, callSid, from, to, lang = 'en' }) {
  const session = {
    sessionId, callSid: callSid || null, from: from || 'unknown', to: to || null,
    lang: LANGUAGES[lang] ? lang : 'en', state: 'greeting',
    intake: { symptom: null, durationDays: null, severity: null, ageGroup: null },
    triage: null, city: undefined, offeredSlots: [], patientName: null,
    transcript: [], startedAt: new Date().toISOString(), endedAt: null,
  };
  store.sessions.set(sessionId, session);
  store.metrics.calls += 1;
  audit('call.started', { sessionId, lang: session.lang });
  return session;
}

function reply(session, texts, extra = {}) {
  const arr = Array.isArray(texts) ? texts : [texts];
  session.transcript.push({ role: 'assistant', text: arr.join(' '), at: new Date().toISOString() });
  return { texts: arr, language: LANGUAGES[session.lang].code, ...extra };
}

function escalate(session, reason) {
  store.metrics.escalations += 1;
  if (reason.startsWith('red-flag')) store.metrics.emergencies += 1;
  store.escalations.push({ sessionId: session.sessionId, reason, lang: session.lang, at: new Date().toISOString() });
  audit('call.escalated', { sessionId: session.sessionId, reason });
  session.state = 'escalated';
  const s = t(session.lang);
  const isEmergency = reason.startsWith('red-flag');
  return reply(session, isEmergency ? [s.triageEmergency, s.notDiagnosis] : [s.escalate],
    { action: 'escalate', handoffData: JSON.stringify({ reason, lang: session.lang, intake: session.intake, triage: session.triage, from: session.from }) });
}

function offerSlots(session) {
  session.offeredSlots = searchSlots({ city: session.city || null, lang: session.lang, limit: 3 });
  session.state = 'choosing-slot';
  const list = session.offeredSlots.map((slot, i) => `${i + 1}: ${describeSlot(slot, session.lang).text}.`).join(' ');
  return reply(session, t(session.lang).askSlot(list));
}

function afterTriage(session) {
  const s = t(session.lang);
  session.triage = triageAssess({ ...session.intake, redFlag: null });
  audit('triage.assessed', { sessionId: session.sessionId, level: session.triage.level });
  if (session.triage.level === 'emergency') return escalate(session, 'red-flag:' + session.triage.reason);
  const lead = session.triage.level === 'urgent' ? s.triageUrgent
    : session.triage.level === 'self-care' ? s.triageSelfCare : s.triageRoutine;
  session.state = 'confirm-booking';
  return reply(session, [lead, s.notDiagnosis, session.triage.level === 'self-care' ? '' : s.askCity].filter(Boolean));
}

const INTENT_RULES = [
  ['human', /\b(human|nurse|operator|agent|person)\b|perawat|petugas|manusia|enfermera|persona real/i],
  ['cancel', /cancel|batalkan|cancelar|reschedule|ubah jadwal|cambiar/i],
  ['book', /book|appointment|janji|reserv|cita|jadwal/i],
  ['triage', /symptom|gejala|síntoma|sintoma|fever|demam|fiebre|cough|batuk|sick|sakit|pain|nyeri|dolor|headache|pusing/i],
  ['goodbye', /goodbye|bye|terima kasih|sampai jumpa|gracias|adiós|adios|thank you|thanks/i],
];
export function ruleIntent(text) {
  const hit = INTENT_RULES.find(([, p]) => p.test(String(text || '')));
  return hit ? hit[0] : 'unknown';
}

export async function handlePrompt(session, rawText, env = process.env) {
  const text = String(rawText || '').trim();
  store.metrics.prompts += 1;
  session.transcript.push({ role: 'caller', text, at: new Date().toISOString() });
  const s = () => t(session.lang);

  // 1) Language switch (explicit or strong signal) — before anything else.
  const detected = detectLanguage(text, session.lang);
  const explicitLang = /bahasa indonesia|indonesian|español|espanol|spanish|\benglish\b/i.test(text);
  if (detected !== session.lang && (explicitLang || session.state === 'greeting')) {
    session.lang = detected;
    audit('call.language', { sessionId: session.sessionId, lang: detected });
    if (explicitLang && text.length < 40) return reply(session, s().languageSwitched + ' ' + s().welcome);
  }

  // 2) Red flags ALWAYS win, in any state, in any supported language.
  const redFlag = findRedFlag(text);
  if (redFlag) return escalate(session, 'red-flag:' + redFlag.id);

  // 3) State machine.
  switch (session.state) {
    case 'intake-symptom': {
      session.intake.symptom = extractSymptom(text) || text.slice(0, 60);
      session.state = 'intake-duration';
      return reply(session, s().askDuration);
    }
    case 'intake-duration': {
      session.intake.durationDays = parseDurationDays(text);
      if (session.intake.durationDays === null) session.intake.durationDays = 1;
      session.state = 'intake-severity';
      return reply(session, s().askSeverity);
    }
    case 'intake-severity': {
      session.intake.severity = parseSeverity(text);
      if (session.intake.severity === null) return reply(session, s().askSeverity);
      session.state = 'intake-age';
      return reply(session, s().askAge);
    }
    case 'intake-age': {
      session.intake.ageGroup = parseAgeGroup(text) || 'adult';
      return afterTriage(session);
    }
    case 'confirm-booking': {
      if (/^(no|tidak|nggak|enggak|no gracias)\b/i.test(text)) {
        session.state = 'done';
        return reply(session, s().goodbye, { action: 'end' });
      }
      const city = matchCity(text);
      if (city !== undefined) { session.city = city; return offerSlots(session); }
      if (/yes|ya|iya|sí|si|ok|boleh|book|janji|reserv/i.test(text)) {
        session.state = 'asking-city';
        return reply(session, s().askCity);
      }
      session.state = 'asking-city';
      return reply(session, s().askCity);
    }
    case 'asking-city': {
      const city = matchCity(text);
      session.city = city === undefined ? null : city;
      return offerSlots(session);
    }
    case 'choosing-slot': {
      if (/repeat|ulang|repite|again/i.test(text)) {
        const list = session.offeredSlots.map((slot, i) => `${i + 1}: ${describeSlot(slot, session.lang).text}.`).join(' ');
        return reply(session, [s().repeatSlots, s().askSlot(list)]);
      }
      const m = text.match(/\b([123])\b/) || text.match(/\b(one|two|three|satu|dua|tiga|uno|dos|tres)\b/i);
      const wordNum = { one: 1, two: 2, three: 3, satu: 1, dua: 2, tiga: 3, uno: 1, dos: 2, tres: 3 };
      const idx = m ? (Number(m[1]) || wordNum[m[1].toLowerCase()]) - 1 : -1;
      if (idx < 0 || !session.offeredSlots[idx]) return offerSlots(session);
      session.chosenSlot = session.offeredSlots[idx];
      session.state = 'asking-name';
      return reply(session, s().askName);
    }
    case 'asking-name': {
      session.patientName = text.replace(/^(my name is|nama saya|me llamo|soy)\s+/i, '').slice(0, 60) || 'Guest';
      const appt = bookAppointment({
        slot: session.chosenSlot, patientName: session.patientName, phone: session.from,
        lang: session.lang, triageLevel: session.triage?.level,
      });
      session.appointment = appt;
      await sendSmsFollowUp({ to: session.from, body: smsForBooking(appt), env });
      session.state = 'done';
      return reply(session, [s().booked(appt.code, appt.when, appt.clinic, appt.doctor), s().goodbye], { action: 'end', appointment: appt });
    }
    case 'cancelling': {
      const codeMatch = text.toUpperCase().match(/CR-[A-Z0-9]{6}/);
      const appt = codeMatch ? cancelAppointment(codeMatch[0]) : null;
      session.state = 'done';
      if (!appt) return reply(session, s().noBooking);
      await sendSmsFollowUp({ to: session.from, body: s().cancelled(appt.code), env });
      return reply(session, [s().cancelled(appt.code), s().goodbye], { action: 'end' });
    }
    default: break;
  }

  // 4) Intent routing (greeting / free-form). LLM assist only if rules are unsure.
  let intent = ruleIntent(text);
  // Symptom mentioned => triage first, even if caller also said "book/janji".
  if (extractSymptom(text) && intent !== 'human' && intent !== 'cancel') intent = 'triage';
  if (intent === 'unknown') {
    const llmIntent = await classifyIntentWithLLM(text, env).catch(() => null);
    if (llmIntent) intent = llmIntent;
  }
  if (intent === 'human') return escalate(session, 'caller-requested-human');
  if (intent === 'cancel') { session.state = 'cancelling'; return reply(session, session.lang === 'id' ? 'Baik, sebutkan kode booking Anda, contoh CR-ABC123.' : session.lang === 'es' ? 'Claro, dígame su código de reserva, por ejemplo CR-ABC123.' : 'Sure — please say your booking code, for example CR-ABC123.'); }
  if (intent === 'goodbye' && session.state !== 'greeting') { session.state = 'done'; return reply(session, s().goodbye, { action: 'end' }); }
  if (intent === 'book') {
    const city = matchCity(text);
    if (city !== undefined) { session.city = city; return offerSlots(session); }
    session.state = 'asking-city';
    return reply(session, s().askCity);
  }
  if (intent === 'triage') {
    const symptom = extractSymptom(text);
    if (symptom) { session.intake.symptom = symptom; session.state = 'intake-duration'; return reply(session, s().askDuration); }
    session.state = 'intake-symptom';
    return reply(session, s().askSymptom);
  }
  if (session.state === 'greeting') { session.state = 'menu'; return reply(session, s().fallback); }
  return reply(session, s().fallback);
}

export function handleDtmf(session, digit) {
  const s = () => t(session.lang);
  if (digit === '0') return escalate(session, 'dtmf-human');
  if (digit === '9') return escalate(session, 'red-flag:dtmf-emergency');
  const langEntry = Object.entries(LANGUAGES).find(([, v]) => v.dtmf === digit);
  if (langEntry && session.state === 'greeting' || langEntry && session.state === 'menu') {
    session.lang = langEntry[0];
    return reply(session, s().languageSwitched + ' ' + s().welcome);
  }
  if (['1', '2', '3'].includes(digit) && session.state === 'choosing-slot') {
    return handlePrompt(session, digit);
  }
  return reply(session, s().fallback);
}

export function endSession(session) {
  session.endedAt = new Date().toISOString();
  audit('call.ended', { sessionId: session.sessionId, state: session.state });
}
