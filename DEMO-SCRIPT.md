# DEMO-SCRIPT — video YouTube ≤3 menit (detik-per-detik)

Format: screen recording HP + layar laptop (dashboard), suara Asel narasi bahasa Inggris
sederhana (teks persis di bawah, boleh dibaca). Total target **2:50** — jangan lewat 3:00.
Rekam 1x jalan per segmen, gabung/edit seperlunya. Tampilkan nomor telepon di layar sejak awal.

| Waktu | Visual | Narasi / aksi |
|---|---|---|
| 0:00–0:12 | Slide judul "CareRelay — One number. Every emergency. 23 languages." + nomor telepon besar | "Hi, I'm Asel from Indonesia. This is CareRelay — one phone number for every emergency, in twenty-three languages. No app. No smartphone." |
| 0:12–0:25 | Dashboard web: peta dunia + 6 kartu layanan | "Clinic, fire, ambulance, police, disaster, utility — one number routes them all, and operators watch everything live on this console." |
| 0:25–0:40 | HP: dial nomor Twilio, loudspeaker ON, dashboard di samping | "Let me call it live." *(telepon nomor, greeting Inggris)* Kamu: "Hello, I have a fever and cough." → "three days" → "seven" → "adult" → "Jakarta" → "one" → "My name is Alex." Kode booking CR-xxxxxx dibacakan. |
| 0:40–0:55 | SMS konfirmasi masuk; dashboard booking muncul | "SMS confirmation with my booking code, and the clinic sees it instantly." |
| 0:55–1:25 | Telepon lagi, tekan 2, laporan kebakaran Indonesia | "Now Bahasa Indonesia — and a different emergency." Kamu: "Tolong, kebakaran di pasar." → "Jalan Merdeka 10, Jakarta" → "satu ruangan" → "tidak ada yang terjebak" → "tidak ada tabung gas." Agent: kode FR-xxxxxx, unit pemadam dikirim, instruksi keselamatan. Tunjukkan insiden di dashboard + filter pemadam. |
| 1:25–1:45 | Simulasi web: pilih bencana + bahasa Arab, transkrip jalan | "Twenty-three languages — Arabic, Mandarin, Hindi, Swahili and more, auto-detected. Judges can even simulate calls right in the browser." *(klik kartu bencana, pilih Arab, kirim contoh frasa)* |
| 1:45–2:10 | Telepon lagi: red flag | Kamu: "Fire! People are trapped inside!" Agent: panduan darurat + eskalasi manusia. "Red flags in any language escalate immediately — deterministic rules, unit-tested, never left to an LLM." |
| 2:10–2:35 | Layar kode: README + `npm test` hijau + arsitektur | "Built on Twilio ConversationRelay with Deepgram and Google voices, a zero-dependency Node.js server, optional LLM caged to intent only, SMS follow-up, and a live operator web. Full demo with no keys: npm run demo." |
| 2:35–2:50 | Slide penutup: nomor + repo + dashboard URL | "CareRelay. One number. Every emergency. Twenty-three languages. Call the number on screen and try it yourself. Thank you!" |

## Tips rekam (biar 1–2 take beres)
- Tes dulu 1 panggilan penuh sebelum rekam; pastikan kredit Twilio cukup + SMS masuk.
- Ruangan senyap, HP loudspeaker dekat mic; dashboard sudah terbuka & login-free.
- Kalau agent salah dengar, tetap tenang — ulangi jawaban pendek ("Jakarta", "one", "seven").
- Jangan tampilkan Account SID/Auth Token/API key apa pun di layar.
- Export 1080p, judul: `CareRelay — One Number for Every Emergency in 23 Languages (Twilio ConversationRelay)`,
  deskripsi video: 2 baris + link repo + nomor telepon + dashboard.
