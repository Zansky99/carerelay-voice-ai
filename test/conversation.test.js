import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession, handlePrompt, handleDtmf } from '../src/conversation.js';
import { resetStore, store } from '../src/store.js';

async function call(turns, lang = 'en') {
  const session = createSession({ sessionId: `t-${Math.random()}`, from: '+15551234567', lang });
  session.state = 'menu';
  let last;
  for (const turn of turns) last = await handlePrompt(session, turn, {});
  return { session, last };
}

test('EN triage -> urgent -> booking + SMS queued', async () => {
  resetStore();
  const { session, last } = await call(['Hello, I have a fever', 'three days', '7', 'adult', 'Jakarta', '1', 'My name is Alex']);
  assert.equal(session.triage.level, 'urgent');
  assert.match(last.texts.join(' '), /booking code is CR-/);
  assert.equal(last.action, 'end');
  assert.equal(store.metrics.bookings, 1);
  assert.equal(store.smsOutbox.length, 1);
  assert.match(store.smsOutbox[0].body, /CareRelay: booked CR-/);
});

test('ID full flow in Bahasa Indonesia', async () => {
  resetStore();
  const { last } = await call(['Halo, saya demam dan batuk, tolong buatkan janji', 'dua hari', '5', 'dewasa', 'Jakarta', '1', 'Nama saya Sinta'], 'id');
  assert.match(last.texts.join(' '), /Kode booking Anda CR-/);
});

test('ES booking flow', async () => {
  resetStore();
  const { last } = await call(['Hola, quiero reservar una cita', 'Mexico City', '1', 'Me llamo Ana'], 'es');
  assert.match(last.texts.join(' '), /Su código es CR-/);
});

test('red flag escalates immediately from any state', async () => {
  resetStore();
  const { last } = await call(['I have chest pain']);
  assert.equal(last.action, 'escalate');
  assert.match(last.texts.join(' '), /emergency/i);
  assert.equal(store.metrics.emergencies, 1);
  const mid = await call(['Hello, I have a cough', 'I cannot breathe']);
  assert.equal(mid.last.action, 'escalate');
});

test('human request + DTMF 0 / 9 / language switch', async () => {
  resetStore();
  const human = await call(['I want to talk to a nurse']);
  assert.equal(human.last.action, 'escalate');
  const s = createSession({ sessionId: 'dtmf-1', from: '+1', lang: 'en' });
  s.state = 'menu';
  const switched = await handleDtmf(s, '2');
  assert.equal(s.lang, 'id');
  assert.match(switched.texts.join(' '), /Bahasa Indonesia/);
  const esc = await handleDtmf(s, '0');
  assert.equal(esc.action, 'escalate');
});

test('cancel by booking code via voice', async () => {
  resetStore();
  const booked = await call(['book an appointment', 'Jakarta', '1', 'Alex']);
  const code = booked.session.appointment.code;
  const cancelled = await call(['cancel my booking', code]);
  assert.match(cancelled.last.texts.join(' '), /cancelled/i);
  assert.equal(store.appointments.get(code).status, 'cancelled');
});

test('mild symptoms -> self-care, can decline booking', async () => {
  resetStore();
  const { session, last } = await call(['I have a cough', 'today', '2', 'adult', 'no']);
  assert.equal(session.triage.level, 'self-care');
  assert.equal(last.action, 'end');
  assert.equal(store.metrics.bookings, 0);
});

test('unknown utterance falls back helpfully (demo mode, no LLM key)', async () => {
  resetStore();
  const { last } = await call(['blorp zibble']);
  assert.match(last.texts.join(' '), /book an appointment/i);
});
