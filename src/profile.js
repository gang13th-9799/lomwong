// ตัวละครของผู้เล่น: EXP เลเวล ค่าสถานะ ร้านแต่งตัว และรหัสเซฟ
// ไม่ยุ่งกับหน้าจอ ใช้ร่วมกันทั้งเครื่องเปิดห้องและเครื่องผู้เล่น
const START_CHIPS = 20000, KEEP_CHIPS = 2000, MAX_LV = 30, BASE = 5, CAP = 30, PER_LV = 3;
const STATS = [['STR', 'พละกำลัง'], ['INT', 'สติปัญญา'], ['VIT', 'ความอึด'], ['AGI', 'ความคล่องแคล่ว'], ['WIS', 'สมาธิ'], ['LUK', 'โชค']];
const WEAPONS = [
  { name: 'ดาบ', skills: ['ฟันแรง', 'ฟันกวาดรอบตัว', 'ฟันแสง'] },
  { name: 'ธนู', skills: ['ยิงแม่น', 'ยิงสามดอก', 'ฝนธนู'] },
  { name: 'คทา', skills: ['ลูกไฟ', 'สายฟ้า', 'อุกกาบาต'] },
  { name: 'กระเป๋าพยาบาล', skills: ['รักษาเพื่อน', 'โล่ป้องกัน', 'ชุบชีวิต'] },
];
const SKILL_LV = [1, 5, 10];
// รูปร่างเลือกได้ฟรี
const BODIES = ['หญิงผอม', 'หญิงทั่วไป', 'หญิงท้วม', 'ชายเล็ก', 'ชายผอมสูง', 'ชายทั่วไป', 'ชายอ้วน', 'ชายล่ำ'];
// ตัวแรกของแต่ละหมวดได้ฟรี ของที่ซื้อแล้วจำเป็นบิตตามลำดับใน SELL ห้ามเรียงใหม่ ให้ต่อท้ายเท่านั้น
const SHOP = {
  face: ['หน้า', [['ยิ้ม', 0], ['ยิ้มกว้าง', 500], ['ใส่แว่น', 700], ['มีหนวด', 800], ['ขยิบตา', 1000]]],
  hair: ['ทรงผม', [['ผมสั้น', 0], ['ผมยาว', 500], ['หางม้า', 700], ['ผมตั้ง', 800], ['ผมฟู', 1000]]],
  outfit: ['ชุด', [['เสื้อยืดขาสั้น', 0], ['ชุดนักเรียน', 2000], ['ชุดเที่ยว', 2500], ['ชุดทำงาน', 3000], ['สูท', 5000]]],
  item: ['ของถือ', [['มือเปล่า', 0], ['ร่ม', 3000], ['กระเป๋าเอกสาร', 3000], ['ดาบ', 5000], ['ดาบทอง', 8000]]],
  // ชุดอาชีพทั้งตัว (ภาพอยู่ใน jobs.js ตามลำดับ JOBS) 0 = ใช้ตัวละครพื้นฐาน
  job: ['ชุดอาชีพ', [['ตัวละครพื้นฐาน', 0], ['พนักงานออฟฟิศ', 0], ['เชฟ', 3000], ['หมอ', 3000], ['ตำรวจ', 3000], ['พยาบาล', 3000], ['ครู', 3000], ['นักดับเพลิง', 5000], ['นักบิน', 5000], ['นักมายากล', 8000]]],
  // ของรางวัลบนโต๊ะ: หลังไพ่ทุกคนเห็น สีโต๊ะเห็นเฉพาะจอเจ้าของ (ลวดลายอยู่ใน skin.css .bk .ft)
  back: ['ลายหลังไพ่', [['แดงตาราง', 0], ['น้ำเงินจุด', 1000], ['เขียวข้าวหลามตัด', 1500], ['ม่วงลายทาง', 2000], ['ดำทอง', 5000]]],
  felt: ['สีโต๊ะ', [['เขียว', 0], ['น้ำเงินกรม', 1000], ['แดงไวน์', 1500], ['ม่วงหม่น', 1500], ['เทาถ่าน', 2000]]],
};
const JOBS = [null, 'office', 'chef', 'doctor', 'police', 'nurse', 'teacher', 'fire', 'pilot', 'magic'];
const SLOTS = Object.keys(SHOP);
const idsOf = (slots) => slots.flatMap((s) => SHOP[s][1].slice(1).map((_, i) => `${s}${i + 1}`));
const GOODS = ['back', 'felt']; // ของรางวัลจำบิตแยกใน goods เพราะ owned ใกล้เต็ม 31 บิต; ช่องของแต่ละอย่างกว้าง 8 บิตไว้เพิ่มทีหลัง
const SELL = idsOf(SLOTS.filter((s) => !GOODS.includes(s)));
const bitOf = (slot, i) => (GOODS.includes(slot) ? ['goods', 1 << (GOODS.indexOf(slot) * 8 + i - 1)] : ['owned', 1 << SELL.indexOf(`${slot}${i}`)]);

