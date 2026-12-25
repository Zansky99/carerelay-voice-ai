# CareRelay — One number. Every emergency. 23 languages.

**A multilingual emergency relay + clinic hotline built on Twilio ConversationRelay.**
Built for the Twilio Voice AI Hackathon (Devpost). Live demo:
https://carerelay-voice-ai-production.up.railway.app

When something goes wrong, people don't need six phone numbers and an app in a language
they don't speak. They need one number that answers in their language and routes help fast.
CareRelay is that number:

1. **Call the number** — no app, no account, no smartphone.
2. **Speak your language — 23 of them.** English, Indonesian, Spanish, Arabic, Mandarin,
   Hindi, Portuguese, French, German, Japanese, Korean, Russian, Italian, Dutch, Turkish,
   Vietnamese, Thai, Malay, Tagalog, Bengali, Urdu, Swahili, Polish. Auto-detected from
   script and keywords, switchable mid-call by voice, DTMF 1/2/3, or `#` + two-digit code.
3. **Say what happened, or press a key:**
   - 🏥 **Clinic** — symptom intake → conservative triage → real booking + SMS code
   - 🔥 **Fire & Rescue** (DTMF 4) — location, fire scale, people trapped, hazards
   - 🚑 **Ambulance** (DTMF 5) — location, condition, conscious/breathing, age group
   - 🚓 **Police** (DTMF 6) — location, incident, active threat/weapon, suspect
   - 🌊 **Disaster relief** (DTMF 7) — flood/earthquake/landslide, evacuation, nearest shelter
   - ⚡ **Utility emergency** (DTMF 8) — gas leak, dangerous outage/fallen cable, burst pipe
4. **Deterministic priority triage** — critical / high / medium / low. Red flags in every
   language (people trapped, weapons, chest pain, strong gas smell, …) escalate to a human
   immediately, from any point in the call, with structured handoff data.
5. **Incident code + unit dispatched + SMS** — every report gets a code (FR-/AM-/PO-/DS-/UT-),
   a sample response unit across Jakarta, Nairobi, Manila, and Mexico City, spoken safety
   instructions while help travels, and an SMS confirmation. Disaster reports include the
   nearest shelter.
6. **Human always one step away** — press 0 any time; press 9 for emergency escalation.
7. **Award-grade operator web** — live world map of response cities, interactive service
   cards, in-browser call simulation (pick service + language, watch the transcript),
   incident board with service/priority/status filters, caller language, appointments,
   escalations, SMS outbox, animated stats. Responsive on phones.

> CareRelay **routes** help; it does not diagnose, and it never replaces local emergency
> services. Every emergency path tells callers to contact their local emergency number.

## Why this design wins

- **Safety is deterministic, not vibes.** Service detection, red flags, priority triage, and
  incident/booking writes are pure, unit-tested rules in 23 languages. An LLM (optional,
  pluggable) may only *classify intent* into a strict allowlist — it can never override an
  emergency path or invent an incident.
- **Zero-dependency Node.js.** The ConversationRelay WebSocket server is a hand-rolled
  RFC 6455 implementation, and the whole operator web is one inline file — no CDN, no build
  step, no supply-chain risk, deploys anywhere in seconds.
- **Demo-able with no money and no keys.** No Twilio account? `npm run demo` simulates ten
  calls (clinic EN/ID, red flag, DTMF, fire, ambulance, police, flood, gas leak, Arabic).
  No LLM key? Deterministic demo mode runs the complete flow. No SMS credit? Messages queue
  visibly in the dashboard outbox.
- **Global from line one.** 23-language voice + transcription via ConversationRelay
  `<Language>` tags, language-aware clinic matching, response units on four continents.

## Quick start (local, 30 seconds)

```bash
node --version        # >= 20
npm test              # triage, booking, 6 services, 23 languages, TwiML, WS codec, HTTP
npm run smoke         # boots server + drives a full ConversationRelay WS call to a booking
npm run demo          # simulates 10 calls in your terminal
npm start             # http://localhost:8080/dashboard  ·  /health  ·  WS /ws
```

## Connect a real Twilio number

1. Deploy this app somewhere public with HTTPS/WSS (Railway/Vercel/Fly/VPS — `railway.toml`,
   `vercel.json`, `render.yaml`, and `Dockerfile` included). Set
   `PUBLIC_BASE_URL=https://your-app.example.com`.
