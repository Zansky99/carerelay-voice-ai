# Architecture notes

## Call flow states
`greeting/menu → intake-symptom → intake-duration → intake-severity → intake-age →
(afterTriage) → confirm-booking → asking-city → choosing-slot → asking-name → done`
Side exits from **any** state: red flag → `escalated`, "nurse"/DTMF 0 → `escalated`,
DTMF 9 → emergency escalation, cancel intent → `cancelling`.

## Safety layering (defense in depth)
1. **Red-flag scan runs before the state machine on every utterance**, in EN/ID/ES.
2. **Triage is a pure function** (`triageAssess`) — same input, same level, unit-tested.
3. **LLM is optional and caged**: intent classification into a 7-word allowlist, 4s timeout,
   any failure/garbage → deterministic rules. It never writes bookings or triage.
4. **Every triage outcome speaks the not-a-diagnosis disclaimer.**
5. **Human escalation carries structured handoffData** (intake, triage, language, caller)
   so the nurse starts informed, via `<Dial>` or the callback queue + dashboard.

## Why zero dependencies?
ConversationRelay needs a WebSocket server speaking JSON text frames. RFC 6455 text framing
is ~80 lines. Removing Express/ws removes install time, version drift, and supply-chain risk —
the whole app deploys as `node src/server.js` on any host, and judges can read every line.

## Scaling path
- Store interface (`sessions/appointments/smsOutbox/escalations`) maps 1:1 to Postgres tables;
  sessions to Redis with callSid keys for multi-instance deploys.
- Slot generation is a stand-in for a clinic/EHR API behind `searchSlots()`.
- SMS sender already speaks Twilio REST; add retry/backoff + delivery webhooks for production.
