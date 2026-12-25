// ตัวแทนเป็นอีโมจิของเครื่อง (ไม่มีไฟล์ภาพ ใช้ได้ไม่มีเน็ต) หรือรูปที่ผู้เล่นใส่เอง (JPEG ย่อเล็ก)
// ลำดับใน list ห้ามเรียงใหม่ เพราะเก็บเลขไว้ในเครื่องผู้เล่น ให้ต่อท้ายเท่านั้น
const list = ['🐘', '🐯', '🐵', '🐸', '🐧', '🦊', '🐼', '🐷', '🐔', '🐙', '🦁', '🐢', '🐶', '🐱', '🐰', '🐮'];
const animals = list.map((_, i) => i);
const people = ['👨', '👩', '👴', '👵', '👦', '👧', '🧔', '👱‍♀️', '👨‍🦱', '👩‍🦰', '👨‍🦲', '👩‍🦳', '👨‍✈️', '👩‍✈️', '👨‍🍳', '👩‍⚕️', '👨‍🌾', '👮', '🤠', '👸', '🤴', '🥷', '🧙‍♂️', '🦸‍♀️'];
const peopleIds = people.map((a) => list.push(a) - 1);
// ตัวละครพื้นฐานใช้ฟรี (ค่าใน list คือ 'char:ชื่อ' ภาพอยู่ใน chars.js)
const charIds = Object.keys(require('./chars')).map((n) => list.push(`char:${n}`) - 1);
const MAX_PHOTO = 12000;
const isPhoto = (v) => typeof v === 'string' && v.length <= MAX_PHOTO && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v);
module.exports = { list, charIds, groups: [['ตัวละครพื้นฐาน (ฟรี)', charIds], ['คน', peopleIds], ['สัตว์', animals]], isPhoto };
