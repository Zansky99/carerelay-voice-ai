# SUBMIT — checklist Asel (Twilio Voice AI Hackathon, Devpost)

**Hadiah $30.000 · Deadline 25 Jan 2027 17:00 PT = 26 Jan 2027 08:00 WIB · Gratis ·
Indonesia eligible** (pengecualian: Brazil, Quebec, Rusia, Crimea, Cuba, Iran, Korea Utara,
negara sanksi AS). Wajib pakai salah satu: Conversation Relay / Agent Connect / Media Streams /
Elastic SIP → **kita pakai ConversationRelay** ✅ sudah di kode.

> Semua langkah di bawah butuh akun/tangan Asel sendiri. Muse tidak daftar akun, tidak submit,
> tidak pegang kredensial. Target: semua persiapan beres jauh sebelum deadline, submit tinggal klik.

## Status 25 Des 2026 22:57 WIB (Asel: layanan diperbanyak, bahasa diperluas, web sebagus mungkin)

- ✅ **Multi-layanan darurat:** klinik/booking + pemadam kebakaran (DTMF 4) + ambulans (5)
  + polisi (6) + bencana alam/evakuasi+posko (7) + utilitas darurat gas/listrik/pipa (8).
  Intake per layanan, triase prioritas critical/high/medium/low, kode insiden FR-/AM-/PO-/DS-/UT-,
  unit contoh Jakarta/Nairobi/Manila/Mexico City, SMS konfirmasi + instruksi keselamatan.
- ✅ **23 bahasa:** EN, ID, ES, Arab, Mandarin, Hindi, Portugis, Prancis, Jerman, Jepang,
  Korea, Rusia, Italia, Belanda, Turki, Vietnam, Thai, Melayu, Tagalog, Bengali, Urdu,
  Swahili, Polandia. Auto-detect aksara+kata kunci, ganti bahasa via suara / DTMF 1-2-3 /
  `#`+kode dua digit, red-flag + kata kunci layanan per bahasa, dashboard tampil bahasa penelepon.
- ✅ **Web operator kelas award:** peta dunia layanan, kartu 6 layanan interaktif, simulasi
  panggilan live di web (pilih layanan+bahasa, transkrip berjalan), statistik animasi,
  filter insiden layanan/prioritas/status, responsif HP. Ditulis memakai JarvisAI GPT Sol.
- ✅ **Demo live:** https://carerelay-voice-ai-production.up.railway.app (Railway, gratis tanpa kartu).

## Status 25 Des 2026 22:34 WIB (perintah Asel: "gas kalau gratis")

- ✅ **Gratis terverifikasi** (rules resmi twilio.devpost.com/rules + docs Twilio):
  entry "NO PURCHASE OR PAYMENT NECESSARY", akun Devpost gratis, Twilio trial
  **tanpa kartu kredit** (30 hari, 75 menit voice), promo $25 gratis request
  sebelum 22 Jan 2027 12:00 PT (fulfillment libur 23 Des–4 Jan).
- ⚠️ **Catatan jujur:** ConversationRelay TIDAK tersedia di trial; promo dipakai
  saat upgrade akun. Rules tidak menyebut upgrade butuh metode pembayaran atau
  tidak — kalau saat redeem diminta kartu, STOP, jangan isi (syarat Asel: gratis).
- ✅ **Repo publik live:** https://github.com/Zansky99/carerelay-voice-ai (MIT,
  18/18 test lolos 25 Des). Langkah 4 selesai.
- ⏳ Belum: register Devpost + join, akun Twilio trial (verifikasi HP Asel),
  request promo, deploy (lihat di bawah), nomor Twilio, video, submit.
- ❌ **Render GAGAL gratis:** akun baru diminta kartu kredit meski plan $0
  (25 Des). Jangan isi kartu.
- ✅ **Hosting gratis tanpa kartu terverifikasi (25 Des, halaman resmi):**
  **Vercel Hobby** $0 tanpa kartu, WebSocket GA di Functions (socket maks
  300 detik di Hobby — cukup buat 1 panggilan), adapter siap
  (`api/index.js` + `vercel.json`, tes lokal 18/18 + /health ok).
  Cadangan: **Railway Free** $5/bln usage tanpa kartu, Docker native
  (`railway.toml` siap), tapi tidur saat idle.
  Ditolak: Northflank (payment method wajib), Koyeb (FAQ resmi: kartu +
  hold $29), HF Spaces Docker (sekarang butuh PRO berbayar), Deno Deploy
  (free dibatasi sampai link kartu), Fly.io (trial 7 hari).
