// เคาน์เตอร์แลกชิป: สกินอาชีพ ลายหลังไพ่ สีโต๊ะ และที่เติมชิป (ยังไม่เปิด) แตะของเพื่อลองดูก่อน แล้วค่อยกดแลก
const h = require('./h');
const icon = require('./icons');
const P = require('../profile');
const { doll } = require('./profile');
const { cashier } = require('./games');
const num = (v) => v.toLocaleString('en-US');
const TABS = [['job', 'สกินอาชีพ'], ['back', 'หลังไพ่'], ['felt', 'สีโต๊ะ'], ['top', 'เติมชิป']];
let box = null, api = null, tab = 'job', look = null;

const back = (i) => h('i', { class: `cardback bk${i}` });
// ภาพของแต่ละชิ้น ใช้ทั้งในช่องเลือกและตอนลองบนเวที
const thing = (slot, i) => (slot === 'job' ? doll(i, api.av())
  : slot === 'back' ? h('div', { class: 'fanned' }, back(i), back(i))
  : h('div', { class: `swatch ft${i}` }, back(api.get().eq.back)));

function open(a, at = 'job') { api = a; tab = at; look = null; document.querySelector('.popup')?.remove(); box = h('div', { class: 'popup', role: 'dialog', 'aria-label': 'เคาน์เตอร์แลกชิป' }); document.body.append(box); refresh(); }
function close() { box?.remove(); box = null; }
function refresh() {
  if (!box?.isConnected) return;
  const p = api.get(), scroll = box.querySelector('.pbody')?.scrollTop || 0;
  box.replaceChildren(h('div', { class: 'sheet prof counter' },
    h('div', { class: 'row phead' }, TABS.map(([k, t]) => h('button', { 'aria-pressed': tab === k, onclick: () => { tab = k; look = null; box.querySelector('.pbody').scrollTop = 0; refresh(); } }, t)),
      h('span', { class: 'grow' }), h('button', { onclick: close }, 'ปิด')),
    h('div', { class: 'pmain' },
      h('div', { class: 'pside' }, h('div', { class: `stage ${look === null ? 'desk' : ''}` }, look === null ? cashier() : thing(tab, look)),
        look === null ? null : buy(p),
        h('b', { class: 'purse' }, icon('coin'), num(p.chips))),
      h('div', { class: 'pbody' }, tab === 'top' ? top(p) : shelf(p)))));
  box.querySelector('.pbody').scrollTop = scroll;
}
function buy(p) {
  const cost = P.price(p, tab, look), short = cost > 0 && p.chips - cost < P.KEEP_CHIPS;
  const why = api.inGame() ? 'แลกได้หลังจบเกม' : short ? 'ชิปไม่พอ' : '';
  return h('button', { class: 'go buy', disabled: !!why, onclick: () => { const i = look; look = null; api.act({ a: 'wear', slot: tab, i }); refresh(); } },
    why || (cost ? `แลก ${num(cost)} ชิป` : 'รับฟรี'));
}
function shelf(p) {
  const on = look ?? p.eq[tab];
  return [h('div', { class: 'items' }, P.SHOP[tab][1].map(([name, cost], i) => (i || tab !== 'job' ? h('button', { class: 'item', 'aria-pressed': on === i,
    onclick: () => { if (P.owns(p, tab, i)) { look = null; api.act({ a: 'wear', slot: tab, i }); } else look = i; refresh(); } },
    thing(tab, i), h('span', null, name), h('small', null, p.eq[tab] === i ? 'ใช้อยู่' : P.owns(p, tab, i) ? 'มีแล้ว' : cost ? [icon('coin'), num(cost)] : 'ฟรี')) : null))),
    h('p', { class: 'sub' }, `${{ job: 'ใส่แล้วขึ้นแทนรูปของคุณบนโต๊ะ', back: 'เพื่อนเห็นลายนี้บนไพ่ในมือคุณ และกองจั่วบนจอคุณเปลี่ยนตาม', felt: 'เปลี่ยนเฉพาะบนจอของคุณ' }[tab]}`), h('p', { class: 'sub' }, `แลกแล้วต้องเหลือชิปอย่างน้อย ${num(P.KEEP_CHIPS)}`)];
}
function top(p) {
  const can = p.chips < P.KEEP_CHIPS;
  return [h('h3', null, 'ขอเติมชิป (ฟรี)'), h('p', null, `ขอได้เมื่อชิปต่ำกว่า ${num(P.KEEP_CHIPS)} จะเติมให้เป็น ${num(P.START_CHIPS)}`),
    h('div', { class: 'row' }, h('span', { class: 'grow' }, `คุณขอเติมไปแล้ว ${num(p.refills || 0)} ครั้ง`), h('button', { onclick: api.board }, 'ดูอันดับ')),
    h('button', { class: can ? 'go' : '', disabled: !can, onclick: () => { api.act({ a: 'refill' }); refresh(); } }, can ? 'ขอเติมชิป' : 'ชิปยังพอเล่น'),
    h('h3', null, 'ซื้อชิป'), h('button', { class: 'soon', disabled: true }, icon('coin'), 'เร็วๆ นี้')];
}
module.exports = { open, close, refresh };
