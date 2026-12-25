// Multi-service emergency relay: deterministic service detection, intake,
// priority triage, incident creation. Safety rules never depend on an LLM.
import { store, audit, incidentCode } from './store.js';
import { t } from './i18n.js';
import { RESPONSE_UNITS, SHELTERS } from './data.js';

export const SERVICES = {
  clinic:    { id: 'clinic',    dtmf: null, prefix: 'CR', label: { en: 'Clinic', id: 'Klinik', es: 'Clínica' } },
  fire:      { id: 'fire',      dtmf: '4',  prefix: 'FR', label: { en: 'Fire & Rescue', id: 'Pemadam Kebakaran', es: 'Bomberos' } },
  ambulance: { id: 'ambulance', dtmf: '5',  prefix: 'AM', label: { en: 'Ambulance', id: 'Ambulans', es: 'Ambulancia' } },
  police:    { id: 'police',    dtmf: '6',  prefix: 'PO', label: { en: 'Police', id: 'Polisi', es: 'Policía' } },
  disaster:  { id: 'disaster',  dtmf: '7',  prefix: 'DS', label: { en: 'Disaster Relief', id: 'Bencana Alam', es: 'Desastres' } },
  utility:   { id: 'utility',   dtmf: '8',  prefix: 'UT', label: { en: 'Utility Emergency', id: 'Utilitas Darurat', es: 'Servicios Públicos' } },
};
export const SERVICE_IDS = Object.keys(SERVICES);
export const serviceByDtmf = (digit) => SERVICE_IDS.find((id) => SERVICES[id].dtmf === digit) || null;
export const serviceLabel = (id, lang = 'en') => SERVICES[id]?.label[lang] || SERVICES[id]?.label.en || id;

