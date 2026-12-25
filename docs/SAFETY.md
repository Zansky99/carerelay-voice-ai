# Safety & scope

- CareRelay **routes** people to care; it does not diagnose, prescribe, or replace clinicians.
  The disclaimer is spoken after every triage outcome, in the caller's language.
- Red-flag list is intentionally conservative (over-escalate rather than under-escalate):
  chest pain, breathing difficulty, heavy bleeding, stroke signs, unconsciousness, seizure,
  suicidal ideation, severe allergic reaction, infant fever — matched in EN/ID/ES.
- Emergency guidance always points to the **local** emergency number / nearest ED; the app
  never claims to dispatch ambulances.
- Phone numbers are redacted in the dashboard; transcripts stay in memory only in this build.
  A production deployment must add consent, retention policy, encryption at rest, and
  region-appropriate health-data compliance (e.g. HIPAA/GDPR/local equivalents) before real use.
- Sample clinics/doctors/slots are fictional demo data.