const validChips = (v) => (Number.isSafeInteger(v) && v >= 0 && v < 2 ** 30 ? v : START_CHIPS);
const fresh = (chips) => ({ rev: 0, exp: 0, chips: validChips(chips), stats: STATS.map(() => BASE), eq: { face: 0, hair: 0, outfit: 0, item: 0, job: 0, back: 0, felt: 0 }, weapon: 0, body: 5, owned: 0, goods: 0, refills: 0 });

const need = (lv) => 100 + 50 * (lv - 1); // EXP จากเลเวลนี้ไปเลเวลถัดไป
function level(exp) {
  let lv = 1, into = exp;
  while (lv < MAX_LV && into >= need(lv)) { into -= need(lv); lv++; }
  return { lv, into, need: lv < MAX_LV ? need(lv) : 0 };
}
const points = (p) => PER_LV * (level(p.exp).lv - 1) - p.stats.reduce((t, v) => t + v - BASE, 0);

// เปอร์เซ็นต์ที่เกิน 40 นับครึ่งเดียว
const soft = (v) => Math.round((v > 40 ? 40 + (v - 40) / 2 : v) * 10) / 10;
// ค่ารองทั้งหมด ใช้กับเกมต่อสู้ในอนาคต
function derived(p) {
  const [STR, INT, VIT, AGI, WIS, LUK] = p.stats, sword = p.weapon === 0, bow = p.weapon === 1;
  const n = (v) => Math.round(v * 10) / 10;
  return {
    hp: 100 + 10 * VIT, hpRegen: n(0.5 * VIT), mp: 50 + 5 * INT + 3 * WIS, mpRegen: n(2 + 0.3 * WIS),
    atk: 10 + 2 * (bow ? AGI : STR), matk: 10 + 2 * INT, heal: 10 + 2 * WIS,
    crit: soft(5 + 0.5 * LUK), critDmg: 150 + LUK, acc: n(AGI + 0.5 * LUK), pen: sword ? 10 : bow ? 20 : 0,
    speed: AGI, cast: INT >= 20 ? 1 : 0,
    def: 2 * VIT, mdef: 2 * WIS, eva: AGI, block: soft(0.3 * VIT + (sword ? 10 : 0)), res: soft(0.5 * (VIT + WIS)),
  };
}
const hitChance = (acc, eva) => Math.min(95, Math.max(50, 90 + 0.5 * (acc - eva)));
const damage = (atk, def, { skill = 1, pen = 0 } = {}) => Math.max(1, Math.round(atk * skill * 100 / (100 + def * (1 - pen / 100))));

