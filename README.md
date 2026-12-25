# CareRelay — Any phone. Any language. Care in minutes.

**A multilingual clinic triage + appointment hotline built on Twilio ConversationRelay.**
Built for the Twilio Voice AI Hackathon (Devpost).

Billions of people have a phone but no smartphone, no data plan, and no clinic app in their
language. When they get sick, they either travel hours to a clinic that may be full, or they
wait. CareRelay turns any phone call into a front door to care:

1. **Call the number** — no app, no account, no smartphone.
2. **Speak your language** — English, Bahasa Indonesia, and Spanish today (auto-detected,
   switchable mid-call by voice or DTMF 1/2/3); adding a language is one i18n entry.
3. **Structured symptom intake** — symptom → duration → severity (1–10) → age group.
4. **Conservative triage** — emergency / urgent-24h / routine / self-care. Red flags
   (chest pain, breathing difficulty, heavy bleeding, stroke signs, suicidal ideation,
   infant fever, …) in **all three languages** trigger immediate emergency guidance +
   human escalation, from any point in the call.
5. **Real booking** — earliest slots across a sample global clinic network
   (Jakarta, Nairobi, Manila, Mexico City), preferring clinics that speak your language.
   You get a booking code spoken aloud **and** an SMS confirmation; reply `CANCEL <code>` to cancel.
6. **Human always one step away** — say "nurse" or press 0; press 9 for emergency.
   Handoff data (intake + triage) travels with the escalation.
7. **Operator dashboard** — live calls, appointments, escalations, SMS outbox, metrics.

> CareRelay is **not a diagnosis tool**. It routes people to care faster and says so on every call.

## Why this design wins

- **Safety is deterministic, not vibes.** Red-flag detection, triage levels, and booking writes
  are pure, unit-tested rules. An LLM (optional, pluggable) may only *classify intent* into a
  strict allowlist — it can never override an emergency path or invent a booking.
- **Zero-dependency Node.js.** The ConversationRelay WebSocket server is a hand-rolled
  RFC 6455 implementation. `npm start` just works — no install step, no supply-chain risk,
  deploys anywhere in seconds.
- **Demo-able with no money and no keys.** No Twilio account? `npm run demo` simulates four
  full calls. No LLM key? Deterministic demo mode runs the complete flow. No SMS credit?
  Messages queue visibly in the dashboard outbox.
- **Global from line one.** Multi-language voice + transcription via ConversationRelay
  `<Language>` tags, language-aware slot matching, clinics on four continents in the sample data.

## Quick start (local, 30 seconds)

```bash
node --version        # >= 20
npm test              # 18 tests: triage, booking, i18n, TwiML, WS codec, LLM guardrails, HTTP
npm run smoke         # boots server + drives a full ConversationRelay WS call to a booking
npm run demo          # simulates 4 calls in your terminal (EN, ID, red-flag, DTMF)
npm start             # http://localhost:8080/dashboard  ·  /health  ·  WS /ws
```

## Connect a real Twilio number

1. Deploy this app somewhere public with HTTPS/WSS (Render/Fly/Railway/VPS — `render.yaml`
   and `Dockerfile` included). Set `PUBLIC_BASE_URL=https://your-app.example.com`.
2. In the Twilio Console, buy/claim a voice-capable number (hackathon promo credit covers this).
3. Set the number's **Voice webhook** to `POST https://your-app.example.com/voice/incoming`
   (add `?lang=id` or `?lang=es` to start calls in Indonesian/Spanish).
4. Set the **Messaging webhook** to `POST https://your-app.example.com/sms/incoming` (for `CANCEL <code>`).
5. Call the number. 🎉

## Architecture

```
Caller (any phone)
   │  PSTN
   ▼
Twilio number ──POST /voice/incoming──► TwiML <Connect><ConversationRelay>
   │                                        │  STT (Deepgram) + TTS (Google)
   │                                        ▼  wss://…/ws  (JSON text frames)
   │                              ┌──────────────────────────────┐
   │                              │ CareRelay (this repo)        │
   │                              │  conversation.js state mach. │
   │                              │  tools.js  triage + booking  │
   │                              │  i18n.js   EN / ID / ES      │
   │                              │  llm.js    optional intent   │
   │                              │  store.js  sessions/appts    │
   │                              └──────┬───────────┬───────────┘
   │                        SMS follow-up│           │ escalation (handoffData)
   ▼                                     ▼           ▼
SMS confirmation              Twilio REST / outbox   Nurse <Dial> / callback queue
Operator dashboard: GET /dashboard · JSON: /api/dashboard · Health: /health
```

ConversationRelay protocol handled: `setup`, `prompt`, `dtmf`, `interrupt`, `error` in;
`text` (streamed, interruptible), `language` (mid-call switch), `end` + `handoffData` out.

## Configuration (env)

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | no (8080) | HTTP/WS port |
| `PUBLIC_BASE_URL` | for Twilio | Public HTTPS base; WS URL derived as `wss://…/ws` |
| `HUMAN_ESCALATION_NUMBER` | no | E.164 number `<Dial>`ed on escalation; empty = logged callback queue |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` | no | Real SMS via Twilio REST; empty = dashboard outbox queue |
| `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | no | Any OpenAI-compatible API for intent assist; empty = deterministic demo |
| `CR_TTS_PROVIDER`, `CR_VOICE_EN/ID/ES`, `CR_TRANSCRIPTION_PROVIDER`, `CR_SPEECH_MODEL` | no | ConversationRelay voice/STT tuning |

See `.env.example`. **Never commit real credentials.**

## Project layout

```
src/server.js        HTTP routes + ConversationRelay WebSocket wiring
src/conversation.js  Call state machine (intake → triage → booking → SMS/escalation)
src/tools.js         Red flags, triage rules, slot search, booking, SMS (deterministic)
src/i18n.js          EN/ID/ES strings + language detection
src/data.js          Sample global clinic network + slot generation
src/twiml.js         ConversationRelay TwiML (+ human <Dial> fallback)
src/websocket.js     Zero-dependency RFC 6455 server
src/llm.js           Pluggable LLM intent classifier (allowlisted, optional)
src/dashboard.js     Operator dashboard (HTML + JSON)
src/store.js         In-memory store (swap for Postgres/Redis in production)
scripts/simulate-call.js   npm run demo
scripts/smoke.js           npm run smoke (end-to-end)
test/                      18 node:test tests
docs/ARCHITECTURE.md · docs/SAFETY.md
```

## Roadmap

- More languages (Swahili, Tagalog, Hindi, Arabic…) — each is one i18n entry + one `<Language>` tag
- Real EHR/booking API + Postgres store, reminder calls the day before
- WhatsApp follow-up alongside SMS; USSD fallback for feature phones
- Clinic-side capacity signals so "earliest slot" reflects real queues

## License

MIT — see [LICENSE](LICENSE).
