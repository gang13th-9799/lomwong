const h = require('./h');
const face = require('./face');
const icon = require('./icons');
const fx = require('./dummy-fx');
const { isMeld, fits, points, speto } = require('../games/dummy');
const SYM = { c: '♣', d: '♦', h: '♥', s: '♠' }, FACE = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };

const RULES = [
  'เล่น 2-4 คน แจก 11 / 9 / 7 ใบตามจำนวนคน เปิดใบหัว 1 ใบ',
  'ตาของคุณ: จั่วจากกอง หรือเก็บจากกองทิ้ง แล้วลงหรือฝาก สุดท้ายทิ้ง 1 ใบ',
  'เก็บ: แตะให้ครบกอง 3 ใบขึ้นไป ทั้งใบในกองทิ้งและในมือ (มืออย่างน้อย 1 ใบ) ใบที่อยู่เหนือใบลึกสุดที่เลือกจะเข้ามือ',
  'ไพ่ขอบสีทองคือสเปโต (2♣ และ Q♠) ใบละ 50 แต้ม ไพ่ขอบสีเขียวคือไพ่หัว',
  'ลากไพ่ในมือเพื่อสลับตำแหน่ง หรือกด ♠♥ เรียงตามดอก กด 123 เรียงตามเลข',
  'ชิป: เกมเดียวจบคิดทุกตา แบบสะสมคิดเมื่อมีคนถึงเป้า ครบ 50 แต้มนับ 1K (เศษปัดทิ้ง) ทุกคู่จ่ายกันตามผลต่าง K คูณชิปต่อ 1K เป็นชิปเล่นๆ หมดแล้วเติมใหม่',
  'แต้มไพ่: สเปโต 50, A 15, 10 J Q K 10, ใบอื่น 5',
  'โดนหัก 50: ทิ้งใบที่ฝากได้, ทิ้งเต็ม (ในกองทิ้งมีครบกองกับใบนั้น), ทิ้งให้คนอื่นเก็บสเปโต, ทิ้งให้น็อค, ตีปี้หัว (ทิ้งใบที่เข้าคู่กับไพ่หัว แล้วคนอื่นใช้ใบนั้นเก็บหัวไปภายในรอบ), ตีปี้สเปโต (ทิ้งใบที่เข้าคู่กับสเปโต แล้วคนอื่นใช้ใบนั้นเก็บเกิดภายในรอบ) ได้ทั้งหัวและสเปโตพร้อมกันหัก 100 (นับเป็นตีปี้เมื่อเก็บจากกองทิ้งอย่างน้อย 2 ใบ)',
  'เกิด: ตอง โฟร์ หรือเรียงดอกเดียวกัน 3 ใบขึ้นไป (A สูงสุด) เกิดแล้วจึงฝากได้',
  'น็อค: ลงจนเหลือใบเดียวแล้วทิ้ง ได้ +50 น็อคมืด (ไม่เคยเกิดก่อนตานี้) x2 น็อคสี (ไพ่ที่ลงดอกเดียวกันหมด) x2',
  'แต้ม: 2-9 = 5, 10-K = 10, A = 15, 2♣ และ Q♠ (สเปโต) = 50, ได้ใบหัว +50',
  'แต้มรอบ = ไพ่ที่ลง ลบ ไพ่ในมือ คนไม่เกิดโดนลบ x2',
  'ปรับ 50: ทิ้งใบที่ฝากได้, ทิ้งให้คนอื่นเก็บสเปโต, ทิ้งให้คนอื่นเก็บแล้วน็อค, ตีปี้หัว, ตีปี้สเปโต',
];

function card(k, props = {}, cls = '') {
  const sp = speto(k);
  return h(props.onclick ? 'button' : 'div', {
    class: `card ${'dh'.includes(k.s) ? 'red' : ''} ${sp ? 'sp' : ''} ${k.head ? 'hd' : ''} ${cls}`,
    'data-id': k.id, 'aria-label': `${FACE[k.r] || k.r}${SYM[k.s]}`, title: [sp && 'สเปโต', k.head && 'ไพ่หัว'].filter(Boolean).join(' ') || null, ...props,
  }, h('span', null, String(FACE[k.r] || k.r)), h('span', null, SYM[k.s]));
}

