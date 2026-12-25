import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession, handlePrompt, handleDtmf } from '../src/conversation.js';
import { resetStore } from '../src/store.js';
import { LANGUAGES, t, detectLanguage } from '../src/i18n.js';
import { CORE, languageByDtmfCode, languageDtmfCode } from '../src/languages.js';
import { detectService } from '../src/services.js';
import { incomingCallTwiml } from '../src/twiml.js';

test('23 languages registered with core emergency strings', () => {
  const keys = Object.keys(LANGUAGES);
  assert.equal(keys.length, 23);
  for (const key of keys) {
    const s = t(key);
    assert.ok(s.welcome.length > 20, key + ' welcome');
    assert.ok(s.askLocation.length > 5, key + ' askLocation');
    assert.ok(s.safetyGeneric.length > 10, key + ' safety');
    assert.match(s.smsIncident('FR-ABC123', 'Fire', 'Unit 1', ''), /FR-ABC123/);
    assert.ok(CORE[key], key + ' core');
  }
});

test('language detection: scripts + keywords', () => {
  assert.equal(detectLanguage('حريق مساعدة'), 'ar');
  assert.equal(detectLanguage('火灾救命'), 'zh');
  assert.equal(detectLanguage('आग मदद'), 'hi');
  assert.equal(detectLanguage('火事です'), 'ja');
  assert.equal(detectLanguage('화재입니다'), 'ko');
  assert.equal(detectLanguage('пожар помощь'), 'ru');
  assert.equal(detectLanguage('ไฟไหม้ช่วยด้วย'), 'th');
  assert.equal(detectLanguage('আগুন সাহায্য'), 'bn');
  assert.equal(detectLanguage('آگ مدد'), 'ur');
  assert.equal(detectLanguage('olá incêndio obrigado'), 'pt');
  assert.equal(detectLanguage('bonjour incendie merci'), 'fr');
  assert.equal(detectLanguage('hallo feuer danke'), 'de');
  assert.equal(detectLanguage('ciao incendio grazie'), 'it');
  assert.equal(detectLanguage('hallo brand dank'), 'nl');
  assert.equal(detectLanguage('merhaba yangın teşekkür'), 'tr');
  assert.equal(detectLanguage('xin chào cháy cảm ơn'), 'vi');
  assert.equal(detectLanguage('helo bomba ambulans polis'), 'ms');
  assert.equal(detectLanguage('kumusta sunog salamat'), 'tl');
  assert.equal(detectLanguage('habari moto asante'), 'sw');
  assert.equal(detectLanguage('cześć pożar dziękuję'), 'pl');
});

test('service keywords work across new languages', () => {
  assert.equal(detectService('حريق'), 'fire');
  assert.equal(detectService('救护车'), 'ambulance');
  assert.equal(detectService('पुलिस'), 'police');
  assert.equal(detectService('洪水'), 'disaster');
  assert.equal(detectService('fuite de gaz'), 'utility');
  assert.equal(detectService('pożar'), 'fire');
});

test('Arabic fire call end-to-end in Arabic', async () => {
  resetStore();
  const session = createSession({ sessionId: 'ar-1', from: '+971500000000', lang: 'en' });
  session.state = 'menu';
  let last = await handlePrompt(session, 'حريق في السوق', {});
  assert.equal(session.lang, 'ar');
  assert.equal(session.service, 'fire');
  for (const turn of ['شارع السلام 10، جاكرتا', 'غرفة واحدة', 'لا أحد محاصر', 'لا غاز']) {
    last = await handlePrompt(session, turn, {});
  }
  assert.match(session.incident.code, /^FR-/);
  assert.match(last.texts.join(' '), /رمز الحادث/);
});

test('DTMF # language menu two-digit codes', async () => {
  assert.equal(languageDtmfCode('en'), '01');
  assert.equal(languageByDtmfCode('04'), 'ar');
  assert.equal(languageByDtmfCode('23'), 'pl');
  const s = createSession({ sessionId: 'lm-1', from: '+1', lang: 'en' });
  s.state = 'menu';
  await handleDtmf(s, '#', {});
  await handleDtmf(s, '0', {});
  const r = await handleDtmf(s, '4', {});
  assert.equal(s.lang, 'ar');
  assert.match(r.texts.join(' '), /العربية|CareRelay/);
});

test('TwiML carries all 23 Language tags', () => {
  const xml = incomingCallTwiml({ baseUrl: 'https://example.com', lang: 'en', env: {} });
  assert.equal((xml.match(/<Language /g) || []).length, 23);
  assert.match(xml, /code="ar-XA"/);
  assert.match(xml, /code="zh-CN"/);
  assert.match(xml, /code="fil-PH"/);
});
