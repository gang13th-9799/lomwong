// หน้าต่าง "ตัวละครของฉัน": ค่าสถานะ แต่งตัว และรหัสเซฟ ลอยอยู่นอก #app
const qrcode = require('qrcode-generator');
const jsQR = require('jsqr');
const h = require('./h');
const P = require('../profile');
const chars = require('../chars'), jobs = require('../jobs');
const { list, charIds } = require('../avatars');
const face = require('./face');
const img = (src) => h('img', { class: 'doll', src, alt: '' });
const doll = (job, av) => (P.JOBS[job] ? img(jobs[P.JOBS[job]]) : String(list[av]).startsWith('char:') ? img(chars[list[av].slice(5)]) : h('div', { class: 'own' }, face(av)));

let box = null, api = null, tab = 'me', all = false, info = '';
// ป้ายใช้ตัวย่ออังกฤษ คำไทยอยู่ในคำอธิบายที่ขึ้นเมื่อแตะ
const ABOUT = {
  STR: 'พละกำลัง: เพิ่มพลังโจมตี (ATK) ของอาวุธที่ไม่ใช่ธนู',
  INT: 'สติปัญญา: เพิ่มพลังเวท (MATK) และพลังสกิล (SP); ครบ 20 ร่ายเร็วขึ้น',
  VIT: 'ความอึด: เพิ่มพลังชีวิต (HP) ป้องกัน (DEF) ฟื้นชีวิต บล็อก และต้านสถานะ',
  AGI: 'ความคล่องแคล่ว: เพิ่มแม่นยำ หลบหลีก ความเร็ว และพลังโจมตีของธนู',
  WIS: 'สมาธิ: เพิ่มพลังรักษา (HEAL) ป้องกันเวท (MDEF) พลังสกิล (SP) และต้านสถานะ',
  LUK: 'โชค: เพิ่มโอกาสและความแรงของคริติคอล และความแม่นยำ',
  HP: 'พลังชีวิต', SP: 'พลังสกิล', ATK: 'พลังโจมตี', DEF: 'พลังป้องกัน', MATK: 'พลังเวท', HEAL: 'พลังรักษา', MDEF: 'ป้องกันเวท',
  'HP Regen': 'พลังชีวิตที่ฟื้นต่อตา', 'SP Regen': 'พลังสกิลที่ฟื้นต่อตา', CRIT: 'โอกาสติดคริติคอล', 'CRIT DMG': 'ความแรงคริติคอล', HIT: 'ความแม่นยำ',
  FLEE: 'การหลบหลีก', PEN: 'เจาะเกราะ', BLOCK: 'โอกาสบล็อก', RES: 'ต้านสถานะผิดปกติ', SPD: 'ความเร็ว (ได้ลงมือก่อน)', CAST: 'จำนวนตาที่ร่ายเร็วขึ้น',
};
const about = (k) => () => { info = info === k ? '' : k; refresh(); };
const tip = (keys) => (keys.includes(info) ? h('p', { class: 'tip', role: 'status' }, h('b', null, info), ` ${ABOUT[info]}`) : null);
const num = (v) => v.toLocaleString('en-US');

// api: get() คืนตัวละคร, act(คำสั่ง), inGame()
function open(a) { api = a; tab = 'me'; all = false; info = ''; document.querySelector('.popup')?.remove(); box = h('div', { class: 'popup', role: 'dialog', 'aria-label': 'ตัวละครของฉัน' }); document.body.append(box); refresh(); }
function close() { box?.remove(); box = null; }

function refresh() {
  if (!box?.isConnected) return;
  if (document.activeElement?.tagName === 'INPUT' && box.contains(document.activeElement)) return; // กำลังพิมพ์อยู่
  const p = api.get(), lv = P.level(p.exp);
  const scroll = box.querySelector('.pbody')?.scrollTop || 0;
  const tabs = [['me', 'ตัวละคร'], ['shop', 'แต่งตัว'], ['save', 'รหัสเซฟ']];
  box.replaceChildren(h('div', { class: 'sheet prof' },
    h('div', { class: 'row phead' }, tabs.map(([k, t]) => h('button', { 'aria-pressed': tab === k, onclick: () => { tab = k; refresh(); } }, t)),
      h('span', { class: 'grow' }), h('button', { onclick: close }, 'ปิด')),
    h('div', { class: 'pmain' },
      h('div', { class: 'pside' }, h('div', { class: 'stage' }, doll(p.eq.job, api.av())),
        h('b', null, `เลเวล ${lv.lv}`),
        h('progress', { max: lv.need || 1, value: lv.need ? lv.into : 1 }),
        h('small', null, lv.need ? `EXP ${num(lv.into)} / ${num(lv.need)}` : 'เลเวลสูงสุด'),
        h('small', null, `🪙 ${num(p.chips)}`)),
      h('div', { class: 'pbody' }, tab === 'me' ? me(p, lv.lv) : tab === 'shop' ? shop(p) : save(p)))));
  box.querySelector('.pbody').scrollTop = scroll;
}

