// CareRelay i18n — add a language by adding one entry here + one <Language> in twiml.js.
export const LANGUAGES = {
  en: { code: 'en-US', label: 'English', dtmf: '1' },
  id: { code: 'id-ID', label: 'Bahasa Indonesia', dtmf: '2' },
  es: { code: 'es-ES', label: 'Español', dtmf: '3' },
};

export const STRINGS = {
  en: {
    welcome: 'Hello, this is CareRelay, your clinic hotline. I can check your symptoms, book an appointment, or connect you to a nurse. How can I help you today? Press 2 for Indonesian, 3 for Spanish, or 0 for a human.',
    askSymptom: 'I am sorry you are not feeling well. What is your main symptom? For example: fever, cough, stomach pain, headache, or injury.',
    askDuration: 'How long have you had this? For example: since today, two days, or one week.',
    askSeverity: 'On a scale of 1 to 10, how bad is it right now? 10 is the worst.',
    askAge: 'Is this for an adult, a child, or a baby under one year old?',
    triageEmergency: 'This sounds like an emergency. Please call your local emergency number now, or go to the nearest emergency department. I am also alerting our nurse team right away. Do not drive yourself if you feel faint.',
    triageUrgent: 'Based on what you told me, you should be seen by a clinician within 24 hours. I can book the earliest urgent slot for you now.',
    triageRoutine: 'This does not sound like an emergency, but a clinic visit is a good idea. I can book a routine appointment for you.',
    triageSelfCare: 'This sounds mild. Rest, drink plenty of fluids, and monitor your symptoms. If it gets worse, call us back or visit a clinic. Would you still like me to book an appointment?',
    notDiagnosis: 'I am not a doctor and this is not a diagnosis — a clinician will confirm everything at your visit.',
    askCity: 'Which city are you in? We have clinics in Jakarta, Nairobi, Manila, and Mexico City. You can also just say: earliest anywhere.',
    askSlot: (list) => `Here are the earliest available slots. ${list} Which number would you like?`,
    askName: 'What is the patient name for this booking?',
    booked: (code, when, clinic, doctor) => `You are booked. Your booking code is ${code}. ${when} at ${clinic} with ${doctor}. I will send an SMS confirmation to this phone number. Please arrive 15 minutes early and bring an ID.`,
    smsBooked: (code, when, clinic) => `CareRelay: booked ${code}, ${when}, ${clinic}. Arrive 15 min early, bring ID. Reply CANCEL ${code} to cancel.`,
    escalate: 'I understand. I am connecting you to a human nurse now. Please stay on the line. If this is a life-threatening emergency, hang up and call your local emergency number.',
    goodbye: 'Thank you for calling CareRelay. Take care, and get well soon.',
    fallback: 'Sorry, I did not catch that. You can say: book an appointment, check my symptoms, change my booking, or talk to a nurse.',
    cancelled: (code) => `Booking ${code} has been cancelled. You will receive an SMS confirmation.`,
    noBooking: 'I could not find that booking code. Please check the code in your SMS and try again, or press 0 for a nurse.',
    languageSwitched: 'Language switched to English. How can I help you?',
    repeatSlots: 'No problem, let me repeat the options.',
  },
  id: {
    welcome: 'Halo, ini CareRelay, hotline klinik Anda. Saya bisa membantu memeriksa gejala, membuat janji temu, atau menghubungkan ke perawat. Ada yang bisa saya bantu hari ini? Tekan 1 untuk Inggris, 3 untuk Spanyol, atau 0 untuk petugas manusia.',
    askSymptom: 'Maaf Anda sedang tidak enak badan. Apa gejala utama Anda? Misalnya: demam, batuk, sakit perut, sakit kepala, atau cedera.',
    askDuration: 'Sudah berapa lama Anda merasakan ini? Misalnya: sejak hari ini, dua hari, atau satu minggu.',
    askSeverity: 'Dari skala 1 sampai 10, seberapa parah sekarang? 10 adalah yang paling parah.',
    askAge: 'Ini untuk orang dewasa, anak, atau bayi di bawah satu tahun?',
    triageEmergency: 'Ini terdengar seperti keadaan darurat. Segera hubungi nomor darurat setempat, atau pergi ke IGD terdekat. Saya juga langsung memberi tahu tim perawat kami. Jangan menyetir sendiri jika Anda merasa lemas.',
    triageUrgent: 'Berdasarkan cerita Anda, Anda sebaiknya diperiksa tenaga medis dalam 24 jam. Saya bisa memesankan slot urgent paling awal sekarang.',
    triageRoutine: 'Ini tidak terdengar seperti darurat, tetapi kunjungan ke klinik adalah langkah yang baik. Saya bisa membuatkan janji rutin untuk Anda.',
    triageSelfCare: 'Ini terdengar ringan. Istirahat, minum banyak cairan, dan pantau gejalanya. Jika memburuk, hubungi kami lagi atau kunjungi klinik. Apakah Anda tetap ingin saya buatkan janji?',
    notDiagnosis: 'Saya bukan dokter dan ini bukan diagnosis — tenaga medis akan memastikan semuanya saat kunjungan Anda.',
    askCity: 'Anda berada di kota mana? Klinik kami ada di Jakarta, Nairobi, Manila, dan Mexico City. Anda juga bisa bilang: paling awal di mana saja.',
    askSlot: (list) => `Ini slot paling awal yang tersedia. ${list} Nomor berapa yang Anda pilih?`,
    askName: 'Atas nama siapa janji ini dibuat?',
    booked: (code, when, clinic, doctor) => `Janji Anda berhasil dibuat. Kode booking Anda ${code}. ${when} di ${clinic} dengan ${doctor}. Saya akan mengirim SMS konfirmasi ke nomor ini. Mohon datang 15 menit lebih awal dan bawa kartu identitas.`,
    smsBooked: (code, when, clinic) => `CareRelay: booking ${code}, ${when}, ${clinic}. Datang 15 menit lebih awal, bawa ID. Balas CANCEL ${code} untuk membatalkan.`,
    escalate: 'Baik, saya mengerti. Saya hubungkan Anda ke perawat manusia sekarang. Mohon tetap di telepon. Jika ini darurat yang mengancam nyawa, tutup telepon dan hubungi nomor darurat setempat.',
    goodbye: 'Terima kasih sudah menghubungi CareRelay. Jaga kesehatan, semoga lekas sembuh.',
    fallback: 'Maaf, saya kurang jelas mendengarnya. Anda bisa bilang: buat janji, periksa gejala saya, ubah booking, atau bicara dengan perawat.',
    cancelled: (code) => `Booking ${code} sudah dibatalkan. Anda akan menerima SMS konfirmasi.`,
    noBooking: 'Saya tidak menemukan kode booking itu. Periksa kode di SMS Anda dan coba lagi, atau tekan 0 untuk perawat.',
    languageSwitched: 'Bahasa diganti ke Bahasa Indonesia. Ada yang bisa saya bantu?',
    repeatSlots: 'Tidak apa-apa, saya ulangi pilihannya.',
  },
  es: {
    welcome: 'Hola, soy CareRelay, su línea de clínica. Puedo revisar sus síntomas, reservar una cita o conectarle con una enfermera. ¿En qué puedo ayudarle hoy? Pulse 1 para inglés, 2 para indonesio, o 0 para una persona.',
    askSymptom: 'Siento que no se encuentre bien. ¿Cuál es su síntoma principal? Por ejemplo: fiebre, tos, dolor de estómago, dolor de cabeza o una lesión.',
    askDuration: '¿Desde cuándo lo tiene? Por ejemplo: desde hoy, dos días o una semana.',
    askSeverity: 'Del 1 al 10, ¿qué tan fuerte es ahora? 10 es lo peor.',
    askAge: '¿Es para un adulto, un niño o un bebé menor de un año?',
    triageEmergency: 'Esto parece una emergencia. Llame ahora a su número local de emergencias o vaya al servicio de urgencias más cercano. También estoy alertando a nuestro equipo de enfermería. No conduzca si se siente mareado.',
    triageUrgent: 'Según lo que me cuenta, debería verle un profesional de salud en 24 horas. Puedo reservarle el turno urgente más temprano ahora.',
    triageRoutine: 'No parece una emergencia, pero una visita a la clínica es buena idea. Puedo reservarle una cita de rutina.',
    triageSelfCare: 'Parece leve. Descanse, beba muchos líquidos y observe los síntomas. Si empeora, llámenos o visite una clínica. ¿Quiere que le reserve una cita de todos modos?',
    notDiagnosis: 'No soy médico y esto no es un diagnóstico — un profesional lo confirmará en su visita.',
    askCity: '¿En qué ciudad está? Tenemos clínicas en Yakarta, Nairobi, Manila y Ciudad de México. También puede decir: el más temprano en cualquier lugar.',
    askSlot: (list) => `Estos son los turnos más tempranos. ${list} ¿Qué número prefiere?`,
    askName: '¿A nombre de quién hago la reserva?',
    booked: (code, when, clinic, doctor) => `Su cita está reservada. Su código es ${code}. ${when} en ${clinic} con ${doctor}. Le enviaré un SMS de confirmación. Llegue 15 minutos antes y traiga una identificación.`,
    smsBooked: (code, when, clinic) => `CareRelay: cita ${code}, ${when}, ${clinic}. Llegue 15 min antes, traiga ID. Responda CANCEL ${code} para cancelar.`,
    escalate: 'Entiendo. Le conecto ahora con una enfermera. Quédese en la línea. Si es una emergencia grave, cuelgue y llame a emergencias.',
    goodbye: 'Gracias por llamar a CareRelay. Cuídese y que se mejore pronto.',
    fallback: 'Perdón, no le entendí. Puede decir: reservar una cita, revisar mis síntomas, cambiar mi reserva o hablar con una enfermera.',
    cancelled: (code) => `La reserva ${code} ha sido cancelada. Recibirá un SMS de confirmación.`,
    noBooking: 'No encontré ese código de reserva. Revise el código en su SMS e inténtelo de nuevo, o pulse 0 para una enfermera.',
    languageSwitched: 'Idioma cambiado a español. ¿En qué puedo ayudarle?',
    repeatSlots: 'Sin problema, le repito las opciones.',
  },
};

