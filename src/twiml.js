// TwiML builders — Twilio ConversationRelay is the required hackathon tech.
import { t, LANGUAGES } from './i18n.js';

export function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function wsUrlFromBase(base) {
  const b = String(base || '').replace(/\/$/, '');
  return b.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:') + '/ws';
}

/** Inbound call: connect caller to ConversationRelay with 23 language options. */
export function incomingCallTwiml({ baseUrl, lang = 'en', env = process.env }) {
  const startLang = LANGUAGES[lang] ? lang : 'en';
  const voices = Object.fromEntries(Object.entries(LANGUAGES).map(([key, v]) => [
    key, env['CR_VOICE_' + key.toUpperCase()] || `${v.code}-Standard-A`,
  ]));
  voices.en = env.CR_VOICE_EN || 'en-US-Neural2-F';
  voices.es = env.CR_VOICE_ES || 'es-ES-Neural2-A';
  const tts = env.CR_TTS_PROVIDER || 'Google';
  const stt = env.CR_TRANSCRIPTION_PROVIDER || 'Deepgram';
  const model = env.CR_SPEECH_MODEL || 'nova-2-general';
  const languageTags = Object.entries(LANGUAGES).map(([key, v]) =>
    `      <Language code="${v.code}" ttsProvider="${esc(tts)}" voice="${esc(voices[key])}" transcriptionProvider="${esc(stt)}" speechModel="${esc(model)}" />`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect action="${esc(baseUrl)}/voice/connect-status">
    <ConversationRelay url="${esc(wsUrlFromBase(baseUrl))}" welcomeGreeting="${esc(t(startLang).welcome)}" language="${LANGUAGES[startLang].code}" ttsProvider="${esc(tts)}" voice="${esc(voices[startLang])}" transcriptionProvider="${esc(stt)}" speechModel="${esc(model)}" dtmfDetection="true" interruptible="true" debug="debugging">
${languageTags}
      <Parameter name="lang" value="${startLang}" />
      <Parameter name="service" value="carerelay" />
    </ConversationRelay>
  </Connect>
</Response>`;
}

/** After ConversationRelay ends with handoffData: dial a human, or polite fallback. */
export function connectStatusTwiml({ handoffData, env = process.env }) {
  let reason = '';
  try { reason = JSON.parse(handoffData || '{}').reason || ''; } catch { /* ignore */ }
  const human = env.HUMAN_ESCALATION_NUMBER;
  if (human) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>Connecting you to a nurse now. Please stay on the line.</Say>
  <Dial timeout="30">${esc(human)}</Dial>
  <Say>Sorry, our nurse team is busy. We have logged your call and will call you back. If this is an emergency, please call your local emergency number.</Say>
</Response>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>${reason.startsWith('red-flag')
    ? 'Our emergency team has been alerted. If this is an emergency, please hang up and call your local emergency number now.'
    : 'Our team has received your request and will call you back shortly. Thank you for calling CareRelay.'}</Say>
  <Hangup />
</Response>`;
}

export function smsReplyTwiml(message) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Response><Message>${esc(message)}</Message></Response>`;
}