- ⏳ Deploy tinggal: connect Vercel (satu tap Asel di link connector Muse)
  lalu deploy repo ini, ATAU daftar Railway pakai GitHub. Verifikasi
  `https://<app>/health` → `{"status":"ok",...}` sesudahnya.

## Checklist (urut, kerjakan dari atas)

- [ ] **1. Register Devpost + join hackathon** — buat akun Devpost, klik Join di halaman
      Twilio Voice AI Hackathon. (5 menit)
- [ ] **2. Buat akun Twilio trial** — daftar di twilio.com, verifikasi nomor HP sendiri.
      Catat Account SID + Auth Token **di tempat aman, jangan paste ke chat**.
- [ ] **3. Request promo code $25 — SEBELUM 22 Jan 2027** ⚠️ (fulfillment libur 23 Des–4 Jan,
      jadi request boleh sekarang tapi kredit mungkin baru masuk setelah 4 Jan; jangan tunggu
      mepet 22 Jan). Ikuti link/form promo di halaman Devpost hackathon.
- [x] **4. Push repo publik open-source** — buat repo GitHub publik (mis. `carerelay-voice-ai`),
      push isi folder ini. LICENSE MIT sudah ada ✅. Pastikan `.env` TIDAK ikut (sudah di .gitignore).
- [ ] **5. Deploy server** — **Vercel Hobby gratis tanpa kartu** (adapter
      `api/index.js` + `vercel.json` siap; Fluid compute harus ON buat
      WebSocket) atau Railway Free (`railway.toml` siap). Render jangan —
      minta kartu.
      Set env: `PUBLIC_BASE_URL=https://<app-kamu>` · opsional `TWILIO_ACCOUNT_SID`,
      `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` (SMS asli), `HUMAN_ESCALATION_NUMBER` (nomor HP
      kamu buat demo eskalasi manusia), `LLM_*` kalau mau LLM assist (tidak wajib).
      Cek: buka `https://<app-kamu>/health` → `{"status":"ok",...}` dan `/dashboard` tampil.
- [ ] **6. Claim/beli nomor Twilio dari kredit promo** — Console → Phone Numbers → Buy a number
      (voice + SMS capable; nomor AS biasanya paling murah/cepat). Lalu set:
      - Voice webhook: `POST https://<app-kamu>/voice/incoming`
      - Messaging webhook: `POST https://<app-kamu>/sms/incoming`
- [ ] **7. Tes telepon beneran** — telepon nomor itu dari HP: (a) bahasa Inggris booking sampai
      dapat kode CR-xxxxxx + SMS masuk, (b) tekan 2 → Bahasa Indonesia, (c) bilang
      "I have chest pain" → eskalasi darurat, (d) tekan 0 → nyambung ke nomor manusia.
      Dashboard `/dashboard` harus menunjukkan booking + eskalasi. **Nomor ini yang ditulis di
      submission buat ditelepon juri — pastikan tetap aktif & kredit cukup sampai penjurian selesai.**
- [ ] **8. Rekam video demo YouTube ≤3 menit** — ikuti `DEMO-SCRIPT.md` detik-per-detik.
      Upload ke YouTube (public/unlisted sesuai aturan Devpost), judul:
      `CareRelay — One Number for Every Emergency in 23 Languages (Twilio ConversationRelay)`.
- [ ] **9. Submit di Devpost SEBELUM 25 Jan 2027 17:00 PT (26 Jan 08:00 WIB)** — isi:
      nomor telepon/trigger buat juri, deskripsi (draft siap copy di bawah), link repo publik,
      link video YouTube. Submit **minimal 1 hari sebelum deadline**, jangan mepet.
- [ ] **10. Setelah submit** — jangan matikan server/nomor; pantau kredit Twilio; kalau juri
      telepon, dashboard menunjukkan aktivitasnya.

## Draft deskripsi Devpost (bahasa Inggris, siap copy-paste)

### Project name
CareRelay — One number. Every emergency. 23 languages.