export function t(lang) { return STRINGS[lang] || STRINGS.en; }

const ID_WORDS = ['halo', 'saya', 'mau', 'tolong', 'demam', 'batuk', 'sakit', 'perut', 'kepala', 'janji', 'booking', 'perawat', 'bahasa indonesia', 'indonesia', 'pusing', 'mual', 'sesak', 'nyeri', 'dada', 'darah', 'anak', 'bayi', 'hari', 'minggu', 'terima kasih'];
const ES_WORDS = ['hola', 'quiero', 'gracias', 'fiebre', 'tos', 'dolor', 'estómago', 'cabeza', 'cita', 'enfermera', 'español', 'espanol', 'pecho', 'sangre', 'niño', 'bebé', 'semana', 'reservar'];
const EN_WORDS = ['hello', 'please', 'fever', 'cough', 'pain', 'headache', 'appointment', 'book', 'nurse', 'chest', 'blood', 'baby', 'child', 'week', 'thank'];

export function detectLanguage(text, current = 'en') {
  const s = ` ${(text || '').toLowerCase()} `;
  if (/bahasa indonesia|indonesian/.test(s)) return 'id';
  if (/español|espanol|spanish/.test(s)) return 'es';
  if (/\benglish\b/.test(s)) return 'en';
  const score = (words) => words.reduce((n, w) => n + (s.includes(w) ? 1 : 0), 0);
  const scores = { id: score(ID_WORDS), es: score(ES_WORDS), en: score(EN_WORDS) };
  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  return best[1] >= 2 && best[0] !== current ? best[0] : (best[1] >= 2 ? best[0] : current);
}
