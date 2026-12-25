import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession, handlePrompt, handleDtmf } from '../src/conversation.js';
import { resetStore, store } from '../src/store.js';
import { detectService, assessPriority, SERVICES } from '../src/services.js';

async function call(turns, lang = 'en') {
  const session = createSession({ sessionId: `s-${Math.random()}`, from: '+15551234567', lang });
  session.state = 'menu';
  let last;
  for (const turn of turns) last = await handlePrompt(session, turn, {});
  return { session, last };
}

test('service detection EN/ID/ES + DTMF menu 4-8', async () => {
  assert.equal(detectService('there is a fire'), 'fire');
  assert.equal(detectService('kebakaran di pasar'), 'fire');
  assert.equal(detectService('necesito una ambulancia'), 'ambulance');
  assert.equal(detectService('banjir besar'), 'disaster');
  assert.equal(detectService('bau gas di dapur'), 'utility');
  assert.equal(detectService('perampokan di toko'), 'police');
  for (const [digit, svc] of [['4', 'fire'], ['5', 'ambulance'], ['6', 'police'], ['7', 'disaster'], ['8', 'utility']]) {
    resetStore();
    const s = createSession({ sessionId: 'd' + digit, from: '+1', lang: 'en' });
    s.state = 'menu';
    const r = await handleDtmf(s, digit, {});
    assert.equal(s.service, svc);
    assert.match(r.texts.join(' '), /location/i);
  }
});

test('fire flow ID: intake -> incident code, unit, SMS, safety', async () => {
  resetStore();
  const { session, last } = await call([
    'Tolong, kebakaran di pasar', 'Jalan Merdeka 10, Jakarta', 'satu ruangan',
    'tidak ada yang terjebak', 'tidak ada tabung gas',
  ], 'id');
  assert.equal(session.incident.service, 'fire');
  assert.match(session.incident.code, /^FR-[A-Z0-9]{6}$/);
  assert.match(session.incident.unit, /Jakarta Fire/);
  assert.match(last.texts.join(' '), /Kode insiden/);
  assert.match(last.texts.join(' '), /Keluarkan semua orang/);
  assert.equal(store.smsOutbox.length, 1);
  assert.match(store.smsOutbox[0].body, /FR-/);
  assert.equal(store.metrics.incidentsByService.fire, 1);
});

test('fire trapped -> critical escalation immediately', async () => {
  resetStore();
  const { session, last } = await call(['Fire! People are trapped inside the building']);
  assert.equal(last.action, 'escalate');
  assert.equal(session.incident.priority, 'critical');
  assert.equal(session.incident.status, 'escalated');
  assert.equal(store.metrics.emergencies, 1);
});

test('ambulance flow: intake -> AM code + first-aid instruction', async () => {
  resetStore();
  const { session, last } = await call([
    'I need an ambulance', 'Main Street 5, Jakarta', 'car accident, leg injury',
    'yes conscious and breathing', 'adult',
  ]);
  assert.match(session.incident.code, /^AM-/);
  assert.match(last.texts.join(' '), /Keep the patient still/);
});

test('police flow ES + active weapon escalates', async () => {
  resetStore();
  const { session } = await call([
    'Necesito la policía', 'Calle Sol 3, Mexico City', 'robo en una tienda',
    'ya no está, sin arma', 'no sé',
  ], 'es');
  assert.match(session.incident.code, /^PO-/);
  assert.match(session.incident.unit, /Policía/);
  const threat = await call(['Police! He has a gun and is shooting']);
  assert.equal(threat.last.action, 'escalate');
  assert.equal(threat.session.incident.priority, 'critical');
});

test('disaster flow: flood -> shelter + evacuation safety', async () => {
  resetStore();
  const { session, last } = await call([
    'Banjir besar tolong', 'Kampung Melayu, Jakarta', 'banjir',
    '5 orang butuh evakuasi, tidak ada terjebak', 'air setinggi lutut',
  ], 'id');
  assert.match(session.incident.code, /^DS-/);
  assert.match(session.incident.shelter, /Jakarta Community Shelter/);
  assert.match(last.texts.join(' '), /Posko terdekat/);
  assert.match(last.texts.join(' '), /tempat tinggi/);
});

test('utility gas leak: intake -> UT code + leave-area safety', async () => {
  resetStore();
  const { session, last } = await call([
    'There is a gas leak', 'Oak Avenue 9, Nairobi', 'gas leak in kitchen',
    'no sparks, smell is mild', 'valve turned off, nobody inside',
  ]);
  assert.match(session.incident.code, /^UT-/);
  assert.match(last.texts.join(' '), /Leave the area/);
});

test('priority triage is deterministic', () => {
  assert.equal(assessPriority('fire', { trapped: '2 people trapped' }), 'critical');
  assert.equal(assessPriority('fire', { scale: 'spreading to other buildings' }), 'high');
  assert.equal(assessPriority('utility', { danger: 'small smell, no one inside' }), 'low');
  assert.equal(assessPriority('police', { incident: 'suspicious person' }), 'medium');
  assert.equal(Object.keys(SERVICES).length, 6);
});
