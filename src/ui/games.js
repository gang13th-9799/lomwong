// หน้าเลือกเกม: โปสเตอร์พิกเซลสี่ใบ ใช้ตัวละครของเกมเรา (ภาพนิ่ง ไม่กินแบต)
// ทุกฉากกว้าง 160 สูง 120 ของสำคัญอยู่กลางภาพ เพราะช่องแคบจะตัดซ้ายขวา ช่องเตี้ยจะตัดด้านบน
const h = require('./h');
const icon = require('./icons');
const chars = require('../chars'), jobs = require('../jobs');
const K = '#1b1a26';
const r = (x, y, w, hh, c) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${c}"/>`;
// ลายจุด: ตัวอักษรหนึ่งตัวต่อหนึ่งพิกเซล
const dots = (rows, x, y, map) => rows.map((row, j) => [...row].map((c, i) => (map[c] ? r(x + i, y + j, 1, 1, map[c]) : '')).join('')).join('');
const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const stars = (seed, n, h2) => { const f = rnd(seed); return Array.from({ length: n }, () => r(Math.floor(f() * 160), Math.floor(f() * h2), 1, 1, f() > 0.6 ? '#f3e2a8' : '#8f9bc4')).join(''); };
const planks = (y, c, d) => r(0, y, 160, 120 - y, c) + r(0, y, 160, 1, K) + [9, 18, 27].map((k) => r(0, y + k, 160, 1, d)).join('');
const table = (top, felt) => r(14, top, 132, 28, K) + r(15, top + 1, 130, 2, '#a06a45') + r(15, top + 3, 130, 17, felt) + r(15, top + 20, 130, 2, '#a06a45') + r(16, top + 23, 128, 5, '#7b4e34');
const SUIT = {
  heart: ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'], spade: ['...x...', '..xxx..', '.xxxxx.', 'xxxxxxx', 'xx.x.xx', '...x...', '..xxx..'],
  dia: ['...x...', '..xxx..', '.xxxxx.', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'], club: ['..xxx..', '..xxx..', 'xx.x.xx', 'xxxxxxx', 'xx.x.xx', '...x...', '..xxx..'],
};
const card = (x, y, suit, c) => r(x, y, 13, 17, K) + r(x + 1, y + 1, 11, 15, '#f6ecd9') + dots(SUIT[suit], x + 3, y + 8, { x: c }) + dots(['.x.', 'x.x', 'xxx', 'x.x'], x + 2, y + 2, { x: c });

const windows = () => {
  let o = r(0, 0, 160, 120, '#232840');
  for (let x = 0; x < 160; x += 20) o += r(x, 0, 1, 78, '#1d2136');
  for (const x of [4, 36, 70, 104, 136]) {
    o += r(x + 2, 10, 16, 32, '#7d88a8') + r(x, 12, 20, 28, '#7d88a8') + r(x + 3, 13, 14, 26, '#0d1024') + r(x + 2, 15, 16, 22, '#0d1024');
    for (const [a, b] of [[5, 19], [13, 24], [8, 30]]) o += r(x + a, b, 1, 1, '#c9d2ee');
  }
  return o + r(81, 18, 4, 1, '#f3e2a8') + r(80, 19, 3, 5, '#f3e2a8') + r(81, 24, 6, 2, '#f3e2a8');
};
// ไพ่สี: การ์ดสีหม่น มีเลข ลูกศรย้อน และบวก ออกแบบเอง
const SIGN = { back: ['...x.', 'xxxxx', '.....', 'xxxxx', '.x...'], plus: ['..x..', '..x..', 'xxxxx', '..x..', '..x..'], seven: ['xxxxx', '....x', '...x.', '..x..', '..x..'], stop: ['.xxx.', 'x..xx', 'x.x.x', 'xx..x', '.xxx.'] };
const tint = (x, y, sign, c, d) => r(x, y, 15, 20, K) + r(x + 1, y + 1, 13, 18, '#f6ecd9') + r(x + 2, y + 2, 11, 16, c) + r(x + 2, y + 15, 11, 3, d) + dots(SIGN[sign], x + 5, y + 7, { x: '#f6ecd9' });
const lounge = () => {
  let o = r(0, 0, 160, 120, '#3a2f4a');
  for (let y = 0; y < 80; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < 160; x += 16) o += r(x + 3, y + 5, 2, 2, '#4a3d5c');
  // ธงสามเหลี่ยมสี่สี
  const flag = ['#a8484c', '#c19a45', '#4c8062', '#4a6b9c'];
  o += r(0, 9, 160, 1, K);
  for (let i = 0; i < 14; i++) { const x = 2 + i * 12; for (let k = 0; k < 4; k++) o += r(x + k, 10 + k * 2, 8 - k * 2, 2, flag[i % 4]); }
  return o + planks(80, '#5a3b2a', '#4a2f21');
};
const WOLF = ['..............x.x...', '..............xxx...', '.............xxxx...', '.............xxx....', '........x...xxxx....', '........xx.xxxxx....', '.........xxxxxx.....', '.........xxxxxx.....', '..........xxxxxx....', '..........xxxxxx....', '.........xxxxxxx....', '........xxxxxxxx....', '.......xxxxxxxx.....', '......xxxxxxxxx.....', '.....xxxxxxxxxx.....', '.....xxxxxxx.xx.....', '....xxxxxxxx.xx.....', '....xxxxxxxx.xx.....', '.x..xxxxxxx..xx.....', 'xx..xxxxxxxx.xx.....', 'xxxxxxxxxxxx.xxx....', '.xxxxxxxxxxx.xxx....'];
// ฉากนี้วาดเกินขอบซ้ายขวา (-60 ถึง 220) เพราะช่องเตี้ยย่อทั้งฉากให้เห็นหมาป่าครบ
const village = () => {
  let o = r(-60, 0, 280, 120, '#131a33') + stars(77, 60, 60) + [[-48, 12], [-31, 30], [-14, 8], [-9, 40], [172, 10], [186, 34], [205, 19]].map(([x, y]) => r(x, y, 1, 1, '#8f9bc4')).join('');
  // พระจันทร์กลมใหญ่หลังหมาป่า
  const R = 22;
  for (let y = -R; y <= R; y++) { const w = Math.round(Math.sqrt(R * R - y * y)); o += r(80 - w, 30 + y, w * 2, 1, y > 12 ? '#d8c68d' : '#e9d9a4'); }
  o += r(68, 20, 5, 4, '#d3c087') + r(88, 34, 6, 5, '#d3c087') + r(85, 17, 3, 3, '#d3c087');
  // เนินที่หมาป่ายืน
  for (let i = 0; i < 9; i++) o += r(52 + i * 3 - 20, 52 - i, 100 - i * 6, 1, K);
  o += r(-60, 53, 280, 67, '#1d2a3c') + r(-60, 53, 280, 1, K) + dots(WOLF, 70, 22, { x: K });
  // บ้านมีไฟในหน้าต่าง
  const house = (x, y, w) => { let q = ''; for (let k = 0; k < 9; k++) q += r(x + 8 - k, y + k, w - 16 + k * 2, 1, k ? '#5b3340' : K); return q + r(x, y + 9, w, 1, K) + r(x + 2, y + 10, w - 4, 22, K) + r(x + 3, y + 10, w - 6, 22, '#4b3a3a') + r(x + 6, y + 15, 6, 7, K) + r(x + 7, y + 16, 4, 5, '#e6bd5c') + r(x + w - 12, y + 15, 6, 7, K) + r(x + w - 11, y + 16, 4, 5, '#e6bd5c'); };
  const pine = (x, y) => { let q = r(x + 6, y + 24, 3, 6, '#3a2a24'); for (let k = 0; k < 24; k++) { const w = 2 + (k % 8) + Math.floor(k / 8) * 2; q += r(x + 7 - Math.floor(w / 2), y + k, w, 1, '#16302e'); } return q; };
  return o + house(2, 54, 34) + house(124, 54, 34) + house(62, 56, 36) + pine(38, 52) + pine(104, 52) + [-54, -36, -18, 164, 182, 200].map((x) => pine(x, 58)).join('') + r(-60, 87, 280, 33, '#2a3b34') + r(-60, 87, 280, 1, K) + [96, 105, 114].map((y) => r(-60, y, 280, 1, '#24332d')).join('');
};
const city = () => {
  let o = r(0, 0, 160, 120, '#2c3a58') + r(0, 44, 160, 40, '#3a4a6a');
  const f = rnd(31);
  for (let x = 0, i = 0; x < 160; i++) {
    const w = 14 + Math.floor(f() * 8), hh = 34 + Math.floor(f() * 34);
    o += r(x, 84 - hh, w, hh, K) + r(x + 1, 85 - hh, w - 2, hh, ['#4a5578', '#564a6b', '#3f5f6e'][i % 3]);
    for (let y = 88 - hh; y < 80; y += 6) for (let c = x + 3; c < x + w - 3; c += 4) o += r(c, y, 2, 3, f() > 0.45 ? '#e6bd5c' : '#2b3350');
    x += w;
  }
  return o + r(0, 84, 160, 36, '#4d5a57') + r(0, 84, 160, 1, K);
};
// กระดานเศรษฐี: ช่องเดินมีแถบสี บ้าน โรงแรม เหรียญ ลูกเต๋า
const board = () => {
  let o = r(10, 90, 140, 28, K) + r(11, 91, 138, 26, '#d9c6a3');
  ['#a8484c', '#4a6b9c', '#c19a45', '#4c8062', '#7d5a94', '#a8484c', '#4a6b9c'].forEach((c, i) => { const x = 11 + i * 20; o += r(x, 103, 19, 14, '#f1e4c8') + r(x, 103, 19, 4, c) + r(x + 19, 103, 1, 14, K); });
  o += r(11, 102, 138, 1, K);
  const home = (x, y, c, d) => [0, 1, 2, 3, 4].map((k) => r(x + 5 - k, y + k, 3 + k * 2, 1, K) + (k ? r(x + 6 - k, y + k, 1 + k * 2, 1, d) : '')).join('') + r(x + 1, y + 5, 11, 8, K) + r(x + 2, y + 5, 9, 7, c) + r(x + 5, y + 8, 3, 4, K) + r(x + 6, y + 9, 1, 3, '#e6bd5c');
  const coin = (x, y) => dots(['...kkkk...', '.kkyyyykk.', '.kyyyyyyk.', 'kyydyyyyyk', 'kyydyyyyyk', 'kyydyyyyyk', 'kyydyyyyyk', '.kyyyyyyk.', '.kkooookk.', '...kkkk...'], x, y, { k: K, y: '#e6bd5c', d: '#b98a34', o: '#b98a34' });
  const die = (x, y, p) => r(x, y, 13, 13, K) + r(x + 1, y + 1, 11, 11, '#f6ecd9') + r(x + 1, y + 10, 11, 2, '#cdb994') + p.map(([a, b]) => r(x + a, y + b, 2, 2, '#b52a33')).join('');
  return o + home(40, 90, '#4c8062', '#3b6650') + home(53, 90, '#4c8062', '#3b6650') + home(94, 90, '#a8484c', '#833338') + coin(107, 91) + die(67, 89, [[3, 3], [8, 3], [3, 7], [8, 7]]) + die(80, 91, [[3, 3], [6, 5], [8, 7]]);
};

// คน: [ชุด, ชื่อ, จุดกลางตัว % ของฉาก]
const LIST = [
  { id: 'dummy', name: 'ดัมมี่', sub: '2-4 คน', ready: true, back: () => windows() + planks(78, '#5a3b2a', '#4a2f21'), crew: [['chars', 'female01', 60], ['jobs', 'chef', 40]],
    front: () => table(88, '#2f6a58') + card(55, 91, 'spade', K) + card(67, 91, 'heart', '#b8202b') + card(79, 91, 'club', K) + card(91, 91, 'dia', '#b8202b') },
  { id: 'cards', name: 'ไพ่สี', sub: '2-10 คน', ready: true, back: lounge, crew: [['chars', 'male07', 40], ['chars', 'female02', 60]],
    front: () => table(88, '#46536f') + tint(50, 89, 'seven', '#a8484c', '#873a3e') + tint(65, 89, 'back', '#c19a45', '#9b7a34') + tint(80, 89, 'plus', '#4c8062', '#3a654c') + tint(95, 89, 'stop', '#4a6b9c', '#39557e') },
  { id: 'wolf', name: 'หมาป่า', sub: 'แนว Werewolf', back: village, crew: [['jobs', 'police', 38], ['chars', 'female05', 62]], front: () => '' },
  { id: 'rich', name: 'เกมเศรษฐี', sub: 'ซื้อที่ สร้างบ้าน', back: city, crew: [['jobs', 'office', 40], ['chars', 'female04', 60]], front: board },
];
const svg = (inner) => { const e = h('div'); e.innerHTML = `<svg viewBox="0 0 160 120" shape-rendering="crispEdges">${inner}</svg>`; return e; };
const poster = (g, pick) => h('button', { class: `poster ${g.ready ? 'ready' : ''}`, 'data-game': g.id, 'aria-label': `${g.name} ${g.ready ? '' : 'เร็วๆ นี้'}`.trim(), onclick: () => pick(g) },
  h('div', { class: `art ${g.id}`, 'aria-hidden': 'true' }, svg(g.back()), h('div', { class: 'crew' }, g.crew.map(([k, n, x]) => h('img', { style: `left:${x}%`, src: (k === 'jobs' ? jobs : chars)[n], alt: '' }))), svg(g.front())),
  h('div', { class: 'plate' }, h('b', null, g.name), h('small', null, g.sub), g.ready ? null : h('em', null, 'เร็วๆ นี้')));
// คนประจำเคาน์เตอร์: ชั้นวางของรางวัลด้านหลัง กองชิปบนโต๊ะ
const chip = (x, y, n, c, d) => Array.from({ length: n }, (_, i) => r(x, y - i * 3, 11, 4, K) + r(x + 1, y + 1 - i * 3, 9, 2, c) + r(x + 3, y + 1 - i * 3, 1, 2, d) + r(x + 7, y + 1 - i * 3, 1, 2, d)).join('');
const cashier = () => h('div', { class: 'art' }, svg(r(0, 0, 160, 120, '#3b2c33') + [18, 42].map((y) => r(0, y, 160, 5, K) + r(0, y + 1, 160, 3, '#8a5a3c')).join('')
  + [[44, '#a8484c'], [58, '#4a6b9c'], [72, '#c19a45'], [86, '#4c8062'], [100, '#7d5a94']].map(([x, c], i) => r(x, 30, 12, 12, K) + r(x + 1, 31, 10, 11, c) + r(x + 5, 31, 2, 11, '#f6ecd9') + r(x + 1, 35, 10, 2, '#f6ecd9') + (i % 2 ? r(x + 1, 6, 10, 12, K) + r(x + 2, 7, 8, 11, '#e6bd5c') + r(x + 4, 9, 4, 4, '#a87a2c') : r(x, 9, 12, 9, K) + r(x + 1, 10, 10, 8, '#5b6f94'))).join('')),
  h('div', { class: 'crew' }, h('img', { style: 'left:50%', src: jobs.office, alt: '' })),
  svg(r(0, 86, 160, 34, K) + r(0, 87, 160, 5, '#a06a45') + r(0, 93, 160, 27, '#6b4330') + [20, 60, 100, 140].map((x) => r(x, 97, 1, 23, '#54331f')).join('') + chip(46, 84, 5, '#a8484c', '#f6ecd9') + chip(58, 86, 3, '#4a6b9c', '#f6ecd9') + chip(92, 86, 4, '#4c8062', '#f6ecd9') + chip(104, 85, 6, '#c19a45', '#f6ecd9')));
// ป้ายเข้าเคาน์เตอร์เหนือโปสเตอร์เกม: คนที่ไม่รู้ว่าปุ่มยอดชิปกดได้จะเห็นป้ายนี้แทน
const deskSign = (go) => h('button', { class: 'desksign', onclick: go }, cashier(),
  h('span', { class: 'say' }, h('b', null, 'เคาน์เตอร์แลกชิป'), h('small', null, 'ชุดอาชีพ หลังไพ่ สีโต๊ะ เติมชิป')),
  h('span', { class: 'show', 'aria-hidden': 'true' }, ['doctor', 'fire', 'magic'].map((n) => h('img', { src: jobs[n], alt: '' }))),
  h('span', { class: 'enter' }, 'เข้าไปดู'));
module.exports = { cashier, deskSign, list: LIST, posters: (pick) => h('div', { class: 'posters' }, LIST.map((g) => poster(g, pick))), backButton: (go) => h('button', { class: 'tohome', onclick: go }, icon('back'), 'เลือกเกม') };
