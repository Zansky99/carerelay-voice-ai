import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRedFlag, extractSymptom, parseDurationDays, parseSeverity, parseAgeGroup, triageAssess, searchSlots, bookAppointment, cancelAppointment, sendSmsFollowUp } from '../src/tools.js';
import { resetStore, store } from '../src/store.js';
import { detectLanguage } from '../src/i18n.js';

test('red flags detected in EN/ID/ES', () => {
  assert.equal(findRedFlag('I have chest pain').id, 'chest-pain');
  assert.equal(findRedFlag('saya sesak napas').id, 'breathing');
  assert.equal(findRedFlag('tengo dolor de pecho').id, 'chest-pain');
  assert.equal(findRedFlag('my baby has a fever').id, 'infant-fever');
  assert.equal(findRedFlag('I have a mild cough'), null);
});

test('intake parsers EN/ID/ES', () => {
  assert.equal(extractSymptom('saya demam'), 'fever');
  assert.equal(parseDurationDays('three days'), 3);
  assert.equal(parseDurationDays('dua hari'), 2);
  assert.equal(parseDurationDays('satu minggu'), 7);
  assert.equal(parseDurationDays('today'), 0);
  assert.equal(parseSeverity('it is a 7'), 7);
  assert.equal(parseSeverity('sangat parah'), 9);
  assert.equal(parseAgeGroup('untuk anak saya'), 'child');
  assert.equal(parseAgeGroup('adult'), 'adult');
});

test('triage levels are conservative', () => {
  assert.equal(triageAssess({ symptom: 'fever', durationDays: 0, severity: 2, ageGroup: 'adult' }).level, 'self-care');
  assert.equal(triageAssess({ symptom: 'fever', durationDays: 3, severity: 7, ageGroup: 'adult' }).level, 'urgent');
  assert.equal(triageAssess({ symptom: 'fever', durationDays: 6, severity: 4, ageGroup: 'adult' }).level, 'urgent');
  assert.equal(triageAssess({ symptom: 'fever', durationDays: 1, severity: 4, ageGroup: 'infant' }).level, 'emergency');
  assert.equal(triageAssess({ symptom: 'cough', durationDays: 1, severity: 4, ageGroup: 'adult' }).level, 'routine');
});

test('language detection', () => {
  assert.equal(detectLanguage('halo saya demam tolong buatkan janji', 'en'), 'id');
  assert.equal(detectLanguage('hola quiero una cita gracias', 'en'), 'es');
  assert.equal(detectLanguage('hello please book an appointment', 'id'), 'en');
});

test('slots + booking + cancel + sms queue (no credentials)', async () => {
  resetStore();
  const slots = searchSlots({ city: 'Jakarta', lang: 'id', limit: 3 });
  assert.equal(slots.length, 3);
  assert.ok(slots.every((s) => s.clinicId === 'jkt-01'));
  const appt = bookAppointment({ slot: slots[0], patientName: 'Test', phone: '+62123', lang: 'id', triageLevel: 'urgent' });
  assert.match(appt.code, /^CR-[A-Z0-9]{6}$/);
  assert.equal(store.metrics.bookings, 1);
  const sms = await sendSmsFollowUp({ to: '+62123', body: 'hello', env: {} });
  assert.equal(sms.status, 'queued');
  assert.equal(cancelAppointment(appt.code).status, 'cancelled');
  assert.equal(cancelAppointment(appt.code), null);
  assert.equal(cancelAppointment('CR-NOPE99'), null);
});