const ui = { sel: new Set(), pile: new Set(), turn: null, shown: new Set(), mine: false, order: {}, drag: null, dropped: 0, endDrag: null, had: {}, logged: {}, fresh: {}, freshAt: 0 };

// ลำดับไพ่ในมือ: จำที่จัดไว้ล่าสุด ใบที่เข้ามือใหม่ต่อท้ายขวาสุดเสมอ แจกตาใหม่จึงเริ่มเรียงใหม่
function arranged(hand, who, log) {
  const again = !(log.length >= ui.logged[who]);
  ui.logged[who] = log.length;
  const kept = again ? [] : ui.order[who].filter((id) => hand.some((k) => k.id === id));
  ui.order[who] = [...kept, ...hand.map((k) => k.id).filter((id) => !kept.includes(id))];
  return ui.order[who].map((id) => hand.find((k) => k.id === id));
}
// ปุ่มเรียงอัตโนมัติ: ดอกสลับดำแดงให้แยกง่าย
const BY_SUIT = { c: 0, d: 1, s: 2, h: 3 };
const SORTS = [
  ['♠♥', 'เรียงตามดอก', (a, b) => BY_SUIT[a.s] - BY_SUIT[b.s] || a.r - b.r],
  ['123', 'เรียงตามเลข', (a, b) => a.r - b.r || BY_SUIT[a.s] - BY_SUIT[b.s]],
];
// ลากเกิน 12px คือย้ายไพ่ ไม่ใช่เลือก ฟังที่ window เพราะจออาจวาดใหม่ระหว่างลาก
function startDrag(e, id, ids, who, redraw) {
  const x = e.clientX, y = e.clientY;
  // จอสัมผัสจะผูกนิ้วไว้กับไพ่ใบเดิม ถ้าไพ่ถูกวาดใหม่ระหว่างนั้น จังหวะยกนิ้วจะหาย จึงปล่อยการผูกก่อน
  e.target.releasePointerCapture?.(e.pointerId);
  ui.endDrag?.();
  let moved = false, changed = false;
  const move = (ev) => {
    if (ev.pointerId !== e.pointerId || (!moved && Math.hypot(ev.clientX - x, ev.clientY - y) < 16)) return;
    moved = true;
    const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.hand .card')?.dataset.id;
    if (!over || over === id) return;
    const order = (ui.order[who] ||= [...ids]);
    for (const k of ids) if (!order.includes(k)) order.push(k);
    const to = order.indexOf(over);
    order.splice(order.indexOf(id), 1);
    order.splice(to, 0, id);
    ui.drag = id;
    changed = true;
    redraw();
  };
  const end = (ev) => {
    if (ev && ev.pointerId !== e.pointerId) return;
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
    ui.endDrag = null;
    // นิ้วสั่นโดยไม่ได้ย้ายที่ ยังนับเป็นการแตะเลือกตามปกติ
    if (changed) { ui.drag = null; ui.dropped = Date.now(); redraw(); }
  };
  ui.endDrag = () => end(); // เริ่มลากครั้งใหม่ ให้เก็บของเก่าที่อาจค้างก่อน
  addEventListener('pointermove', move);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
}
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
const { play, card: cardSound } = require('./sound.js');
// เสียงไพ่ตามบันทึกที่เพิ่มมา (ได้ยินของทุกคน) เข้ามากลางเกมหรือหลุดไปนานไม่ไล่เล่นของเก่า คืนเวลาที่เสียงจะจบ
const SOUNDS = [['จั่ว', 'draw', 0.25], ['เก็บ', 'take', 0.55], ['ลง ', 'lay', 0.35], ['ฝาก', 'put', 0.2], ['ทิ้ง', 'drop', 0.25]];
function hear(log, silent) {
  const from = ui.heard;
  ui.heard = log.length;
  if (silent || from === undefined || log.length <= from || log.length - from > 6) return 0;
  let wait = 0;
  for (const e of log.slice(from)) {
    const s = SOUNDS.find(([word]) => e.text.startsWith(word));
    if (s) { cardSound(s[1], wait); wait += s[2]; }
  }
  return wait;
}
// ใบที่จั่วจากกองในตานี้: ใช้บันทึกเป็นหลัก จบตาหรือเก็บจากกองทิ้งจึงไม่มีลูกศรค้าง
function arrivals(g, me) {
  const now = g.hand.map((k) => k.id), old = ui.had[me], last = g.log.at(-1);
  ui.had[me] = now;
  const drew = g.mine && g.phase === 'act' && last?.id === me && g.log.some((e) => e.t === last.t && e.id === me && e.text === 'จั่วจากกอง');
  const added = drew && old ? now.filter((id) => !old.includes(id)) : [];
  if (added.length) { ui.fresh[me] = new Set(added); ui.freshAt = Date.now(); }
  else if (!drew || !ui.fresh[me]) ui.fresh[me] = new Set();
  return ui.fresh[me];
}
// บันทึกการเล่น: ตาล่าสุดอยู่บนสุด
function history(log, who) {
  document.querySelector('.popup')?.remove();
  const turns = [];
  for (const e of log) {
    if (turns.at(-1)?.t !== e.t) turns.push({ t: e.t, list: [] });
    turns.at(-1).list.push(e);
  }
  const box = h('div', { class: 'popup', role: 'dialog', 'aria-label': 'บันทึกการเล่น', onclick: (e) => e.target === box && box.remove() },
    h('div', { class: 'sheet' },
      h('div', { class: 'row' }, h('h2', { class: 'grow' }, 'บันทึกการเล่น'), h('button', { onclick: () => box.remove() }, 'ปิด')),
      turns.length ? turns.reverse().map((x) => h('div', { class: 'turnlog' }, h('h3', null, `ตาที่ ${x.t}`), x.list.map((e) => h('p', null, h('b', null, who(e.id)), ` ${e.text}`))))
        : h('p', { class: 'sub' }, 'ยังไม่มีใครเล่น')));
  document.body.append(box);
}
// ป้ายเตือนโดนหักคะแนน: ลอยอยู่นอก #app จอจะวาดใหม่กี่ครั้งก็ไม่หาย แตะเพื่อปิด
function warn(list, who, keep) {
  document.querySelector('.alarm')?.remove();
  const box = h('div', { class: 'alarm', role: 'alert', onclick: () => box.remove() },
    h('div', null, list.map((a) => [h('b', null, `${who(a.id)} โดนหัก ${a.points} แต้ม`), h('span', null, a.why)]), h('small', null, 'แตะเพื่อปิด')));
  document.body.append(box);
  if (!keep) setTimeout(() => box.remove(), 5000);
  buzz([200, 100, 200]);
}

