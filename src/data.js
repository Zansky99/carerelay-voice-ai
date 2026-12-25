// Sample clinic network — global by design. Replace with a real EHR/booking API in production.
export const CLINICS = [
  { id: 'jkt-01', name: 'CareRelay Clinic Jakarta', city: 'Jakarta', country: 'Indonesia', languages: ['id', 'en'], timezone: 'Asia/Jakarta' },
  { id: 'nbo-01', name: 'CareRelay Clinic Nairobi', city: 'Nairobi', country: 'Kenya', languages: ['en'], timezone: 'Africa/Nairobi' },
  { id: 'mnl-01', name: 'CareRelay Clinic Manila', city: 'Manila', country: 'Philippines', languages: ['en'], timezone: 'Asia/Manila' },
  { id: 'mex-01', name: 'CareRelay Clinic Mexico City', city: 'Mexico City', country: 'Mexico', languages: ['es', 'en'], timezone: 'America/Mexico_City' },
];

export const DOCTORS = [
  { id: 'd1', name: 'Dr. Sari Wijaya', clinicId: 'jkt-01', specialty: 'general', languages: ['id', 'en'] },
  { id: 'd2', name: 'Dr. Budi Hartono', clinicId: 'jkt-01', specialty: 'pediatrics', languages: ['id', 'en'] },
  { id: 'd3', name: 'Dr. Amina Odhiambo', clinicId: 'nbo-01', specialty: 'general', languages: ['en'] },
  { id: 'd4', name: 'Dr. Jose Reyes', clinicId: 'mnl-01', specialty: 'general', languages: ['en'] },
  { id: 'd5', name: 'Dra. Lucía Fernández', clinicId: 'mex-01', specialty: 'general', languages: ['es', 'en'] },
  { id: 'd6', name: 'Dr. Maya Chen', clinicId: 'jkt-01', specialty: 'internal', languages: ['en', 'id'] },
];

const SLOT_TIMES = ['09:00', '10:30', '13:00', '15:30', '17:00'];

/** Deterministic slots for the next 3 days (relative to `now`), skipping booked ids. */
export function generateSlots(now = new Date(), bookedSlotIds = new Set()) {
  const slots = [];
  for (let day = 0; day < 3; day++) {
    for (const doc of DOCTORS) {
      for (let i = 0; i < SLOT_TIMES.length; i++) {
        if ((day + i + doc.id.charCodeAt(1)) % 3 === 0) continue; // sparse, realistic availability
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day);
        const id = `${doc.id}-${date.toISOString().slice(0, 10)}-${SLOT_TIMES[i].replace(':', '')}`;
        if (bookedSlotIds.has(id)) continue;
        slots.push({ id, doctorId: doc.id, clinicId: doc.clinicId, date: date.toISOString().slice(0, 10), time: SLOT_TIMES[i], dayOffset: day });
      }
    }
  }
  return slots.sort((a, b) => a.dayOffset - b.dayOffset || a.time.localeCompare(b.time));
}

export function clinicById(id) { return CLINICS.find((c) => c.id === id); }
export function doctorById(id) { return DOCTORS.find((d) => d.id === id); }

export function describeSlot(slot, lang = 'en') {
  const clinic = clinicById(slot.clinicId);
  const doctor = doctorById(slot.doctorId);
  const dayWord = { en: ['today', 'tomorrow', 'in 2 days'], id: ['hari ini', 'besok', '2 hari lagi'], es: ['hoy', 'mañana', 'en 2 días'] }[lang] || ['today', 'tomorrow', 'in 2 days'];
  const when = `${dayWord[slot.dayOffset] || slot.date} ${slot.date} ${slot.time}`;
  return { when, clinic: clinic.name, city: clinic.city, doctor: doctor.name, text: `${when}, ${clinic.name}, ${doctor.name}` };
}