2. In the Twilio Console, buy/claim a voice-capable number (hackathon promo credit covers this).
3. Set the number's **Voice webhook** to `POST https://your-app.example.com/voice/incoming`
   (add `?lang=id`, `?lang=ar`, … to start calls in any of the 23 languages).
4. Set the **Messaging webhook** to `POST https://your-app.example.com/sms/incoming`
   (for `CANCEL <code>`).
5. Call the number. 🎉

## Architecture

```
Caller (any phone)
   │  PSTN
   ▼
Twilio number ──POST /voice/incoming──► TwiML <Connect><ConversationRelay>
   │                                        │  STT (Deepgram) + TTS (Google), 23 <Language> tags
   │                                        ▼  wss://…/ws  (JSON text frames)
   │                              ┌──────────────────────────────┐
   │                              │ CareRelay (this repo)        │
   │                              │  conversation.js state mach. │
   │                              │  services.js 6-service relay │
   │                              │  tools.js triage + booking   │
   │                              │  languages.js 23 languages   │
   │                              │  llm.js optional intent      │
   │                              │  store.js sessions/incidents │
   │                              └──────┬───────────┬───────────┘
   │                        SMS follow-up│           │ escalation (handoffData)
   ▼                                     ▼           ▼
SMS confirmation              Twilio REST / outbox   Human <Dial> / callback queue
Operator web: GET /dashboard · JSON: /api/dashboard · /api/incidents · POST /api/simulate · /health
```

ConversationRelay protocol handled: `setup`, `prompt`, `dtmf`, `interrupt`, `error` in;
`text` (streamed, interruptible), `language` (mid-call switch), `end` + `handoffData` out.
DTMF map: 1/2/3 = English/Indonesian/Spanish, `#` + two digits = any of 23 languages,
4 fire, 5 ambulance, 6 police, 7 disaster, 8 utility, 9 emergency, 0 human.

## Configuration (env)

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | no (8080) | HTTP/WS port |
| `PUBLIC_BASE_URL` | for Twilio | Public HTTPS base; WS URL derived as `wss://…/ws` |
| `HUMAN_ESCALATION_NUMBER` | no | E.164 number `<Dial>`ed on escalation; empty = logged callback queue |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` | no | Real SMS via Twilio REST; empty = dashboard outbox queue |
| `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | no | Any OpenAI-compatible API for intent assist; empty = deterministic demo |
| `CR_TTS_PROVIDER`, `CR_VOICE_<LANG>`, `CR_TRANSCRIPTION_PROVIDER`, `CR_SPEECH_MODEL` | no | ConversationRelay voice/STT tuning per language |

See `.env.example`. **Never commit real credentials.**

## Project layout

```
src/server.js        HTTP routes + ConversationRelay WebSocket wiring + /api/simulate
src/conversation.js  Call state machine (clinic intake, incident intake, escalation)
src/services.js      6-service detection, red flags, priority, incidents (deterministic)
src/tools.js         Medical red flags, triage rules, slot search, booking, SMS
src/languages.js     23-language registry, core emergency strings, detection
src/i18n.js          Full clinic dialogue EN/ID/ES merged over language core
src/data.js          Sample clinics, response units, shelters, cities (4 continents)
src/twiml.js         ConversationRelay TwiML, 23 <Language> tags (+ human <Dial>)
src/websocket.js     Zero-dependency RFC 6455 server
src/llm.js           Pluggable LLM intent classifier (allowlisted, optional)
src/dashboard.js     Operator web: world map, service cards, live simulation, filters
src/store.js         In-memory store (swap for Postgres/Redis in production)
scripts/simulate-call.js   npm run demo (10 calls)
scripts/smoke.js           npm run smoke (end-to-end)
test/                      node:test suites (clinic, services, languages, server)
docs/ARCHITECTURE.md · docs/SAFETY.md
```

## Roadmap

- Real dispatch/EHR integrations per city + Postgres store, reminder calls
- More languages (each is one registry entry + core strings + one `<Language>` tag)
- WhatsApp follow-up alongside SMS; USSD fallback for feature phones
- Live capacity signals so "unit dispatched" reflects real responder availability

## License

MIT — see [LICENSE](LICENSE).