// Service keywords in all 23 supported languages (voice routing).
const KEYWORDS = {
  fire: ['fire', 'burning', 'smoke', 'kebakaran', 'api menyala', 'pemadam', 'incendio', 'fuego', 'humo', 'حريق', 'نار', 'دخان', '火灾', '着火', '消防', 'आग', 'धुआं', 'fogo', 'incêndio', 'feu', 'incendie', 'feuer', 'brand', '火事', '불', '화재', 'пожар', 'огонь', 'fuoco', 'incendio', 'brandweer', 'yangın', 'cháy', 'hỏa hoạn', 'ไฟไหม้', 'kebakaran', 'bomba', 'sunog', 'আগুন', 'آگ', 'moto', 'pożar', 'ogień'],
  ambulance: ['ambulance', 'ambulans', 'ambulancia', 'إسعاف', '救护车', 'एम्बुलेंस', 'ambulância', 'krankenwagen', '救急車', '구급차', 'скорая', 'ambulanza', 'ambulans', 'xe cứu thương', 'รถพยาบาล', 'ambulansya', 'অ্যাম্বুলেন্স', 'ایمبولینس', 'ambulensi', 'karetka'],
  police: ['police', 'polisi', 'policía', 'policia', 'شرطة', '警察', 'पुलिस', 'polícia', 'polizei', '警察', '경찰', 'полиция', 'polizia', 'politie', 'polis', 'cảnh sát', 'ตำรวจ', 'pulis', 'পুলিশ', 'پولیس', 'polisi', 'policja'],
  disaster: ['flood', 'earthquake', 'landslide', 'banjir', 'gempa', 'longsor', 'bencana', 'inundación', 'terremoto', 'فيضان', 'زلزال', '洪水', '地震', 'बाढ़', 'भूकंप', 'enchente', 'terremoto', 'inondation', 'tremblement de terre', 'überschwemmung', 'erdbeben', '洪水', '地震', '홍수', '지진', 'наводнение', 'землетрясение', 'alluvione', 'terremoto', 'overstroming', 'aardbeving', 'sel', 'deprem', 'lũ', 'động đất', 'น้ำท่วม', 'แผ่นดินไหว', 'banjir', 'gempa bumi', 'baha', 'lindol', 'বন্যা', 'ভূমিকম্প', 'سیلاب', 'زلزلہ', 'mafuriko', 'tetemeko', 'powódź', 'trzęsienie ziemi'],
  utility: ['gas leak', 'smell of gas', 'power line down', 'burst pipe', 'kebocoran gas', 'bau gas', 'listrik padam', 'pipa pecah', 'fuga de gas', 'olor a gas', 'تسرب غاز', '煤气泄漏', 'गैस रिसाव', 'vazamento de gás', 'fuite de gaz', 'gasleck', 'ガス漏れ', '가스 누출', 'утечка газа', 'fuga di gas', 'gaslek', 'gaz kaçağı', 'rò rỉ gas', 'แก๊สรั่ว', 'kebocoran gas', 'tagas ng gas', 'গ্যাস লিক', 'گیس لیک', 'uvujaji wa gesi', 'wyciek gazu'],
};
const SERVICE_PATTERNS = Object.fromEntries(Object.entries(KEYWORDS).map(([id, words]) => [
  id, new RegExp(words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i'),
]));
// Extra intent phrases (EN/ID/ES) that imply a service without the keyword itself.
const EXTRA = {
  fire: /house is burning|building on fire|rumah terbakar|gedung terbakar|casa en llamas|edificio en llamas/i,
  police: /robbery|robbed|break[- ]?in|assault|attacked|perampokan|dirampok|pencurian|diserang|perampok|robo|asalto|atrac/i,
  disaster: /trapped by water|water rising|air naik|terjebak banjir|agua subiendo/i,
  utility: /sparking wire|kabel berpercik|cable chispeando/i,
};
export function detectService(text) {
  const s = String(text || '');
  for (const id of ['fire', 'police', 'disaster', 'utility', 'ambulance']) {
    if (SERVICE_PATTERNS[id].test(s) || EXTRA[id]?.test(s)) return id;
  }
  return null;
}

// Critical red flags per service (any language hit => immediate escalation).
const CRITICAL = [
  { service: 'fire', id: 'fire-trapped', re: /trapped|people inside|explosion|terjebak|orang di dalam|ledakan|atrapad|explosión|محاصر|被困|爆炸|फंसे|preso|coincé|eingeschlossen|閉じ込め|갇혀|заперт|intrappolat|ingesloten|mahsur|mắc kẹt|ติดอยู่|terperangkap|nakulong|আটকা|پھنس|wamekwama|uwięzion/i },
  { service: 'police', id: 'active-threat', re: /gun|weapon|shooting|knife attack|active shooter|senjata|menembak|penembakan|pisau|arma|disparos|tiene un arma|سلاح|枪|हथियार|arma|arme|waffe|銃|총|оружие|arma|wapen|silah|súng|ปืน|senjata|baril|অস্ত্র|ہتھیار|silaha|broń/i },
  { service: 'disaster', id: 'disaster-trapped', re: /trapped|buried|roof|terjebak|tertimbun|atap|atrapad|sepultad|محاصر|被困|埋|फंसे|preso|soterrado|coincé|eingeschlossen|閉じ込め|갇혀|заперт|intrappolat|ingesloten|mahsur|mắc kẹt|ติดอยู่|terperangkap|nakulong|আটকা|پھنس|wamekwama|uwięzion/i },
  { service: 'utility', id: 'gas-danger', re: /strong gas smell|gas smell is strong|hissing|sparking|bau gas menyengat|mendesis|berpercik|olor fuerte|chispeando|رائحة غاز قوية|煤气味很重|तेज़ गैस|cheiro forte|forte odeur|starker gasgeruch|強いガス|강한 가스|сильный запах газа|forte odore|sterke gaslucht|güçlü gaz|mùi gas nồng|กลิ่นแก๊สแรง|bau gas kuat|malakas na amoy|তীব্র গ্যাস|تیز گیس|harufu kali|silny zapach gazu/i },
];
export function findServiceRedFlag(text) {
  const s = String(text || '');
  const svc = detectService(s);
  const hit = CRITICAL.find((c) => c.re.test(s) && (!svc || c.service === svc || c.service === 'fire'));
  return hit ? { service: svc || hit.service, id: hit.id } : null;
}

// Intake questions per service. Detailed EN/ID/ES; other languages fall back
// to localized generic prompts from i18n core strings.
export const INTAKE = {
  fire: [
    { field: 'location', kind: 'location' },
    { field: 'scale', q: { en: 'How big is the fire? A small fire, one room, a whole building, or spreading to other buildings?', id: 'Seberapa besar apinya? Api kecil, satu ruangan, satu gedung, atau menyebar ke gedung lain?', es: '¿Qué tan grande es el incendio? ¿Fuego pequeño, una habitación, todo el edificio o se extiende a otros?' } },
    { field: 'trapped', kind: 'people', q: { en: 'Is anyone trapped inside or injured? How many people?', id: 'Apakah ada orang terjebak di dalam atau terluka? Berapa orang?', es: '¿Hay alguien atrapado dentro o herido? ¿Cuántas personas?' } },
    { field: 'hazards', kind: 'hazard', q: { en: 'Are there gas cylinders, fuel, or chemicals near the fire?', id: 'Apakah ada tabung gas, bahan bakar, atau bahan kimia dekat api?', es: '¿Hay cilindros de gas, combustible o químicos cerca del fuego?' } },
  ],
  ambulance: [
    { field: 'location', kind: 'location' },
    { field: 'condition', kind: 'detail', q: { en: 'What happened to the patient? For example: chest pain, accident, fainted, or bleeding.', id: 'Apa yang terjadi pada pasien? Misalnya: nyeri dada, kecelakaan, pingsan, atau perdarahan.', es: '¿Qué le pasó al paciente? Por ejemplo: dolor de pecho, accidente, desmayo o sangrado.' } },
    { field: 'conscious', kind: 'people', q: { en: 'Is the patient conscious and breathing normally?', id: 'Apakah pasien sadar dan bernapas normal?', es: '¿El paciente está consciente y respira normalmente?' } },
    { field: 'ageGroup', q: { en: 'Is the patient an adult, a child, or a baby?', id: 'Pasiennya orang dewasa, anak, atau bayi?', es: '¿El paciente es adulto, niño o bebé?' } },
  ],
  police: [
    { field: 'location', kind: 'location' },
    { field: 'incident', kind: 'detail', q: { en: 'What happened? For example: robbery, break-in, assault, or a suspicious person.', id: 'Apa yang terjadi? Misalnya: perampokan, pencurian, penyerangan, atau orang mencurigakan.', es: '¿Qué pasó? Por ejemplo: robo, asalto, agresión o una persona sospechosa.' } },
    { field: 'threat', kind: 'hazard', q: { en: 'Is the threat still there now? Does anyone have a weapon?', id: 'Apakah ancamannya masih ada sekarang? Apakah ada yang membawa senjata?', es: '¿La amenaza sigue ahí ahora? ¿Alguien tiene un arma?' } },
    { field: 'suspect', q: { en: 'Can you describe the suspect and which way they went? Say unknown if you do not know.', id: 'Bisakah Anda menjelaskan ciri pelaku dan arah perginya? Bilang tidak tahu jika tidak tahu.', es: '¿Puede describir al sospechoso y hacia dónde fue? Diga no sé si no lo sabe.' } },
  ],
  disaster: [
    { field: 'location', kind: 'location' },
    { field: 'disasterType', kind: 'detail', q: { en: 'What disaster is it? Flood, earthquake, landslide, or something else?', id: 'Bencana apa ini? Banjir, gempa, longsor, atau yang lain?', es: '¿Qué desastre es? ¿Inundación, terremoto, deslizamiento u otro?' } },
    { field: 'trapped', kind: 'people', q: { en: 'Is anyone trapped or injured? How many people need evacuation?', id: 'Apakah ada yang terjebak atau terluka? Berapa orang yang butuh evakuasi?', es: '¿Hay alguien atrapado o herido? ¿Cuántas personas necesitan evacuación?' } },
    { field: 'conditions', kind: 'hazard', q: { en: 'How are conditions now? For flood: how high is the water? For earthquake: is the building damaged?', id: 'Bagaimana kondisinya sekarang? Untuk banjir: setinggi apa airnya? Untuk gempa: apakah bangunannya rusak?', es: '¿Cómo están las condiciones? Para inundación: ¿qué tan alta está el agua? Para terremoto: ¿el edificio está dañado?' } },
  ],
  utility: [
    { field: 'location', kind: 'location' },
    { field: 'utilityType', kind: 'detail', q: { en: 'What is the problem? Gas leak, dangerous power outage or fallen cable, or a burst water pipe?', id: 'Masalahnya apa? Kebocoran gas, listrik padam berbahaya atau kabel jatuh, atau pipa air pecah?', es: '¿Cuál es el problema? ¿Fuga de gas, corte eléctrico peligroso o cable caído, o tubería rota?' } },
    { field: 'danger', kind: 'hazard', q: { en: 'Are there danger signs: strong gas smell, hissing, sparks, or flooding from the pipe?', id: 'Apakah ada tanda bahaya: bau gas menyengat, suara mendesis, percikan api, atau banjir dari pipa?', es: '¿Hay señales de peligro: olor fuerte a gas, silbido, chispas o inundación de la tubería?' } },
    { field: 'shutoff', q: { en: 'Have you turned off the gas, electricity, or water valve? Are people still inside?', id: 'Apakah Anda sudah mematikan katup gas, listrik, atau air? Apakah masih ada orang di dalam?', es: '¿Ya cerró la válvula de gas, electricidad o agua? ¿Todavía hay personas dentro?' } },
  ],
};

const SAFETY = {
  fire: { en: 'Get everyone out now. Do not use lifts, do not go back inside for belongings, and stay low under smoke. Wait at a safe distance and guide the fire crew when they arrive.', id: 'Keluarkan semua orang sekarang. Jangan pakai lift, jangan masuk lagi mengambil barang, dan merunduk di bawah asap. Tunggu di jarak aman dan pandu petugas pemadam saat tiba.', es: 'Salgan todos ahora. No usen ascensores, no vuelvan por pertenencias y manténganse bajos bajo el humo. Esperen a distancia segura y guíen a los bomberos.' },
  ambulance: { en: 'Keep the patient still and warm. If they are not breathing normally, start chest compressions if you know how. Do not give food or drink. Send someone to guide the ambulance in.', id: 'Jaga pasien tetap diam dan hangat. Jika tidak bernapas normal, mulai kompresi dada jika Anda bisa. Jangan beri makan atau minum. Minta seseorang memandu ambulans masuk.', es: 'Mantenga al paciente quieto y abrigado. Si no respira normalmente, inicie compresiones si sabe cómo. No le dé comida ni bebida. Envíe a alguien a guiar la ambulancia.' },
  police: { en: 'Move to a safe place and lock doors if you can. Do not confront anyone and do not touch anything at the scene. Stay on the line if it is safe to talk.', id: 'Pindah ke tempat aman dan kunci pintu jika bisa. Jangan melawan siapa pun dan jangan menyentuh apa pun di lokasi. Tetap di telepon jika aman untuk bicara.', es: 'Vaya a un lugar seguro y cierre las puertas si puede. No confronte a nadie ni toque nada en la escena. Quédese en la línea si es seguro hablar.' },
  disaster: { en: 'Move to higher, open ground away from damaged buildings, slopes, and flood water. Never walk or drive through flood water. Take documents, medicine, and a phone charger if you can do it quickly.', id: 'Pindah ke tempat tinggi dan terbuka, jauh dari bangunan rusak, lereng, dan air banjir. Jangan pernah berjalan atau berkendara melewati banjir. Bawa dokumen, obat, dan charger HP jika bisa cepat.', es: 'Vaya a un lugar alto y abierto, lejos de edificios dañados, laderas e inundaciones. Nunca camine ni conduzca por agua de inundación. Lleve documentos, medicinas y cargador si puede rápido.' },
  utility: { en: 'Leave the area now if you smell gas or see sparks. Do not touch electrical switches, do not light matches, and do not touch fallen cables. Wait outside at a safe distance.', id: 'Tinggalkan area sekarang jika mencium bau gas atau melihat percikan. Jangan sentuh sakelar listrik, jangan nyalakan korek, dan jangan sentuh kabel jatuh. Tunggu di luar pada jarak aman.', es: 'Salga del área ahora si huele gas o ve chispas. No toque interruptores, no encienda fósforos y no toque cables caídos. Espere fuera a distancia segura.' },
};
export const safetyInstruction = (service, lang) => SAFETY[service]?.[lang] || t(lang).safetyGeneric;

const CRITICAL_WORDS = /trapped|explosion|weapon|gun|shooting|not breathing|unconscious|heavy bleeding|terjebak|ledakan|senjata|menembak|tidak bernapas|pingsan|perdarahan|atrapad|explosión|arma|disparos|no respira|inconsciente|sangrado/i;
const HIGH_WORDS = /spreading|whole building|injured|still there|rising|damaged|menyebar|satu gedung|terluka|masih ada|air naik|rusak|se extiende|herido|sigue ahí|subiendo|dañado|large|besar|grande|child|anak|niño|baby|bayi|bebé/i;
export function assessPriority(service, answers = {}, rawText = '') {
  // Negated danger ("no one trapped", "tidak ada yang terjebak", "لا أحد محاصر")
  // must not read as critical.
  const blob = `${rawText} ${Object.values(answers).join(' ')}`
    .replace(/(no one|nobody|not|no|tidak ada|tidak|nggak|no hay|nadie|لا أحد|لا يوجد|没有人|没人|कोई नहीं|ninguém|personne|niemand|誰も|아무도|никто|nessuno|niemand|kimse|không ai|ไม่มีใคร|tiada|walang|কেউ না|کوئی نہیں|hakuna|nikt)[^,.]{0,24}?(trapped|terjebak|atrapad\w*|محاصر|被困|फंसे|preso|coincé|eingeschlossen|閉じ込め\w*|갇혀|заперт\w*|intrappolat\w*|ingesloten|mahsur|mắc kẹt|ติดอยู่|terperangkap|nakulong|আটকা|پھنس\w*|wamekwama|uwięzion\w*)/gi, ' ');
  if (CRITICAL_WORDS.test(blob) || findServiceRedFlag(blob)) return 'critical';
  if (service === 'ambulance' && /chest pain|nyeri dada|dolor de pecho|sesak|breathing/i.test(blob)) return 'critical';
  if (HIGH_WORDS.test(blob)) return 'high';
  if (/small|kecil|pequeño|minor|ringan|leve|no one|tidak ada|nadie/i.test(blob)) return 'low';
  return 'medium';
}

export function assignUnit(service, locationText = '') {
  const loc = String(locationText || '').toLowerCase();
  const units = RESPONSE_UNITS.filter((u) => u.service === service);
  return units.find((u) => loc.includes(u.city.toLowerCase()) || loc.includes(u.country.toLowerCase())) || units[0] || null;
}
export function nearestShelter(locationText = '') {
  const loc = String(locationText || '').toLowerCase();
  return SHELTERS.find((s) => loc.includes(s.city.toLowerCase()) || loc.includes(s.country.toLowerCase())) || SHELTERS[0];
}

export function createIncident({ service, lang, phone, answers = {}, rawText = '', priority }) {
  const prio = priority || assessPriority(service, answers, rawText);
  const unit = assignUnit(service, answers.location || rawText);
  const shelter = service === 'disaster' ? nearestShelter(answers.location || rawText) : null;
  const code = incidentCode(SERVICES[service].prefix, `${service}|${phone}|${answers.location || ''}|${Date.now()}|${Math.random()}`);
  const incident = {
    code, service, lang, phone: phone || 'unknown', answers,
    priority: prio, status: prio === 'critical' ? 'escalated' : 'dispatched',
    unit: unit ? unit.name : null, city: unit ? unit.city : null,
    shelter: shelter ? shelter.name : null,
    createdAt: new Date().toISOString(),
  };
  store.incidents.set(code, incident);
  store.metrics.incidents += 1;
  store.metrics.incidentsByService[service] = (store.metrics.incidentsByService[service] || 0) + 1;
  audit('incident.created', { code, service, priority: prio, unit: incident.unit });
  return incident;
}

export function smsForIncident(incident) {
  const s = t(incident.lang);
  return s.smsIncident(incident.code, serviceLabel(incident.service, incident.lang), incident.unit || '', incident.shelter || '');
}
export function questionFor(service, step, lang) {
  const item = INTAKE[service][step];
  if (!item) return '';
  if (item.q?.[lang]) return item.q[lang];
  const s = t(lang);
  if (item.kind === 'location') return s.askLocation;
  if (item.kind === 'people') return s.askPeople;
  if (item.kind === 'hazard') return s.askHazard;
  return s.askDetail;
}