// กองทิ้งซ้อนเหลื่อมกันชิดซ้ายเหมือนกองที่ผู้เล่นลง ขึ้นแถวใหม่เมื่อเต็ม ที่ไม่พอจึงย่อไพ่ [ส่วนที่ทับ, ขนาด]
const SPREAD = [[0.3], [0.3, 'small'], [0.4, 'small']];
function fitPile() {
  const felt = document.querySelector('.felt'), box = felt?.querySelector('.center .cards'), one = box?.firstElementChild;
  if (!one) return;
  // สองมุมฝั่งเดียวกันแบ่งความสูงกันเองได้ (free) จึงต้องเช็กว่าไม่ชนกัน
  const edge = (c) => felt.querySelector(`.corner.${c}`)?.getBoundingClientRect();
  const clash = () => Math.max(0, ...[['tl', 'bl'], ['tr', 'br']].map(([a, b]) => (edge(a) && edge(b) ? edge(a).bottom - edge(b).top : 0)));
  const lay = ([over, small]) => {
    box.classList.toggle('small', !!small);
    box.style.setProperty('--g', `${-Math.round(one.offsetWidth * over)}px`);
    return Math.max(felt.scrollHeight - felt.clientHeight, clash());
  };
  // รอบสอง: กองที่ลงแล้วเยอะจนมุมล้นโต๊ะ จึงย่อไพ่ที่ลงด้วย
  let best = null, least = Infinity;
  for (const [tight, free] of [[false, true], [true, true], [true, false]]) {
    felt.classList.toggle('tight', tight);
    felt.classList.toggle('free', free);
    best = null; least = Infinity;
    for (const s of SPREAD) {
      const spill = lay(s);
      if (spill < least) { best = s; least = spill; }
      if (spill <= 0) return;
    }
  }
  lay(best);
}
if (typeof window !== 'undefined') window.addEventListener('resize', fitPile);

