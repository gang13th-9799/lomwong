// โต๊ะไพ่สี: ธีมเดียวกับดัมมี่ เรานั่งล่างซ้าย คนอื่นเรียงตามเข็มรอบโต๊ะ (2-10 คน)
const h = require('./h');
const face = require('./face');
const icon = require('./icons');
const { kit: { ui: hands, arranged, startDrag, hear, history, buzz } } = require('./dummy');
const { COLOR_NAME } = require('../games/cards');
const { play } = require('./sound.js');
const fx = require('./cards-fx');

const RULES = [
  'เล่น 2-10 คน แจกคนละ 7 ใบ ใครไพ่หมดมือก่อนชนะตานั้น',
  'ตาของคุณ: ลง 1 ใบที่สีตรง หรือเลข/สัญลักษณ์ตรงกับใบกลาง ไพ่เปลี่ยนสีลงได้เสมอ',
  'ไม่ลงก็จั่ว 1 ใบ ใบที่เพิ่งจั่วถ้าลงได้ จะลงเลยหรือเก็บไว้ก็ได้',
  'ข้าม: คนถัดไปเสียตา กลับทิศ: เปลี่ยนทิศ (เล่น 2 คนเท่ากับข้าม)',
  '+2 และ +4: คนถัดไปจั่วแล้วเสียตา +4 ลงได้ทุกเมื่อ ไม่มีการท้า',
  'ถ้าห้องตั้งว่าซ้อนได้: โดน +2 ลง +2 ต่อได้ โดน +4 ลง +4 ต่อได้',
  'ลงจนเหลือใบเดียว ต้องกด "ใบเดียว!" (กดก่อนลงก็ได้) ถ้าลืมแล้วถูกกด "จับ" ก่อนคนถัดไปเล่น ต้องจั่ว 2 ใบ',
  'แต้ม: คนชนะได้แต้มจากไพ่ที่เหลือของทุกคน เลขตามหน้าไพ่ ข้าม/กลับทิศ/+2 = 20 เปลี่ยนสี/+4 = 50 แบบสะสมเล่นจนมีคนถึง 500',
  'ใบสุดท้ายเป็น +2 หรือ +4 คนถัดไปต้องจั่วก่อนนับแต้ม',
  'โบนัส: คนชนะ +50 ที่สอง (ไพ่เหลือแต้มน้อยสุด) +20 ได้ทั้งแต้มและลดแต้มที่ใช้คิดชิป',
  'ชิป: แต้มในมือหักโบนัส ทุก 50 แต้ม = 1 หน่วย (เศษปัดทิ้ง คนชนะตาเดียว = -1) จ่ายกันทุกคู่ตามส่วนต่างหน่วย',
  'แบบสะสม 500 รวมแต้มในมือทุกตา แล้วคิดชิปครั้งเดียวตอนจบรอบ',
  'ลากไพ่ในมือเพื่อสลับตำแหน่ง หรือกดปุ่มเรียงตามสี / ตามเลข',
];
const COLORS = ['r', 'y', 'g', 'b'];
const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ART = {
  skip: svg('<circle cx="12" cy="12" r="8.5"/><path d="M6 18 18 6"/>'),
  rev: svg('<path d="M4 9h15M14 4l5 5-5 5"/><path d="M20 17H5M9 13l-4 4 4 4"/>'),
  wild: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#c4585c" d="M3 3h9v9H3z"/><path fill="#d0a63e" d="M12 3h9v9h-9z"/><path fill="#5a9a74" d="M12 12h9v9h-9z"/><path fill="#5a82b8" d="M3 12h9v9H3z"/></svg>',
};
const spoken = (k) => `${COLOR_NAME[k.c] || ''}${{ skip: ' ข้าม', rev: ' กลับทิศ', wild: 'เปลี่ยนสี' }[k.v] || ` ${k.v}`}`.trim();

