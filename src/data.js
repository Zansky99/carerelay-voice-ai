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

// Sample emergency response network — fictional demo units on four continents.
export const RESPONSE_UNITS = [
  { id: 'fire-jkt', service: 'fire', name: 'Jakarta Fire & Rescue Station 1', city: 'Jakarta', country: 'Indonesia', languages: ['id', 'en'] },
  { id: 'fire-nbo', service: 'fire', name: 'Nairobi Fire Brigade Central', city: 'Nairobi', country: 'Kenya', languages: ['en', 'sw'] },
  { id: 'fire-mnl', service: 'fire', name: 'Manila Fire District Station 3', city: 'Manila', country: 'Philippines', languages: ['tl', 'en'] },
  { id: 'fire-mex', service: 'fire', name: 'Bomberos Ciudad de México Estación Central', city: 'Mexico City', country: 'Mexico', languages: ['es', 'en'] },
  { id: 'amb-jkt', service: 'ambulance', name: 'Jakarta Ambulance Unit A1', city: 'Jakarta', country: 'Indonesia', languages: ['id', 'en'] },
  { id: 'amb-nbo', service: 'ambulance', name: 'Nairobi Ambulance Unit A1', city: 'Nairobi', country: 'Kenya', languages: ['en', 'sw'] },
  { id: 'amb-mnl', service: 'ambulance', name: 'Manila Ambulance Unit A1', city: 'Manila', country: 'Philippines', languages: ['tl', 'en'] },
  { id: 'amb-mex', service: 'ambulance', name: 'Ambulancia Ciudad de México Unidad A1', city: 'Mexico City', country: 'Mexico', languages: ['es', 'en'] },
  { id: 'pol-jkt', service: 'police', name: 'Jakarta Police Response Unit P1', city: 'Jakarta', country: 'Indonesia', languages: ['id', 'en'] },
  { id: 'pol-nbo', service: 'police', name: 'Nairobi Police Response Unit P1', city: 'Nairobi', country: 'Kenya', languages: ['en', 'sw'] },
  { id: 'pol-mnl', service: 'police', name: 'Manila Police Response Unit P1', city: 'Manila', country: 'Philippines', languages: ['tl', 'en'] },
  { id: 'pol-mex', service: 'police', name: 'Policía Ciudad de México Unidad P1', city: 'Mexico City', country: 'Mexico', languages: ['es', 'en'] },
  { id: 'dis-jkt', service: 'disaster', name: 'Jakarta Disaster Relief Team D1', city: 'Jakarta', country: 'Indonesia', languages: ['id', 'en'] },
  { id: 'dis-nbo', service: 'disaster', name: 'Nairobi Disaster Relief Team D1', city: 'Nairobi', country: 'Kenya', languages: ['en', 'sw'] },
  { id: 'dis-mnl', service: 'disaster', name: 'Manila Disaster Relief Team D1', city: 'Manila', country: 'Philippines', languages: ['tl', 'en'] },
  { id: 'dis-mex', service: 'disaster', name: 'Protección Civil Ciudad de México Equipo D1', city: 'Mexico City', country: 'Mexico', languages: ['es', 'en'] },
  { id: 'uti-jkt', service: 'utility', name: 'Jakarta Utility Emergency Crew U1', city: 'Jakarta', country: 'Indonesia', languages: ['id', 'en'] },
  { id: 'uti-nbo', service: 'utility', name: 'Nairobi Utility Emergency Crew U1', city: 'Nairobi', country: 'Kenya', languages: ['en', 'sw'] },
  { id: 'uti-mnl', service: 'utility', name: 'Manila Utility Emergency Crew U1', city: 'Manila', country: 'Philippines', languages: ['tl', 'en'] },
  { id: 'uti-mex', service: 'utility', name: 'Servicios de Emergencia Ciudad de México Cuadrilla U1', city: 'Mexico City', country: 'Mexico', languages: ['es', 'en'] },
];
export const SHELTERS = [
  { id: 'sh-jkt', name: 'Jakarta Community Shelter Hall', city: 'Jakarta', country: 'Indonesia', capacity: 500 },
  { id: 'sh-nbo', name: 'Nairobi Community Shelter Hall', city: 'Nairobi', country: 'Kenya', capacity: 400 },
  { id: 'sh-mnl', name: 'Manila Evacuation Center', city: 'Manila', country: 'Philippines', capacity: 600 },
  { id: 'sh-mex', name: 'Refugio Comunitario Ciudad de México', city: 'Mexico City', country: 'Mexico', capacity: 450 },
];
export const CITIES = [
  { city: 'Jakarta', country: 'Indonesia', lat: -6.2, lon: 106.85 },
  { city: 'Nairobi', country: 'Kenya', lat: -1.29, lon: 36.82 },
  { city: 'Manila', country: 'Philippines', lat: 14.6, lon: 120.98 },
  { city: 'Mexico City', country: 'Mexico', lat: 19.43, lon: -99.13 },
];
