// กระดานจัดอันดับ: ราชาล้อมวง (ชิปมากสุด) กับราชายาจก (ขอเติมชิปบ่อยสุด)
const h = require('./h');
const icon = require('./icons');
const { doll } = require('./profile');
const num = (v) => v.toLocaleString('en-US');
let box = null, load = null;
const SIDES = [
  { id: 'king', title: 'ราชาล้อมวง', sub: 'ชิปมากที่สุด', mark: 'crown', value: (r) => [icon('coin'), num(r.chips)], none: 'ยังไม่มีใครเล่น' },
  { id: 'beggar', title: 'ราชายาจก', sub: 'ขอเติมชิปบ่อยที่สุด', mark: 'bowl', value: (r) => `${num(r.refills)} ครั้ง`, none: 'ยังไม่มีใครขอเติมชิป' },
];
const pic = (r) => (r.job || Number.isInteger(r.av) ? doll(r.job, r.av) : icon('me'));
const who = (r) => [r.name || '?', r.me ? ' (คุณ)' : ''];
function side(s, rows) {
  const [first, ...rest] = rows;
  return h('section', { class: `rank ${s.id}` },
    h('header', null, icon(s.mark), h('div', null, h('h3', null, s.title), h('small', null, s.sub))),
    first ? h('div', { class: 'champ1' }, h('div', { class: 'seat' }, pic(first), h('span', { class: 'mark' }, icon(s.mark))), h('div', null, h('b', null, who(first)), h('span', { class: 'val' }, s.value(first)))) : h('p', { class: 'sub' }, s.none),
    rest.length ? h('ol', { start: 2 }, rest.map((r, i) => h('li', { class: r.me ? 'mine' : '' }, h('span', { class: 'no' }, String(i + 2)), h('span', { class: 'grow' }, who(r)), h('span', { class: 'val' }, s.value(r))))) : null);
}
// get() คืนอันดับที่มีตอนนี้ หรือ null ถ้ากำลังขอจากเครื่องเปิดห้อง
function open(get) { load = get; document.querySelector('.popup')?.remove(); box = h('div', { class: 'popup', role: 'dialog', 'aria-label': 'กระดานจัดอันดับ' }); document.body.append(box); refresh(); }
function refresh() {
  if (!box?.isConnected) return;
  const d = load();
  box.replaceChildren(h('div', { class: 'sheet prof ranks' },
    h('div', { class: 'row phead' }, h('h2', { class: 'grow' }, 'กระดานจัดอันดับ'), h('button', { onclick: () => { box.remove(); box = null; } }, 'ปิด')),
    d ? h('div', { class: 'two' }, SIDES.map((s) => side(s, d[s.id]))) : h('p', { class: 'sub' }, 'กำลังโหลด')));
}
module.exports = { open, refresh };
