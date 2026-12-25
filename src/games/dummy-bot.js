// บอทดัมมี่ระดับเก่งและเซียน ตัดสินใจจากสิ่งที่คนนั่งตรงนั้นเห็นเท่านั้น (Dummy.table)
// เก่ง: นับไพ่ที่ยังไม่ออก เลือกกองที่คุ้มสุด เลี่ยงทิ้งใบเสี่ยง  เซียน: คิดแบบเดียวกันแล้วลองเล่นล่วงหน้าหลายแบบก่อนเลือก
const { SUITS, speto, points, isMeld, fits, fills, sum } = require('./dummy-cards');
const DECK = SUITS.flatMap((s) => Array.from({ length: 13 }, (_, i) => ({ id: s + (i + 2), s, r: i + 2 })));

// กองทั้งหมดที่ทำได้จากไพ่ชุดนี้
function melds(cards) {
  const out = [];
  for (let r = 2; r <= 14; r++) {
    const same = cards.filter((k) => k.r === r);
    if (same.length >= 3) { out.push(same); if (same.length === 4) for (const k of same) out.push(same.filter((x) => x !== k)); }
  }
  for (const s of SUITS) {
    const line = cards.filter((k) => k.s === s).sort((a, b) => a.r - b.r);
    for (let i = 0; i < line.length; i++) for (let j = i + 1; j < line.length && line[j].r === line[j - 1].r + 1; j++) if (j - i >= 2) out.push(line.slice(i, j + 1));
  }
  return out;
}
// แบ่งมือเป็นกองให้ได้แต้มรวมมากสุด โดยเหลือไว้ทิ้งอย่างน้อยหนึ่งใบ
function best(hand) {
  let top = { v: 0, sets: [] };
  const go = (left, v, sets) => {
    if (v > top.v) top = { v, sets };
    for (const m of melds(left)) if (m.length < left.length) go(left.filter((k) => !m.includes(k)), v + sum(m), [...sets, m]);
  };
  go(hand, 0, []);
  return top;
}

// ใบที่ยังไม่เห็น: อยู่ในกองจั่วหรือมือคนอื่น
function hidden(t) {
  const seen = new Set([...t.hand, ...t.pile, ...t.melds.flatMap((m) => m.cards), ...t.seats.flatMap((id) => (id === t.me ? [] : t.known[id]))].map((k) => k.id));
  return DECK.filter((k) => !seen.has(k.id));
}
// คู่ไพ่ในมือยังรอใบไหนได้บ้าง ยิ่งรอได้หลายใบยิ่งมีค่า
function outs(hand, live) {
  let v = 0;
  for (const k of live) {
    let hit = 0;
    for (let i = 0; i < hand.length; i++) for (let j = i + 1; j < hand.length; j++) if (isMeld([k, hand[i], hand[j]])) hit = Math.max(hit, points(k) + points(hand[i]) + points(hand[j]));
    v += hit;
  }
  return v;
}
// โอกาสที่คนอื่นหยิบใบนี้ไปลงได้ คูณแต้มที่เขาจะได้
function gift(t, k, unseen) {
  const others = t.seats.filter((id) => id !== t.me), next = t.seats[(t.seats.indexOf(t.me) + 1) % t.seats.length];
  let risk = 0;
  for (const id of others) {
    const p = Math.max(0, t.counts[id] - t.known[id].length) / Math.max(1, unseen.length);
    const pool = [...unseen.map((c) => [c, p]), ...t.known[id].map((c) => [c, 1]), ...t.pile.map((c) => [c, 2])];
    let miss = 1, safe = 1, prize = 0;
    for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) {
      const [a, pa] = pool[i], [b, pb] = pool[j];
      if ((pa === 2 && pb === 2) || !isMeld([k, a, b])) continue;
      const q = Math.min(1, pa) * Math.min(1, pb);
      miss *= 1 - q; if ((pa === 2 || pb === 2) && (a.head || b.head || speto(a) || speto(b))) safe *= 1 - q; prize = Math.max(prize, points(a) + points(b) + (a.head || b.head ? 50 : 0));
    }
    risk += (1 - miss) * (id === next ? 1 : 0.6) * (points(k) + prize * 0.6 + (speto(k) ? 50 : 0) + (t.counts[id] <= 3 ? 30 : 0)) + (1 - safe) * 50; // ตีปี้หัวหรือสเปโต โดนหัก 50
  }
  return risk;
}
function throwCost(t, k, live, unseen, whole) {
  const rest = t.hand.filter((x) => x !== k), out = t.born.has(t.me) ? 1 : 1.5;
  return (t.melds.some((m) => fits(m, k)) ? 50 : 0) + (fills(t.pile, k) ? 50 : 0) + gift(t, k, unseen)
    + (whole - outs(rest, live)) * 0.12 - points(k) * out * 0.7;
}