function me(p, lv) {
  const free = P.points(p), d = P.derived(p);
  const main = [['HP', d.hp], ['SP', d.mp], ['ATK', d.atk], ['DEF', d.def]];
  const more = [['MATK', d.matk], ['HEAL', d.heal], ['MDEF', d.mdef], ['HP Regen', d.hpRegen], ['SP Regen', d.mpRegen],
    ['CRIT', `${d.crit}%`], ['CRIT DMG', `${d.critDmg}%`], ['HIT', d.acc], ['FLEE', d.eva], ['PEN', `${d.pen}%`], ['BLOCK', `${d.block}%`],
    ['RES', `${d.res}%`], ['SPD', d.speed], ['CAST', `${d.cast} ตา`]];
  const pairs = (list) => [h('div', { class: 'vals' }, list.map(([k, v]) => h('button', { 'aria-expanded': info === k, onclick: about(k) }, h('small', null, `${k} ⓘ`), h('b', null, String(v))))),
    tip(list.map(([k]) => k))];
  return [
    h('h3', null, free ? `มีแต้มให้อัป ${free} แต้ม` : 'ค่าสถานะ (ขึ้นเลเวลได้ 3 แต้ม)'),
    h('div', { class: 'stats' }, P.STATS.map(([abbr], i) => h('div', { class: 'stat' }, h('button', { class: 'abbr grow', 'aria-expanded': info === abbr, onclick: about(abbr) }, `${abbr} ⓘ`), h('b', null, String(p.stats[i])),
      h('button', { class: 'up', 'aria-label': `เพิ่ม ${abbr}`, disabled: !free || p.stats[i] >= P.CAP, onclick: () => api.act({ a: 'stat', i }) }, '+')))),
    tip(P.STATS.map(([k]) => k)),
    free < P.points({ ...p, stats: p.stats.map(() => 5) }) ? h('button', { onclick: () => api.act({ a: 'reset' }) }, 'คืนแต้มทั้งหมด (ฟรี)') : null,
    pairs(main), all ? pairs(more) : null,
    h('button', { onclick: () => { all = !all; refresh(); } }, all ? 'ซ่อน' : 'ดูทั้งหมด'),
    h('h3', null, 'อาวุธ (ใช้ในเกมต่อสู้ในอนาคต)'),
    h('div', { class: 'row' }, P.WEAPONS.map((w, i) => h('button', { 'aria-pressed': p.weapon === i, onclick: () => api.act({ a: 'weapon', i }) }, w.name))),
    h('p', { class: 'sub' }, P.WEAPONS[p.weapon].skills.map((s, i) => `${lv >= P.SKILL_LV[i] ? '✓' : `เลเวล ${P.SKILL_LV[i]}`} ${s}`).join('  ·  ')),
  ];
}

// ตู้เสื้อผ้า: ใส่ชุดที่มีแล้ว ซื้อเพิ่มที่เคาน์เตอร์
function shop(p) {
  const on = p.eq.job, taken = api.taken(), mine = P.SHOP.job[1].map(([name], i) => [name, i]).filter(([, i]) => i && P.owns(p, 'job', i));
  return [h('div', { class: 'row' }, h('h3', { class: 'grow' }, 'ชุดที่มี'), h('button', { class: 'go', onclick: api.counter }, 'ไปเคาน์เตอร์')),
    mine.length ? h('div', { class: 'items' }, mine.map(([name, i]) => h('button', { class: 'item', 'aria-pressed': on === i, onclick: () => api.act({ a: 'wear', slot: 'job', i }) }, doll(i), h('span', null, name)))) : h('p', { class: 'sub' }, 'ยังไม่มีชุดอาชีพ'),
    h('h3', null, 'ตัวละครพื้นฐาน (ฟรี)'),
    h('div', { class: 'items free' }, charIds.map((v) => h('button', { class: 'item', 'aria-pressed': !on && api.av() === v, disabled: taken.includes(v), onclick: () => api.pick(v) }, doll(0, v))))];
}

const group = (code) => code.match(/.{1,5}/g).join('-');
function save(p) {
  const code = P.encode(p), qr = h('div', { class: 'qr' });
  const q = qrcode(0, 'M'); q.addData(`LW:${code}`); q.make();
  qr.innerHTML = q.createSvgTag({ scalable: true, margin: 0 });
  const input = h('input', { placeholder: 'พิมพ์รหัสเซฟ', autocomplete: 'off', autocapitalize: 'characters' });
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (e) => e.target.files[0] && scan(e.target.files[0]) });
  const restore = (text) => { input.blur(); if (!P.decode(text)) return api.say('รหัสเซฟไม่ถูกต้อง'); api.act({ a: 'restore', code: text }); api.say('ใส่รหัสเซฟแล้ว'); };
  const scan = (f) => {
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = img.width * k; c.height = img.height * k;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const found = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (found?.data.startsWith('LW:')) restore(found.data.slice(3)); else api.say('ไม่เจอ QR รหัสเซฟในรูปนี้');
    };
    img.onerror = () => { URL.revokeObjectURL(url); api.say('เปิดรูปนี้ไม่ได้'); };
    img.src = url;
  };
  const pin = h('input', { placeholder: 'เลข 4 หลัก (ไม่ใส่ก็ได้)', inputmode: 'numeric', maxlength: 4, value: api.pin() });
  return h('div', { class: 'savebox' },
    h('div', { class: 'keep' }, h('small', null, 'แคปจอนี้เก็บไว้'), qr, h('p', { class: 'code' }, group(code))),
    h('div', { class: 'back' }, h('h3', null, 'เอาตัวละครกลับมา'),
    h('button', { onclick: () => file.click() }, 'เลือกรูปที่แคปไว้'), file,
    h('div', { class: 'row' }, h('div', { class: 'grow' }, input), h('button', { onclick: () => restore(input.value) }, 'ใช้รหัส')),
    h('h3', null, 'กันคนอื่นใช้ชื่อเรา'),
    h('div', { class: 'row' }, h('div', { class: 'grow' }, pin), h('button', { onclick: () => {
      if (!/^\d{4}$/.test(pin.value)) return api.say('ใส่เลข 4 หลัก');
      pin.blur(); api.act({ a: 'pin', pin: pin.value }); api.say('จำเลข 4 หลักแล้ว');
    } }, 'ตั้ง'))));
}
module.exports = { open, close, refresh, doll };
