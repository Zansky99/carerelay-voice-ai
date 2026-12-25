# Architecture notes

## Call flow states
Clinic: `greeting/menu → intake-symptom → intake-duration → intake-severity → intake-age →
(afterTriage) → confirm-booking → asking-city → choosing-slot → asking-name → done`
Incident (fire/ambulance/police/disaster/utility):
`greeting/menu → incident-intake (4 questions) → done | escalated (critical)`
Side exits from **any** state: red flag → critical incident + `escalated`, "human"/DTMF 0 →
`escalated`, DTMF 9 → emergency escalation, DTMF 4–8 → start that service,
DTMF 1/2/3 + `#` two-digit code → switch among 23 languages, cancel intent → `cancelling`.

## Safety layering (defense in depth)
1. **Red-flag scan runs before the state machine on every utterance**, in 23 languages,
   with negation handling.
2. **Priority/triage are pure functions** (`assessPriority`, `triageAssess`), unit-tested.
3. **LLM is optional and caged**: intent classification into a strict allowlist, 4s timeout,
   any failure/garbage → deterministic rules. It never writes incidents or bookings.
4. **Every triage outcome speaks the not-a-diagnosis disclaimer**; every incident speaks
   safety instructions and sends an SMS confirmation.
5. **Human escalation carries structured handoffData** (service, incident, intake, triage,
   language, caller) so the operator starts informed, via `<Dial>` or the callback queue.

## Operator web
`src/dashboard.js` is one zero-dependency inline file: world map (SVG), interactive
service cards, live call simulation via `POST /api/simulate` (same engine as phone calls),
incident filters (`/api/incidents?service=&priority=&status=`), animated stats,
auto-refresh from `/api/dashboard`, responsive + accessible, no CDN/external assets.

## Why zero dependencies?
ConversationRelay needs a WebSocket server speaking JSON text frames. RFC 6455 text framing
is ~80 lines. Removing Express/ws removes install time, version drift, and supply-chain
risk — the whole app deploys as `node src/server.js` on any host, and judges can read
every line.

## Scaling path
- Store interface (`sessions/appointments/incidents/smsOutbox/escalations`) maps 1:1 to
  Postgres tables; sessions to Redis with callSid keys for multi-instance deploys.
- Slot/unit generation is a stand-in for EHR/dispatch APIs behind `searchSlots()` /
  `assignUnit()`.
- SMS sender already speaks Twilio REST; add retry/backoff + delivery webhooks for production.
