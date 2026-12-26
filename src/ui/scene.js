// ภาพหน้าแรก: เพื่อนล้อมโต๊ะไพ่ใต้หน้าต่างเครื่องบินตอนกลางคืน (ภาพนิ่ง ไม่กินแบต)
const h = require('./h');
const chars = require('../chars'), jobs = require('../jobs');
module.exports = function scene() {
  const r = (x, y, w, hh, c) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${c}"/>`;
  let o = r(0, 0, 160, 120, '#232840');
  for (let x = 0; x < 160; x += 20) o += r(x, 0, 1, 74, '#1d2136');
  // หน้าต่างเครื่องบิน
  for (const [x, moon] of [[12, 0], [44, 1], [76, 0], [108, 0], [140, 0]]) {
    const w = 20;
    if (x + w > 160) continue;
    o += r(x + 2, 8, w - 4, 34, '#7d88a8') + r(x, 10, w, 30, '#7d88a8') + r(x + 3, 11, w - 6, 28, '#0d1024') + r(x + 2, 13, w - 4, 24, '#0d1024');
    for (const [a, b] of [[5, 17], [13, 22], [7, 29], [12, 14]]) o += r(x + a, b, 1, 1, '#c9d2ee');
    if (moon) for (const [a, b, c] of [[9, 16, 4], [8, 17, 3], [7, 18, 3], [7, 19, 3], [7, 20, 3], [7, 21, 4], [8, 22, 7], [9, 23, 5]]) o += r(x + a, b, c, 1, '#f3e2a8');
    o += r(x + 3, 34, 9, 2, '#262d50');
  }
  // พื้นไม้
  o += r(0, 74, 160, 46, '#5a3b2a') + r(0, 74, 160, 1, '#1b1a26');
  for (let y = 83; y < 120; y += 9) o += r(0, y, 160, 1, '#4a2f21');
  // โต๊ะไพ่
  const t = r(18, 84, 124, 3, '#1b1a26') + r(14, 87, 132, 14, '#1b1a26') + r(19, 85, 122, 3, '#a06a45') + r(15, 88, 130, 10, '#2f6a58') + r(15, 98, 130, 2, '#a06a45') + r(14, 101, 132, 9, '#1b1a26') + r(16, 101, 128, 7, '#7b4e34') + r(24, 110, 6, 8, '#1b1a26') + r(130, 110, 6, 8, '#1b1a26');
  const card = (x, y, c) => r(x, y, 7, 8, '#1b1a26') + r(x + 1, y + 1, 5, 6, c === 'b' ? '#a83f46' : '#f6ecd9') + (c === 'b' ? r(x + 2, y + 2, 3, 4, '#c96a63') : r(x + 2, y + 2, 2, 2, c));
  const cards = card(70, 89, 'b') + card(79, 89, '#c0323a') + card(85, 89, '#1b1a26') + card(91, 89, '#c0323a') + card(32, 89, '#1b1a26') + card(38, 89, '#1b1a26') + card(118, 89, '#c0323a') + card(124, 89, '#c0323a')
    + r(56, 92, 6, 4, '#1b1a26') + r(57, 92, 4, 3, '#e6bd5c') + r(104, 92, 6, 4, '#1b1a26') + r(105, 92, 4, 3, '#e6bd5c');
  const svg = (inner, cls) => { const e = h('div', { class: cls }); e.innerHTML = `<svg viewBox="0 0 160 120" shape-rendering="crispEdges" preserveAspectRatio="xMidYMax slice">${inner}</svg>`; return e; };
  const who = [['jobs', 'chef', 6], ['chars', 'female01', 31], ['jobs', 'office', 41], ['chars', 'male03', 67]];
  return h('div', { class: 'scene', 'aria-hidden': 'true' }, svg(o, 'bg'), svg(o, 'bg bg2'), h('div', { class: 'crew' }, who.map(([k, n, x]) => h('img', { class: k === 'jobs' ? 'w4' : 'w3', style: `left:${x}%`, src: (k === 'jobs' ? jobs : chars)[n], alt: '' }))), svg(t + cards, 'fg'));
};
