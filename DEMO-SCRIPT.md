# DEMO-SCRIPT — video YouTube ≤3 menit (detik-per-detik)

Format: screen recording HP + layar laptop (dashboard), suara Asel narasi bahasa Inggris
sederhana (teks persis di bawah, boleh dibaca). Total target **2:45** — jangan lewat 3:00.
Rekam 1x jalan per segmen, gabung/edit seperlunya. Tampilkan nomor telepon di layar sejak awal.

| Waktu | Visual | Narasi / aksi |
|---|---|---|
| 0:00–0:12 | Wajah/kamera atau slide judul "CareRelay — Any phone. Any language. Care in minutes." + nomor telepon besar | "Hi, I'm Asel from Indonesia. This is CareRelay — a clinic hotline anyone can call. No app. No smartphone. No data plan." |
| 0:12–0:25 | Slide/foto: orang pegang HP jadul / antre klinik | "Billions of people have a phone, but no clinic app in their language. When they get sick, they travel hours — or they wait. CareRelay makes one phone call the front door to care." |
| 0:25–0:35 | HP: dial nomor Twilio, loudspeaker ON, layar dashboard di samping | "Let me call it live." *(telepon nomor, tunggu greeting Inggris)* |
| 0:35–1:15 | Panggilan jalan; subtitle kecil tiap giliran | Kamu: "Hello, I have a fever and cough." → jawab "three days" → "seven" → "adult". Agent: urgent 24 jam + disclaimer. Kamu: "Jakarta" → pilih "one" → "My name is Alex." Agent membacakan kode booking CR-xxxxxx. |
| 1:15–1:30 | HP: SMS konfirmasi masuk; dashboard: booking muncul | "I get an SMS confirmation with my booking code, and the clinic sees the appointment instantly on the operator dashboard." |
| 1:30–1:55 | Telepon lagi, tekan 2 | "Now in Bahasa Indonesia." *(greeting Indonesia; bilang "Halo, saya demam, tolong buatkan janji" — cukup sampai agent tanya durasi/kota, lalu tutup)* "English, Indonesian, and Spanish today — it auto-detects and switches mid-call. Adding a language is one file." |
| 1:55–2:20 | Telepon lagi: red flag | Kamu: "I have chest pain and I cannot breathe." Agent: panduan darurat + eskalasi. "Red-flag symptoms in any language trigger emergency guidance and human escalation immediately — deterministic rules, unit-tested, never left to an LLM." Tunjukkan eskalasi di dashboard. |
| 2:20–2:40 | Layar kode: README + `npm test` 18 pass + arsitektur | "Built on Twilio ConversationRelay with Deepgram and Google voices, a zero-dependency Node.js server, optional pluggable LLM caged to intent only, and SMS follow-up. Eighteen tests, full demo with no keys: npm run demo." |
| 2:40–2:50 | Slide penutup: nomor + repo + dashboard URL | "CareRelay. Any phone. Any language. Care in minutes. Call the number on screen and try it yourself. Thank you!" |

## Tips rekam (biar 1–2 take beres)
- Tes dulu 1 panggilan penuh sebelum rekam; pastikan kredit Twilio cukup + SMS masuk.
- Ruangan senyap, HP loudspeaker dekat mic; dashboard sudah terbuka & login-free.
- Kalau agent salah dengar, tetap tenang — ulangi jawaban pendek ("Jakarta", "one", "seven").
- Jangan tampilkan Account SID/Auth Token/API key apa pun di layar.
- Export 1080p, judul: `CareRelay — Multilingual Clinic Hotline on Twilio ConversationRelay`,
  deskripsi video: 2 baris + link repo + nomor telepon.