// ทางเลือกทั้งหมดพร้อมคะแนนคร่าวๆ มากคือดี
function options(t) {
  const { hand, pile } = t, unseen = hidden(t), live = [...unseen, ...pile];
  if (t.phase === 'draw') {
    const weight = t.born.has(t.me) ? 2 : 3, whole = outs(hand, unseen);
    const list = [{ m: { t: 'draw' }, v: 6 }];
    for (const m of melds([...pile, ...hand])) {
      const from = m.filter((k) => pile.includes(k)), use = m.filter((k) => hand.includes(k));
      if (!from.length || !use.length) continue;
      const rest = pile.slice(pile.indexOf(from[0])).filter((k) => !from.includes(k)), after = [...hand.filter((k) => !use.includes(k)), ...rest];
      if (!after.length) continue;
      const v = sum(from) + sum(use) * weight * 0.8 + (from.some((k) => k.head) ? 50 : 0) + best(after).v * 1.4 + (outs(after, unseen) - whole) * 0.06 - sum(rest) * (t.stock > 8 ? 0.3 : 0.8) + (after.length === 1 ? 60 : 0);
      list.push({ m: { t: 'take', ids: from.map((k) => k.id), use: use.map((k) => k.id) }, v });
    }
    return list.sort((a, b) => b.v - a.v);
  }
  const list = [], plan = best(hand);
  if (plan.sets.length) list.push({ m: { t: 'meld', ids: plan.sets[0].map((k) => k.id) }, v: 1000 });
  if (t.born.has(t.me) && hand.length > 1) {
    for (const k of hand) for (const x of t.melds) if (fits(x, k)) list.push({ m: { t: 'lay', id: k.id, meld: x.n }, v: 500 + points(k) });
  }
  const whole = outs(hand, live);
  for (const k of hand) list.push({ m: { t: 'discard', id: k.id }, v: -throwCost(t, k, live, unseen, whole) });
  return list.sort((a, b) => b.v - a.v);
}

// ฉบับเร็วของบอทเก่ง ไว้ใช้ตอนลองเล่นล่วงหน้า: เก็บกองที่คุ้มสุด ลงเท่าที่ลงได้ ทิ้งใบที่เข้าพวกน้อยสุด
const NEAR = (a, b) => a.r === b.r || (a.s === b.s && Math.abs(a.r - b.r) <= 2);
function quick(g, id) {
  const hand = g.hands[id], pile = g.pile;
  if (g.phase === 'draw') {
    let top = 6, move = { t: 'draw' };
    const w = g.born.has(id) ? 1.6 : 2.4;
    const near = pile.filter((k) => hand.some((x) => NEAR(k, x)) || k.head);
    if (near.length) for (const m of melds([...pile, ...hand])) {
      const from = m.filter((k) => pile.includes(k)), use = m.filter((k) => hand.includes(k));
      if (!from.length || !use.length) continue;
      const got = pile.length - pile.indexOf(from[0]) - from.length;
      if (hand.length - use.length + got < 1) continue;
      const v = sum(from) + sum(use) * w + (from.some((k) => k.head) ? 50 : 0) + got * (g.stock.length > 8 ? 4 : -4);
      if (v > top) { top = v; move = { t: 'take', ids: from.map((k) => k.id), use: use.map((k) => k.id) }; }
    }
    return move;
  }
  let set = null, most = 0;
  for (const m of melds(hand)) if (m.length < hand.length && sum(m) > most) { most = sum(m); set = m; }
  if (set) return { t: 'meld', ids: set.map((k) => k.id) };
  if (g.born.has(id) && hand.length > 1) for (const k of hand) for (const x of g.melds) if (fits(x, k)) return { t: 'lay', id: k.id, meld: x.n };
  let out = hand[0], low = Infinity;
  for (const k of hand) {
    let v = (speto(k) ? 25 : 0) - points(k) / 3;
    for (const o of hand) if (o !== k && NEAR(k, o)) v += 10;
    for (const o of pile) if (NEAR(k, o)) v += o.head || speto(o) ? 12 : 3;
    if (g.melds.some((m) => fits(m, k)) || fills(pile, k)) v += 100;
    if (v < low) { low = v; out = k; }
  }
  return { t: 'discard', id: out.id };
}