const owns = (p, slot, i) => { if (!i) return true; const [k, bit] = bitOf(slot, i); return !!(p[k] & bit); };
// หน้าแรกที่เลือกเองได้ฟรี
function price(p, slot, i) {
  if (slot === 'face' && !SHOP.face[1].some((_, k) => k && owns(p, 'face', k))) return 0;
  return SHOP[slot][1][i][1];
}
// คำสั่งจากผู้เล่น คืนข้อความเมื่อทำไม่ได้ p ถูกแก้ตรงๆ
function apply(p, m, inGame) {
  if (m.a === 'stat') {
    if (!Number.isInteger(m.i) || !STATS[m.i]) return 'ไม่มีค่านี้';
    if (points(p) < 1) return 'ไม่มีแต้มเหลือ';
    if (p.stats[m.i] >= CAP) return 'ค่านี้เต็มแล้ว';
    p.stats[m.i]++;
  } else if (m.a === 'reset') {
    p.stats = STATS.map(() => BASE);
  } else if (m.a === 'weapon') {
    if (!Number.isInteger(m.i) || !WEAPONS[m.i]) return 'ไม่มีอาวุธนี้';
    p.weapon = m.i;
  } else if (m.a === 'body') {
    if (!Number.isInteger(m.i) || !BODIES[m.i]) return 'ไม่มีรูปร่างนี้';
    p.body = m.i;
  } else if (m.a === 'refill') { // ขอเติมชิปที่เคาน์เตอร์ ไม่มีการเติมเอง
    if (inGame) return 'ขอเติมได้หลังจบเกม';
    if (p.chips >= KEEP_CHIPS) return `ขอเติมได้เมื่อชิปต่ำกว่า ${KEEP_CHIPS.toLocaleString('en-US')}`;
    p.chips = START_CHIPS;
    p.refills = Math.min(255, (p.refills || 0) + 1); // นับไว้ขึ้นกระดานราชายาจก
  } else if (m.a === 'wear') {
    if (!SLOTS.includes(m.slot) || !Number.isInteger(m.i) || !SHOP[m.slot][1][m.i]) return 'ไม่มีของนี้';
    if (!owns(p, m.slot, m.i)) {
      if (inGame) return 'ซื้อของได้ตอนอยู่นอกเกม';
      const cost = price(p, m.slot, m.i);
      if (cost && p.chips - cost < KEEP_CHIPS) return `ต้องเหลือชิปอย่างน้อย ${KEEP_CHIPS.toLocaleString('en-US')}`;
      p.chips -= cost;
      const [k, bit] = bitOf(m.slot, m.i);
      p[k] |= bit;
    }
    p.eq[m.slot] = m.i;
  } else return 'ไม่รู้จักคำสั่ง';
  p.rev++;
  return null;
}

