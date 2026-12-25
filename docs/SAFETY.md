# Safety & scope

- CareRelay **routes** help; it does not diagnose, prescribe, dispatch real responders, or
  replace local emergency services. Every emergency path tells callers to contact their
  local emergency number, and triage outcomes speak the not-a-diagnosis disclaimer.
- Red-flag lists are intentionally conservative (over-escalate rather than under-escalate),
  per service: medical (chest pain, breathing difficulty, heavy bleeding, stroke signs,
  unconsciousness, seizure, suicidal ideation, severe allergy, infant fever), fire
  (people trapped, explosion), police (weapons, shooting), disaster (trapped/buried),
  utility (strong gas smell, hissing, sparks) — matched across all 23 supported languages,
  with negation handling ("no one trapped" is not critical).
- Priority triage (critical/high/medium/low) is deterministic and unit-tested; the optional
  LLM can only classify intent into an allowlist and can never override safety paths.
- Phone numbers are redacted in the dashboard; transcripts stay in memory only in this
  build. A production deployment must add consent, retention policy, encryption at rest,
  and region-appropriate compliance (health/emergency-data rules) before real use.
- Sample clinics, response units, shelters, and slots are fictional demo data.