// ลองเล่นล่วงหน้า: สุ่มไพ่ที่มองไม่เห็นให้คนอื่น เล่นด้วยวิธีฉบับเร็วจนจบตา แล้วดูว่าแต้มเรานำคนอื่นเท่าไร
const idle = { get: () => null, sync() {}, stopWait() {}, wait() {}, award() {} };
function deal(t, unseen) {
  const Dummy = require('./dummy'), g = Object.create(Dummy.prototype), copy = (l) => l.map((k) => ({ ...k }));
  const pool = [...unseen];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const hands = {};
  for (const id of t.seats) hands[id] = id === t.me ? t.hand : [...t.known[id], ...pool.splice(0, t.counts[id] - t.known[id].length)];
  return () => {
    Object.assign(g, { room: idle, set: { seconds: 0, rate: 500, target: 0 }, round: 1, seats: t.seats, phase: t.phase, turn: t.seats.indexOf(t.me), turnNo: t.turnNo, seq: 0, last: t.last,
      hands: Object.fromEntries(t.seats.map((id) => [id, copy(hands[id])])), pile: copy(t.pile), stock: copy(pool), melds: t.melds.map((m) => ({ ...m, cards: copy(m.cards) })), born: new Set(t.born),
      known: Object.fromEntries(t.seats.map((id) => [id, copy(t.known[id])])), fines: Object.fromEntries(t.seats.map((id) => [id, [...t.fines[id]]])),
      tookFrom: t.took, wasBorn: t.wasBorn, played: new Set(), alerts: [], log: [], record() {}, note: '', result: null });
    return g;
  };
}
function play(g, me, m) {
  g.handle({ id: me, send() {} }, m, false);
  for (let i = 0; g.phase !== 'end' && i < 400; i++) { const id = g.id(); g.handle({ id, send() {} }, quick(g, id), false); }
  if (g.phase !== 'end') return 0;
  let mine = 0, rest = 0;
  for (const r of g.result.rows) if (r.id === me) mine = r.total; else rest += r.total;
  return mine - rest / (g.seats.length - 1);
}
const TRIES = 100, WIDE = 4, LIMIT_MS = 100;
function deep(t) {
  const list = options(t).slice(0, WIDE);
  if (list.length === 1) return list[0].m;
  const unseen = hidden(t), stop = Date.now() + LIMIT_MS;
  let left = list.map((o) => ({ ...o, total: 0, n: 0 }));
  for (let i = 1; i <= TRIES && left.length > 1; i++) {
    const again = deal(t, unseen); // ทุกทางเลือกเจอไพ่ชุดเดียวกัน จึงเทียบกันได้ตรง
    for (const o of left) { o.total += play(again(), t.me, o.m); o.n++; }
    left.sort((a, b) => b.total - a.total);
    if (i % 40 === 0) left = left.slice(0, Math.ceil(left.length / 2) + (i < 80 ? 1 : 0));
    if (Date.now() > stop) break;
  }
  return left[0].m;
}
// ประหยัดแบต (Gang): ลองเล่นล่วงหน้าเฉพาะตอนเลือกว่าจะจั่วหรือเก็บกอง ตอนทิ้งใช้วิธีของบอทเก่ง กินซีพียูราว 1 ใน 19 ของการคิดทุกตา
function choose(t, level) { return level > 1 && t.phase === 'draw' ? deep(t) : options(t)[0].m; }
module.exports = { choose, options, hidden, best, quick };