### Tagline
One phone number for clinic, fire, ambulance, police, disaster and utility emergencies — in 23 languages, on Twilio ConversationRelay. No app, no smartphone, no data plan.

### Inspiration
Billions of people have a phone but no smartphone, no data plan, and no clinic app in their
language. When they get sick, they travel hours to a clinic that may already be full — or they
wait until it gets worse. Voice is the most universal interface on Earth, so we built the front
door to healthcare as a phone call.

### What it does
Call one number and CareRelay answers in your language — 23 of them, auto-detected and
switchable mid-call by voice or DTMF. Say what happened or press a key: clinic (symptom
intake, conservative triage, real booking + SMS code), fire & rescue (location, scale,
people trapped, hazards), ambulance (condition, conscious/breathing), police (incident,
active threat, suspect), disaster relief (flood/earthquake/landslide, evacuation, nearest
shelter), or utility emergency (gas leak, dangerous outage, burst pipe). Every report gets
deterministic priority triage (critical/high/medium/low), an incident code, a dispatched
sample response unit across Jakarta, Nairobi, Manila and Mexico City, spoken safety
instructions while help travels, and an SMS confirmation. Red flags in every language —
people trapped, weapons, chest pain, strong gas smell — escalate to a human immediately
with structured handoff data. Operators get an award-grade web console: live world map,
interactive service cards, in-browser call simulation in any service and language, incident
filters, caller language, bookings, escalations and the SMS outbox.
### How we built it
Twilio ConversationRelay (Deepgram transcription, Google TTS, 23 multi-language
`<Language>` tags, DTMF detection, interruptible streaming replies, mid-call language
switching, and handoffData escalation to a human `<Dial>`) connected over WebSocket to a
zero-dependency Node.js server — we even hand-rolled the RFC 6455 WebSocket layer, so the
app deploys anywhere with a single `node src/server.js`. Safety is deterministic and
unit-tested: service detection, red flags in 23 languages, priority triage, and
incident/booking writes are pure functions. An optional pluggable LLM (any
OpenAI-compatible API) may only classify intent into a strict allowlist — it can never
override an emergency path or invent an incident, and the full flow runs with no API key at
all. SMS follow-up uses the Twilio REST API when configured and queues visibly in the
dashboard otherwise. Automated tests plus an end-to-end smoke test drive full simulated
ConversationRelay calls to completed bookings and incidents, and the operator web itself
can simulate live calls through the same engine.
### Challenges we ran into
Making emergency routing safe in 23 languages at once — red flags must fire in Arabic,
Mandarin, Hindi, Swahili and 19 more, mid-sentence, from any dialogue state, without false
comfort, and negations like "no one trapped" must not read as critical. We solved it by
scanning every utterance against multilingual deterministic rules before the state machine
ever sees it, caging the LLM to intent classification only, and keeping a complete
localized emergency core (intake, safety, escalation, SMS) for every language. We also
wanted judges to run everything with zero accounts and zero keys, which pushed the
zero-dependency design.
### Accomplishments that we're proud of
A complete, safe, 23-language emergency relay a judge can call — book a clinic, report a
fire in Indonesian, a flood with shelter guidance, a gas leak, or a robbery in Spanish —
get an SMS, watch it land on a live world-map operator console, and escalate out to a
human. Plus a codebase anyone can run in 30 seconds (`npm test`, `npm run demo`,
`npm start`) with no installs and no secrets, already live on a free no-card host.
### What we learned
ConversationRelay's language switching and handoffData make genuinely global, human-backed voice
agents practical; and in healthcare, deterministic guardrails around the AI are a feature, not a
limitation.

### What's next for CareRelay
Real dispatch and EHR integrations per city, more languages (each is one registry entry),
WhatsApp follow-up, USSD fallback for feature phones, and live responder-capacity signals.
### Built with
Twilio ConversationRelay, Twilio Voice, Twilio SMS, Deepgram, Google TTS, Node.js

### Try it
Call: **<ISI NOMOR TWILIO DI SINI>** — book a clinic in English, press 2 for Bahasa Indonesia,
say "kebakaran" for fire, press 7 for disaster, say your language name for 23 languages,
say "I have chest pain" for the emergency path, or press 0 for a human.
Dashboard + live simulation: https://carerelay-voice-ai-production.up.railway.app