// ---------- รหัสเซฟ ----------
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // ไม่มี 0 1 I O กันอ่านผิด
const V2 = [['rev', 16], ['exp', 17], ['chips', 30], ...STATS.map((_, i) => [`s${i}`, 5]), ...['face', 'hair', 'outfit', 'item'].map((s) => [s, 4]), ['weapon', 2], ['body', 3], ['owned', 31], ['job', 4]];
const V1 = V2.slice(0, -1); // รหัสเซฟก่อนมีชุดอาชีพ (ยาว 33 ตัวเท่ากัน แยกด้วยผลรวมตรวจ)
const V3 = [...V2, ['back', 4], ['felt', 4], ['goods', 16]]; // V2 = ก่อนมีของรางวัล
const FIELDS = [...V3, ['refills', 8]]; // V3 = ก่อนนับการขอเติมชิป
function sum16(bits) {
  let h = 0x5a17;
  for (const b of bits) { h = ((h << 1) | (h >>> 15)) & 0xffff; h ^= b ? 0x1021 : 0x0a3d; }
  return h;
}
const push = (bits, v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(Math.floor(v / 2 ** i) % 2); };
const read = (bits, at, n) => bits.slice(at, at + n).reduce((t, b) => t * 2 + b, 0);
function encode(p) {
  const v = { rev: Math.min(p.rev, 65535), exp: Math.min(p.exp, 131071), chips: Math.min(p.chips, 2 ** 30 - 1), weapon: p.weapon, body: p.body, owned: p.owned, goods: p.goods, refills: p.refills, ...p.eq };
  p.stats.forEach((s, i) => { v[`s${i}`] = s - BASE; });
  const bits = [];
  FIELDS.forEach(([k, n]) => push(bits, v[k] || 0, n));
  push(bits, sum16(bits), 16);
  while (bits.length % 5) bits.push(0);
  let out = '';
  for (let i = 0; i < bits.length; i += 5) out += ABC[read(bits, i, 5)];
  return out;
}
const decode = (text) => decodeAs(text, FIELDS) || decodeAs(text, V3) || decodeAs(text, V2) || decodeAs(text, V1);
function decodeAs(text, FIELDS) {
  const clean = String(text || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  const size = FIELDS.reduce((t, f) => t + f[1], 0);
  if (clean.length !== Math.ceil((size + 16) / 5)) return null;
  const bits = [];
  for (const c of clean) { const i = ABC.indexOf(c); if (i < 0) return null; push(bits, i, 5); }
  if (read(bits, size, 16) !== sum16(bits.slice(0, size))) return null;
  const v = {};
  let at = 0;
  for (const [k, n] of FIELDS) { v[k] = read(bits, at, n); at += n; }
  const p = { rev: v.rev, exp: v.exp, chips: v.chips, stats: STATS.map((_, i) => BASE + v[`s${i}`]), eq: Object.fromEntries(SLOTS.map((s) => [s, v[s] || 0])), weapon: v.weapon, body: v.body, owned: v.owned, goods: v.goods || 0, refills: v.refills || 0 };
  const bad = p.stats.some((s) => s > CAP) || points(p) < 0 || SLOTS.some((s) => !SHOP[s][1][p.eq[s]] || !owns(p, s, p.eq[s]));
  return bad ? null : p;
}

// ---------- สมุดตัวละครของเครื่องเปิดห้อง ----------
const validPin = (v) => (/^\d{4}$/.test(v) ? v : '');
function createBook(load = () => null, save = () => {}) {
  let all;
  try { all = JSON.parse(load()) || {}; } catch { all = {}; }
  const flush = () => save(JSON.stringify(all));
  return {
    // busy(key) บอกว่าตัวละครนั้นมีคนใช้อยู่ในโต๊ะ จึงห้ามดึงไป
    open(key, { name, chips, code, pin }, busy = () => false) {
      const has = (k) => Object.hasOwn(all, k);
      const sent = decode(code);
      let p = has(key) ? all[key] : null;
      if (!p && !sent) {
        // ที่อยู่เครื่องเปิดห้องเปลี่ยน เบราว์เซอร์จึงได้รหัสใหม่: จำจากชื่อ (และเลข 4 หลักถ้าตั้งไว้)
        const old = Object.keys(all).find((k) => all[k].name === name && !busy(k) && (!all[k].pin || all[k].pin === pin));
        if (old) { p = all[old]; delete all[old]; }
      }
      if (sent && (!p || sent.rev > p.rev)) p = { ...sent, pin: p?.pin };
      p ||= fresh(chips);
      p.name = name;
      for (const s of SLOTS) p.eq[s] ||= 0; // ตัวละครที่เก็บไว้ก่อนมีชุดอาชีพและของรางวัล
      p.goods ||= 0; p.refills ||= 0;
      if (validPin(pin)) p.pin = pin;
      all[key] = p;
      flush();
      return p;
    },
    put(key, p) { all[key] = p; flush(); },
    // กระดานอันดับของทุกคนที่เคยเล่นกับเครื่องนี้ me = กุญแจของคนดู (ไม่ส่งกุญแจของใครออกไป) extra = ข้อมูลล่าสุดที่ยังไม่อยู่ในสมุด
    board(me, extra = {}) {
      const rows = Object.entries({ ...all, ...extra }).map(([k, p]) => ({ name: p.name, chips: p.chips, refills: p.refills || 0, job: p.eq.job || 0, av: p.av, me: k === me }));
      const top = (list, a, b) => list.sort((x, y) => a(y) - a(x) || b(x) - b(y)).slice(0, 10);
      return { king: top([...rows], (r) => r.chips, (r) => r.refills), beggar: top(rows.filter((r) => r.refills), (r) => r.refills, (r) => r.chips) };
    },
  };
}

module.exports = { START_CHIPS, KEEP_CHIPS, MAX_LV, CAP, STATS, WEAPONS, SKILL_LV, BODIES, SHOP, SLOTS, JOBS, fresh, level, points, derived, hitChance, damage, owns, price, apply, encode, decode, createBook, validPin };
