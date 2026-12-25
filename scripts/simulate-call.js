// Simulate full calls locally — no phone, no Twilio account, no API key needed.
// Usage: npm run demo
import { createSession, handlePrompt, handleDtmf } from '../src/conversation.js';
import { dashboardData } from '../src/dashboard.js';

async function runCall(title, turns, lang = 'en') {
  console.log(`\n=== ${title} ===`);
  const session = createSession({ sessionId: `demo-${Date.now()}-${Math.random()}`, from: '+6281200000000', lang });
  session.state = 'menu';
  for (const turn of turns) {
    if (turn.startsWith('dtmf:')) {
      const r = await handleDtmf(session, turn.slice(5));
      console.log(`[DTMF ${turn.slice(5)}]\n  CareRelay: ${r.texts.join(' ')}`);
      continue;
    }
    console.log(`Caller: ${turn}`);
    const r = await handlePrompt(session, turn, {});
    console.log(`  CareRelay: ${r.texts.join(' ')}${r.action ? `  [${r.action}]` : ''}`);
  }
  return session;
}

await runCall('1) English triage -> urgent -> booking', [
  'Hello, I have a fever and cough',
  'three days',
  '7',
  'adult',
  'Jakarta',
  '1',
  'My name is Alex Pratama',
]);

await runCall('2) Bahasa Indonesia: gejala -> booking', [
  'Halo, saya demam dan batuk, tolong buatkan janji',
  'dua hari',
  '5',
  'dewasa',
  'Jakarta',
  '1',
  'Nama saya Sinta Dewi',
], 'id');

await runCall('3) Red flag (chest pain) -> emergency escalation', [
  'I have chest pain and I cannot breathe',
]);

await runCall('4) DTMF: press 2 for Indonesian, then 0 for human', ['dtmf:2', 'dtmf:0']);

await runCall('5) Pemadam kebakaran (ID): laporan -> insiden + SMS', [
  'Tolong, kebakaran di pasar', 'Jalan Merdeka 10, Jakarta', 'satu ruangan',
  'tidak ada yang terjebak', 'tidak ada tabung gas',
], 'id');

await runCall('6) Ambulance (EN)', [
  'I need an ambulance', 'Main Street 5, Jakarta', 'car accident, leg injury',
  'yes conscious and breathing', 'adult',
]);

await runCall('7) Policía (ES)', [
  'Necesito la policía', 'Calle Sol 3, Mexico City', 'robo en una tienda',
  'ya no está, sin arma', 'no sé',
], 'es');

await runCall('8) Banjir (ID): evakuasi + posko', [
  'Banjir besar tolong', 'Kampung Melayu, Jakarta', 'banjir',
  '5 orang butuh evakuasi', 'air setinggi lutut',
], 'id');

await runCall('9) Gas leak (EN) + Arabic fire (auto-detect)', [
  'There is a gas leak', 'Oak Avenue 9, Nairobi', 'gas leak in kitchen',
  'no sparks, smell is mild', 'valve turned off, nobody inside',
]);
await runCall('10) حريق (Arabic auto-detect)', [
  'حريق في السوق', 'شارع السلام 10، جاكرتا', 'غرفة واحدة', 'لا أحد محاصر', 'لا غاز',
]);

const d = dashboardData({});
console.log('\n=== Dashboard summary ===');
console.log(JSON.stringify({ metrics: d.metrics, appointments: d.appointments.map((a) => a.code), incidents: d.incidents.map((i) => i.code + ' ' + i.service + ' ' + i.priority), smsOutbox: d.smsOutbox.length, escalations: d.escalations.map((e) => e.reason) }, null, 2));