function render(st, send, redraw) {
  const g = st.game, name = (id) => st.players.find((p) => p.id === id)?.name || '?';
  const key = `${g.turn}-${st.me}`;
  if (ui.turn !== key) { ui.turn = key; ui.sel.clear(); ui.pile.clear(); }
  const hand = new Set(g.hand.map((k) => k.id));
  for (const id of ui.sel) if (!hand.has(id)) ui.sel.delete(id);
  for (const id of ui.pile) if (!g.pile.some((k) => k.id === id)) ui.pile.delete(id);
  const fresh = (g.alerts || []).filter((a) => !ui.shown.has(a.n));

  // เสียงเตือนเมื่อเปลี่ยนตา และตอนจบตา (ฉลองบนโต๊ะก่อน กด "จบเกม" จึงไปหน้าสรุป)
  const over = g.phase === 'end', added = arrivals(g, st.me);
  // ภาพเคลื่อนไหวเล่นเสียงไพ่ให้ตรงจังหวะเอง ปิดภาพไว้ (หรือเข้ามากลางเกม) จึงใช้เสียงอย่างเดียว
  const shown = fx.play({ code: st.code, me: st.me, log: g.log, seats: g.seats, counts: g.counts, melds: g.melds, drag: !!ui.drag, name: (id) => (id === st.me ? 'คุณ' : name(id)), color: (id) => st.players.find((p) => p.id === id)?.color ?? 0, back: (id) => st.players.find((p) => p.id === id)?.back || 0 });
  const heard = hear(g.log, shown !== null), wait = shown === null ? heard : shown / 1000;
  const after = (f) => (shown ? setTimeout(f, shown) : f());
  if (fresh.length) { fresh.forEach((a) => ui.shown.add(a.n)); after(() => document.querySelector('.felt') && warn(fresh, name, over)); }
  if (!over) { ui.done = false; ui.paid = false; ui.cheered = false; if (ui.last !== g.turn) { const tune = g.mine ? 'mine' : 'turn'; shown ? after(() => play(tune)) : play(tune, wait); } }
  else if (!ui.cheered) { ui.cheered = true; shown ? setTimeout(() => play(g.result.knocker ? 'win' : 'turn'), Math.max(0, fx.knockAt)) : play(g.result.knocker ? 'win' : 'turn', wait); }
  ui.last = over ? null : g.turn;
  const picked = g.hand.filter((k) => ui.sel.has(k.id));
  const act = (m) => { ui.sel.clear(); ui.pile.clear(); send(m); };
  const chosen = g.pile.filter((k) => ui.pile.has(k.id));

  // ที่นั่งเรียงตามลำดับตา โดยเริ่มจากคนถัดจากเรา
  const at = g.seats.indexOf(st.me);
  const others = at < 0 ? g.seats : [...g.seats.slice(at + 1), ...g.seats.slice(0, at)];
  const clock = () => (st.deadline ? h('span', { class: 'clock', 'data-end': st.deadline, 'data-total': st.total, 'data-mine': g.mine ? '1' : false }, String(Math.max(0, Math.ceil((st.deadline - Date.now()) / 1000)))) : null);
  // กรอบผู้เล่น: รูปซ้าย ชื่อบรรทัดบน ชิป แต้ม และจำนวนไพ่บรรทัดล่าง
  const chair = (id) => {
    const p = st.players.find((x) => x.id === id), turn = g.turn === id;
    const laid = g.melds.flatMap((m) => m.cards).filter((k) => k.by === id);
    const down = laid.reduce((t, k) => t + points(k), 0) + (laid.some((k) => k.head) ? 50 : 0);
    const row = innerHeight <= 520 && innerWidth > 480 ? 14 : 8; // จอเตี้ยเรียงแถวเดียว จอสูงแบ่งสองแถวให้อ่านง่าย
    const left = over ? [...(g.reveal?.[id] || [])].sort(SORTS[0][2]) : [];
    return h('div', { 'data-seat': id, class: `chair c${p?.color ?? 0} ${turn && !over ? 'turn' : ''} ${over && g.result.knocker === id ? 'champ' : ''}` },
      h('div', { class: 'pic' }, h('div', { class: 'face' }, face(p?.av, p?.job)), turn && !over ? clock() : null),
      h('div', { class: 'info' },
        h('div', { class: 'who' }, h('b', null, name(id))),
        h('div', { class: 'stats' },
          over ? null : h('small', null, `${p?.score ?? 0}${g.target ? `/${g.target}` : ''} แต้ม`),
                    g.born.includes(id) ? h('small', { class: 'born' }, `ลง ${down}`) : null,
          g.fined?.[id] ? h('small', { class: 'fined' }, `-${g.fined[id]}`) : null,
          left.length ? h('small', { class: 'inhand' }, `ในมือ -${g.result.rows.find((r) => r.id === id)?.hand ?? 0}`) : null,
          p && !p.online ? h('small', null, '(หลุด)') : null),
        // ไพ่ในมือของคนอื่น: หลังไพ่หนึ่งใบต่อไพ่หนึ่งใบ
        // จบตา: หงายไพ่ที่เหลือให้ทุกคนดูก่อนกดจบเกม (ของเราหงายอยู่ด้านล่างแล้ว)
        id === st.me ? null : over ? (left.length ? h('div', { class: 'held', role: 'group', 'aria-label': `ไพ่ในมือ ${name(id)}` }, (left.length > row ? [left.slice(0, Math.ceil(left.length / 2)), left.slice(Math.ceil(left.length / 2))] : [left]).map((l) => h('div', { class: 'line' }, l.map((k) => h('i', null, card(k)))))) : null) : h('div', { class: `backs bk${p?.back || 0}`, role: 'img', 'aria-label': `${g.counts[id]} ใบ` }, Array.from({ length: g.counts[id] }, () => h('i')))));
  };
  const rim = h('div', { class: `rim n${others.length}` }, others.map(chair));

  if (over && ui.done) {
    if (!ui.paid) { ui.paid = true; fx.pay(); }
    return [h('div', { class: 'result' }, rim, h('p', { class: 'note' }, `${g.note} (1K = 50 แต้ม = ${g.result.rate.toLocaleString('en-US')} ชิป)`),
      h('p', { class: 'note' }, !g.result.target ? 'เกมเดียวจบ' : g.result.matchOver ? `ครบ ${g.result.target} แต้ม คิดชิปแล้ว` : `สะสมให้ครบ ${g.result.target} แต้ม แล้วค่อยคิดชิป`),
      h('table', null, h('tr', null, ['ผู้เล่น', 'ลง', 'ในมือ', 'ปรับ', 'รวม', ...(g.result.target ? ['สะสม'] : []), 'K', 'ชิป'].map((t) => h('th', null, t))),
        g.result.rows.map((r) => [h('tr', null, h('td', null, h('span', { class: 'mini' }, face(...((p) => [p?.av, p?.job])(st.players.find((p) => p.id === r.id)))), ` ${name(r.id)}`), h('td', null, String(r.table)), h('td', null, `-${r.hand}`), h('td', null, `-${r.fine}`), h('td', null, h('b', null, String(r.total))), g.result.target ? h('td', null, h('b', null, String(r.score))) : null,
          h('td', null, `${r.k}K`),
          h('td', null, r.chips === null || r.chips === undefined ? '-' : h('b', { class: r.chips < 0 ? 'lose' : 'win' }, `${r.chips > 0 ? '+' : ''}${r.chips.toLocaleString('en-US')}`))),
          r.tags.length ? h('tr', null, h('td', { colspan: 8 }, h('small', null, r.tags.join(', ')))) : null])),
      st.me === st.host ? h('button', { class: 'go', onclick: () => send({ t: 'next' }) }, g.result.matchOver ? 'เริ่มรอบใหม่' : 'แจกตาใหม่') : h('p', { class: 'sub' }, 'รอหัวห้องแจกตาใหม่'))];
  }

  const canLay = g.mine && g.phase === 'act' && g.born.includes(st.me) && picked.length === 1;
  // สี่มุมโต๊ะ: เราอยู่ล่างซ้าย คนถัดไปวนตามเข็ม ไพ่ที่ลงวางข้างตัวเจ้าของ (ใบที่ฝากอยู่หน้าคนฝาก)
  const order = at < 0 ? g.seats : [st.me, ...others];
  const spots = order.length === 2 ? ['bl', 'tr'] : ['bl', 'tl', 'tr', 'br'];
  const corners = order.map((id, i) => {
    const color = st.players.find((p) => p.id === id)?.color ?? 0;
    // ไพ่ที่ฝากต่อแถวในกองเดิม สีขอบบอกว่าเป็นไพ่ของใคร
    const groups = g.melds.filter((m) => m.owner === id);
    return h('div', { class: `corner ${spots[i]}` },
      // กล่องข้อมูลชิดมุมโต๊ะ (CSS ดันมุมล่างลงล่าง มุมขวาไปทางขวา)
      chair(id),
      h('div', { class: 'melds' }, groups.map((m) => {
        const can = canLay && fits(m, picked[0]);
        return h('div', { class: `meld ${can ? 'can' : ''}`, role: can ? 'button' : false, tabindex: can ? 0 : false,
          onclick: () => can && act({ t: 'lay', id: picked[0].id, meld: m.n }) },
        h('div', { class: 'fan' }, m.cards.map((k) => card(k, {}, `own${st.players.find((p) => p.id === k.by)?.color ?? 0}`))));
      })));
  });

  const pile = h('div', { class: 'center' },
    h('button', { class: `stock bk${st.players.find((p) => p.id === st.me)?.back || 0}`, disabled: !(g.mine && g.phase === 'draw'), onclick: () => act({ t: 'draw' }), 'aria-label': 'จั่วจากกอง' }, String(g.stock)),
    h('div', { class: 'cards' }, g.pile.map((k) => card(k, g.mine && g.phase === 'draw'
      ? { 'aria-pressed': ui.pile.has(k.id), onclick: () => { ui.pile.has(k.id) ? ui.pile.delete(k.id) : ui.pile.add(k.id); redraw(); } } : {}, ui.pile.has(k.id) ? 'sel' : ''))));

  const held = arranged(g.hand, st.me, g.log);
  const mine = h('div', { class: 'cards hand' }, held.map((k) => card(k, {
    'data-id': k.id,
    onpointerdown: (e) => startDrag(e, k.id, held.map((c) => c.id), st.me, redraw),
    onclick: () => { if (Date.now() - ui.dropped < 300) return; ui.sel.has(k.id) ? ui.sel.delete(k.id) : ui.sel.add(k.id); redraw(); },
    'aria-pressed': ui.sel.has(k.id),
  }, `${ui.sel.has(k.id) ? 'sel' : ''} ${ui.drag === k.id ? 'drag' : ''} ${added.has(k.id) ? `new ${Date.now() - ui.freshAt < 100 ? 'in' : ''}` : ''}`)));
  const sorts = h('div', { class: 'sorts' }, SORTS.map(([icon, label, by]) => h('button', { 'aria-label': label, title: label,
    onclick: () => { ui.order[st.me] = [...g.hand].sort(by).map((k) => k.id); redraw(); } }, icon)));

  let buttons = [];
  if (g.mine && g.phase === 'draw') {
    const ready = chosen.length > 0 && picked.length > 0 && isMeld([...chosen, ...picked]);
    buttons = [h('button', { class: 'go grow', onclick: () => act({ t: 'draw' }) }, 'จั่ว'),
      h('button', { class: `grow ${ready ? 'go' : ''}`, disabled: !ready,
        onclick: () => act({ t: 'take', ids: [...ui.pile], use: [...ui.sel] }) }, 'เก็บ')];
  } else if (g.mine) {
    buttons = [h('button', { class: 'grow', disabled: !isMeld(picked) || picked.length >= g.hand.length, onclick: () => act({ t: 'meld', ids: [...ui.sel] }) }, 'ลงไพ่'),
      h('button', { class: 'go grow', disabled: picked.length !== 1, onclick: () => act({ t: 'discard', id: picked[0].id }) }, g.hand.length === 1 ? 'น็อค!' : 'ทิ้ง')];
  }

  // ปุ่มทั้งหมดอยู่กลางโต๊ะ ใต้กองทิ้ง
  const won = over && g.result.knocker, champ = won && st.players.find((p) => p.id === won);
  const hud = over ? h('div', { class: 'hud' }, h('div', { class: 'party', role: 'status' },
    won ? [h('div', { class: `c${champ?.color ?? 0}` }, h('span', { class: 'face' }, face(champ?.av, champ?.job))),
      h('h2', null, 'ยินดีด้วย ', h('span', null, won === st.me ? 'คุณน็อค!' : `${champ?.name || '?'} น็อค!`))]
      : h('h2', null, 'ไพ่กองจั่วหมด จบตา'),
    h('button', { class: 'go', onclick: () => { ui.done = true; redraw(); } }, 'จบเกม'))) : h('div', { class: 'hud' },
    g.hand.length ? h('div', { class: 'row actions' }, buttons) : h('p', { class: 'sub' }, 'คุณกำลังดูโต๊ะนี้ รอตาหน้า'));
  queueMicrotask(fitPile); // หลังวางลงจอแล้ว ก่อนจอวาดจริง
  return [h('div', { class: `felt corners ft${st.prof?.eq.felt || 0} ${g.mine ? 'myturn' : ''} ${over ? 'over' : ''}` }, corners, h('div', { class: 'mid' }, pile, hud)),
    g.hand.length ? h('section', { class: 'me' }, mine, sorts) : null];
}

// ข้อความสรุปเงื่อนไขโต๊ะ บนแถบด้านบน
const info = (st) => `1K = ${st.settings.rate.toLocaleString('en-US')} ชิป, ${st.settings.target ? `สะสม ${st.settings.target}` : 'เกมเดียวจบ'}`;

// ไอคอนดูบันทึก วางข้าง "กติกา"
const logIcon = (st) => h('button', { class: 'logbtn', 'aria-label': 'บันทึกการเล่น', title: 'บันทึกการเล่น',
  onclick: () => history(st.game.log || [], (id) => st.players.find((p) => p.id === id)?.name || '?') }, icon('log'));

module.exports = { kit: { ui, arranged, startDrag, hear, history, buzz }, name: 'ดัมมี่', rules: RULES, render, logIcon, info, options: { seconds: ['เวลาต่อตา', { 30: '30 วิ', 60: '60 วิ', 90: '90 วิ', 0: 'ไม่จับเวลา' }], rate: ['1K (50 แต้ม) =', { 500: '500', 100: '100', 1000: '1,000', 5000: '5,000' }],
  target: ['แบบเล่น', { 0: 'เกมเดียวจบ', 500: 'สะสม 500', 1000: 'สะสม 1000' }] } };