// หน้าไพ่แบบพิกเซล (Gang เลือก 25 ธ.ค. 2026): ขอบบาก ลายตาราง สัญลักษณ์กลางใหญ่มีเงา ไม่มีเลขมุม (Gang) ไพ่ซ้อนกันให้เลขกลางเลื่อนไปซีกซ้ายที่ยังเห็น
const INK = '#1b1a26', CREAM = '#f6ecd9';
const SHADE = { r: ['#b04a50', '#7d2c36'], y: ['#b98b2c', '#85601a'], g: ['#44805f', '#2a5540'], b: ['#4a6e9e', '#2d4670'], w: ['#3a3650', '#1d1b2c'] };
const QUARTERS = ['r', 'y', 'g', 'b'].map((c, i) => `<path transform="rotate(${i * 90} 50 50)" d="M50 50V10A40 40 0 0 1 90 50Z" fill="${SHADE[c][0]}" stroke="${CREAM}" stroke-width="1.5"/>`).join('');
const stepped = (i, fill) => `<path fill="${fill}" d="M${i + 8} ${i}H${92 - i}v4h4v4h4V${132 - i}h-4v4h-4v4H${i + 8}v-4h-4v-4h-4V${i + 8}h4v-4h4Z"/>`;
let checks = '';
for (let y = 0; y < 20; y++) for (let x = y % 2; x < 13; x += 2) checks += `M${10 + x * 6} ${10 + y * 6}h${Math.min(6, 80 - x * 6)}v6h${-Math.min(6, 80 - x * 6)}z`;
const word = (t, x, y, size, fill, edge, cls = '') => `<text class="${cls}" x="${x}" y="${y}" text-anchor="middle" style="font-size:${size}px;font-weight:700" fill="${fill}" stroke="${edge}" stroke-width="6" paint-order="stroke">${t}</text>`;
function symbol(v, fill) {
  const line = (d, w) => [[INK, w + 7], [fill, w]].map(([c, n]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  if (v === 'skip') return line('M50 18a32 32 0 1 0 .1 0M28 72L72 28', 11);
  if (v === 'rev') return line('M22 36h52M60 20l18 16-18 16M78 66H26M40 50L22 66l18 16', 10);
  if (v === 'wild') return QUARTERS;
  if (v === '+4') return QUARTERS + word('+4', 50, 66, 46, fill, INK);
  return word(v, 50, v.length > 1 ? 70 : 79, v.length > 1 ? 58 : 82, fill, INK);
}
const faces = {};
function drawn(k) {
  return (faces[k.c + k.v] ||= (() => {
    const [a, b] = SHADE[k.c];
    const big = (dx, dy, fill, extra = '') => `<g transform="translate(${7 + dx} ${27 + dy}) scale(.86)" ${extra}>${symbol(k.v, fill)}</g>`;
    return `<svg viewBox="0 0 100 140" aria-hidden="true">${stepped(0, INK)}${stepped(4, CREAM)}<path fill="${a}" d="M10 10h80v120H10z"/><path fill="${b}" opacity=".35" d="${checks}"/>`
      + `<path fill="#fff" opacity=".22" d="M10 10h80v5H10z"/><path fill="#000" opacity=".3" d="M10 124h80v6H10z"/>`
      + `<g class="sym">${big(4, 5, INK, 'opacity=".5"')}${big(0, 0, CREAM)}</g></svg>`;
  })());
}

function card(k, props = {}, cls = '') {
  const el = h(props.onclick ? 'button' : 'div', { class: `card uc u${k.c} ${cls}`, 'aria-label': spoken(k), ...props });
  el.innerHTML = drawn(k);
  return el;
}

const my = { sel: null, turn: null, shown: new Set(), had: '', done: false, last: null, cheered: false };
const BY = { r: 0, y: 1, g: 2, b: 3, w: 4 };
const rank = (v) => ({ skip: 10, rev: 11, '+2': 12, wild: 13, '+4': 14 }[v] ?? Number(v));
const SORTS = [
  ['สี', 'เรียงตามสี', (a, b) => BY[a.c] - BY[b.c] || rank(a.v) - rank(b.v)],
  ['123', 'เรียงตามเลข', (a, b) => rank(a.v) - rank(b.v) || BY[a.c] - BY[b.c]],
];

// ป้ายเตือนโดนจั่ว: ใช้กล่องเดียวกับดัมมี่
function warn(list, keep) {
  document.querySelector('.alarm')?.remove();
  const box = h('div', { class: 'alarm', role: 'alert', onclick: () => box.remove() },
    h('div', null, list.map((a) => h('b', null, a.text)), h('small', null, 'แตะเพื่อปิด')));
  document.body.append(box);
  if (!keep) setTimeout(() => box.remove(), 4000);
  buzz([200, 100, 200]);
}

// ไพ่ในมือเยอะ: ซ้อนให้พอดีความกว้าง ไม่ต้องเลื่อน (ค่าไพ่ชิดซ้ายจึงยังอ่านได้)
function fitHand() {
  const box = document.querySelector('.uhand'), cards = box?.children;
  if (!cards?.length) return;
  box.classList.remove('lap');
  box.style.removeProperty('--g');
  if (box.scrollWidth <= box.clientWidth + 1) return;
  box.classList.add('lap');
  const w = cards[0].offsetWidth, n = cards.length;
  box.style.setProperty('--g', `${-Math.ceil(w - (box.clientWidth - 12 - w) / (n - 1))}px`);
}
if (typeof window !== 'undefined') window.addEventListener('resize', fitHand);

function render(st, send, redraw) {
  const g = st.game, me = st.me, who = `u${me}`;
  const player = (id) => st.players.find((p) => p.id === id);
  const name = (id) => player(id)?.name || '?';
  const key = `${g.turn}-${me}-${g.log.length}`;
  if (my.turn !== key) { my.turn = key; my.sel = null; }
  if (!g.hand.some((k) => k.id === my.sel)) my.sel = null;
  const over = g.phase === 'end';
  const news = g.alerts.filter((a) => !my.shown.has(`${st.code}-${a.n}-${a.text}`));
  if (news.length) { news.forEach((a) => my.shown.add(`${st.code}-${a.n}-${a.text}`)); if (!over) setTimeout(() => warn(news), g.pace); } // รอให้ภาพเคลื่อนไหวจบก่อนค่อยเตือน
  const wait = hear(g.log);
  if (!over) { my.done = false; my.cheered = false; if (my.last !== g.turn) play(g.mine ? 'mine' : 'turn', wait); }
  else if (!my.cheered) { my.cheered = true; play('win', wait); }
  my.last = over ? null : g.turn;
  const act = (m) => { my.sel = null; send(m); };

  const at = g.seats.indexOf(me);
  const others = at < 0 ? g.seats : [...g.seats.slice(at + 1), ...g.seats.slice(0, at)];
  const clock = () => (st.deadline ? h('span', { class: 'clock', 'data-end': st.deadline, 'data-total': st.total, 'data-mine': g.mine ? '1' : false }, String(Math.max(0, Math.ceil((st.deadline - Date.now()) / 1000)))) : null);
  const chair = (id, side) => {
    const p = player(id), turn = g.turn === id && !over;
    const left = over && id !== me ? [...(g.reveal?.[id] || [])].sort(SORTS[0][2]) : [];
    return h('div', { class: `corner ${side}`, 'data-seat': id }, h('div', { class: `chair c${p?.color ?? 0} ${turn ? 'turn' : ''} ${over && g.result.winner === id ? 'champ' : ''}` },
      h('div', { class: 'pic' }, h('div', { class: 'face' }, face(p?.av, p?.job)), turn ? clock() : null),
      h('div', { class: 'info' },
        h('div', { class: 'who' }, h('b', null, name(id))),
        h('div', { class: 'stats' },
          over ? null : h('small', null, `${p?.score ?? 0}${g.target ? `/${g.target}` : ''} แต้ม`),
          g.risk === id ? h('small', { class: 'fined' }, 'ลืมประกาศ?') : g.counts[id] === 1 ? h('small', { class: 'born' }, 'ใบเดียว!') : null,
          p && !p.online ? h('small', null, '(หลุด)') : null),
        id === me ? null : over ? h('div', { class: 'uleft', role: 'group', 'aria-label': `ไพ่ในมือ ${name(id)}` }, left.map((k) => card(k)))
          : h('div', { class: `backs bk${p?.back || 0}`, role: 'img', 'aria-label': `${g.counts[id]} ใบ` }, Array.from({ length: g.counts[id] }, () => h('i'))))));
  };
  // แบ่งที่นั่ง: ซ้ายล่างขึ้นบน แล้วแถวบนซ้ายไปขวา แล้วขวาบนลงล่าง
  const n = others.length, sideN = n < 2 ? 0 : n <= 5 ? 1 : 2;
  const L = others.slice(0, sideN), T = others.slice(sideN, n - sideN), R = others.slice(n - sideN);
  const column = (cls, list) => h('div', { class: cls }, list);
  const seats = [
    column('uside uleftside', [[...L].reverse().map((id) => chair(id, 'tl')), at < 0 ? null : chair(me, 'bl')]),
    column('utop', T.map((id, i) => chair(id, i >= Math.ceil(T.length / 2) ? 'tr' : 'tl'))),
    column('uside urightside', R.map((id) => chair(id, 'tr'))),
  ];
  const felt = `felt corners uno s${g.seats.length} ft${st.prof?.eq.felt || 0} ${g.mine ? 'myturn' : ''} ${over ? 'over' : ''}`;

  if (over && my.done) {
    const r = g.result, paid = Object.keys(r.chips).length > 0;
    return [h('div', { class: 'result' }, h('p', { class: 'note' }, `${name(r.winner)} ชนะ ได้ ${r.gain} แต้ม`),
      h('p', { class: 'note' }, !r.target ? 'เกมเดียวจบ' : r.matchOver ? `ครบ ${r.target} แต้ม จบรอบ` : `สะสมให้ครบ ${r.target} แต้ม`),
      r.rate ? h('p', { class: 'note' }, `1 หน่วย (50 แต้มในมือ) = ${r.rate.toLocaleString('en-US')} ชิป${paid ? '' : ' คิดตอนจบรอบ'}`) : null,
      h('table', null, h('tr', null, ['ผู้เล่น', 'ไพ่เหลือ', 'แต้มในมือ', 'โบนัส', r.target ? 'สะสม' : 'ได้', ...(paid ? [...(r.target ? ['รวมในมือ'] : []), 'หน่วย', 'ชิป'] : [])].map((t) => h('th', null, t))),
        [...r.rows].sort((a, b) => (paid ? (b.got || 0) - (a.got || 0) : 0) || b.score - a.score || a.left - b.left).map((x) => h('tr', null,
          h('td', null, h('span', { class: 'mini' }, face(player(x.id)?.av, player(x.id)?.job)), ` ${name(x.id)}`),
          h('td', null, String(x.cards)), h('td', null, String(x.left)), h('td', null, x.bonus ? `+${x.bonus}` : '-'), h('td', null, h('b', null, String(x.score))),
          paid && r.target ? h('td', null, String(x.lost)) : null,
          paid ? h('td', null, String(x.units ?? 0)) : null,
          paid ? h('td', null, h('b', null, `${x.got > 0 ? '+' : ''}${(x.got || 0).toLocaleString('en-US')}`)) : null))),
      me === st.host ? h('button', { class: 'go', onclick: () => send({ t: 'next' }) }, r.matchOver ? 'เริ่มรอบใหม่' : 'แจกตาใหม่') : h('p', { class: 'sub' }, 'รอหัวห้องแจกตาใหม่'))];
  }

  const sel = g.hand.find((k) => k.id === my.sel);
  const pile = h('div', { class: 'upile' },
    h('button', { class: `stock bk${player(me)?.back || 0}`, disabled: !(g.mine && !g.drawn), onclick: () => act({ t: 'draw' }), 'aria-label': 'จั่วจากกอง' }, String(g.stock)),
    card(g.top, {}, 'top'),
    h('div', { class: 'ustate' },
      h('b', { class: `ucolor u${g.color}` }, COLOR_NAME[g.color]),
      h('span', { class: 'udir', role: 'img', 'aria-label': g.dir === 1 ? 'เล่นตามเข็ม' : 'เล่นทวนเข็ม' }, g.dir === 1 ? '↻' : '↺'),
      g.debt ? h('b', { class: 'udebt' }, `+${g.debt}`) : null));

  const calls = [];
  if (g.risk === me || (g.mine && g.hand.length === 2 && g.said !== me && g.hand.some((k) => k.ok))) calls.push(h('button', { class: 'ucall', onclick: () => send({ t: 'one' }) }, 'ใบเดียว!'));
  if (g.risk && g.risk !== me && at >= 0) calls.push(h('button', { class: 'ucall', onclick: () => send({ t: 'catch' }) }, `จับ ${name(g.risk)}!`));
  let buttons = [];
  if (g.mine && sel && sel.c === 'w' && sel.ok) {
    buttons = COLORS.map((c) => h('button', { class: `grow pick u${c}`, onclick: () => act({ t: 'play', id: sel.id, color: c }) }, COLOR_NAME[c]));
  } else if (g.mine) {
    buttons = [g.drawn ? h('button', { class: 'grow', onclick: () => act({ t: 'pass' }) }, 'เก็บไว้')
      : h('button', { class: 'go grow', onclick: () => act({ t: 'draw' }) }, g.debt ? `จั่ว ${g.debt} ใบ` : 'จั่ว'),
    h('button', { class: `grow ${sel?.ok ? 'go' : ''}`, disabled: !sel?.ok, onclick: () => act({ t: 'play', id: sel.id }) }, 'ลงไพ่')];
  }

  const champ = over && player(g.result.winner);
  const hud = over ? h('div', { class: 'hud' }, h('div', { class: 'party', role: 'status' },
    h('div', { class: `c${champ?.color ?? 0}` }, h('span', { class: 'face' }, face(champ?.av, champ?.job))),
    h('h2', null, 'ยินดีด้วย ', h('span', null, g.result.winner === me ? 'คุณชนะ!' : `${champ?.name || '?'} ชนะ!`)),
    h('button', { class: 'go', onclick: () => { my.done = true; redraw(); } }, 'จบเกม'))) : h('div', { class: 'hud' },
    at < 0 ? h('p', { class: 'sub' }, 'คุณกำลังดูโต๊ะนี้ รอตาหน้า') : null,
    buttons.length ? h('div', { class: 'row actions' }, buttons) : null,
    calls.length ? h('div', { class: 'row actions' }, calls) : null);

  // ไพ่ที่เพิ่งเข้ามือต่อขวาสุด มีลูกศรฟ้า
  const held = arranged(g.hand, who, g.log);
  const fresh = new Set(g.fresh), news2 = g.fresh.join() !== my.had;
  if (news2) { my.had = g.fresh.join(); hands.freshAt = Date.now(); }
  const mine = h('div', { class: 'cards hand uhand' }, held.map((k) => card(k, {
    'data-id': k.id,
    onpointerdown: (e) => startDrag(e, k.id, held.map((c) => c.id), who, redraw),
    onclick: () => { if (Date.now() - hands.dropped < 300) return; my.sel = my.sel === k.id ? null : k.id; redraw(); },
    'aria-pressed': my.sel === k.id,
  }, `${my.sel === k.id ? 'sel' : ''} ${hands.drag === k.id ? 'drag' : ''} ${fresh.has(k.id) ? `new ${Date.now() - hands.freshAt < 100 ? 'in' : ''}` : ''}`)));
  const sorts = h('div', { class: 'sorts' }, SORTS.map(([text, label, by]) => h('button', { 'aria-label': label, title: label,
    onclick: () => { hands.order[who] = [...g.hand].sort(by).map((k) => k.id); redraw(); } }, text)));

  queueMicrotask(fitHand); // ต้องมาก่อน fx: วัดที่ใหม่หลังจัดไพ่ซ้อนแล้ว
  fx({ code: st.code, me, turn: g.turn, top: g.top.id, value: g.top.v, topColor: g.top.c, color: g.color, pace: g.pace, name, colorName: COLOR_NAME[g.color], debt: g.debt, dir: g.dir, seats: g.seats, counts: g.counts,
    log: g.log.length, backOf: player(me)?.back || 0, topNode: card(g.top, {}, 'top') }, ART);
  return [h('div', { class: felt }, seats, h('div', { class: 'mid' }, pile, hud)),
    g.hand.length && at >= 0 ? h('section', { class: 'me' }, mine, sorts) : null];
}

const info = (st) => `${st.settings.target ? `สะสม ${st.settings.target}` : 'เกมเดียวจบ'}, ${st.settings.stack ? 'ซ้อน +2/+4 ได้' : 'ห้ามซ้อน'}, ${st.settings.rate ? `1 หน่วย = ${st.settings.rate.toLocaleString('en-US')} ชิป` : 'ไม่คิดชิป'}`;
const logIcon = (st) => h('button', { class: 'logbtn', 'aria-label': 'บันทึกการเล่น', title: 'บันทึกการเล่น',
  onclick: () => history(st.game.log || [], (id) => st.players.find((p) => p.id === id)?.name || '?') }, icon('log'));

module.exports = { name: 'ไพ่สี', rules: RULES, render, logIcon, info, options: {
  seconds: ['เวลาต่อตา', { 30: '30 วิ', 60: '60 วิ', 90: '90 วิ', 0: 'ไม่จับเวลา' }],
  stack: ['ซ้อน +2 / +4', { 0: 'ห้ามซ้อน', 1: 'ซ้อนได้' }],
  target: ['แบบเล่น', { 0: 'เกมเดียวจบ', 500: 'สะสม 500' }],
  rate: ['1 หน่วย (50 แต้มในมือ) = กี่ชิป', { 0: 'ไม่คิดชิป', 100: '100', 500: '500', 1000: '1,000', 5000: '5,000' }] } };
