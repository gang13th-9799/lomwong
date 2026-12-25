// ไพ่ดัมมี่ (กติกาบ้านชุดเริ่มต้น ดู RULES ใน src/ui/dummy.js)
const { shuffle } = require('../text');
const HEAD = 50, KNOCK = 50, PENALTY = 50, DEAL = { 2: 11, 3: 9, 4: 7 };
const { SUITS, speto, toK, points, isMeld, fits, findMeld, fills, show, sum } = require('./dummy-cards');
const brain = require('./dummy-bot');
const { paceOf, dealMs } = require('./dummy-pace');

class Dummy {
  static min = 2;
  static max = 4;
  static options = { seconds: [60, 30, 90, 0], rate: [500, 100, 1000, 5000], target: [0, 500, 1000] }; // seconds 0 = ไม่จับเวลา, rate = ชิปต่อ 1K, target 0 = เกมเดียวจบ ไม่งั้นสะสมถึงเป้าแล้วค่อยคิดชิป

  // ชิปขั้นต่ำต่อห้อง = เสียสูงสุดที่เกิดจริง (K) x ชิปต่อ 1K จากการจำลอง 4 คน: เกมเดียวจบ 99.9% ของครั้งเสียไม่เกิน 20K, สะสม 500 ราว 110K, สะสม 1,000 ราว 180K
  static LOSS_K = { 0: 20, 500: 100, 1000: 200 };
  static need(set) { return Dummy.LOSS_K[set.target || 0] * (set.rate || 500); }
  static floor = 2000; // ห้องถูกสุด ชิปต่ำกว่านี้ต้องไปขอเติมที่เคาน์เตอร์

  constructor(room, settings) { this.room = room; this.set = settings; this.round = 0; }

  start() {
    const r = this.room;
    let on = r.online();
    // เริ่มคิดชิปรอบใหม่: คนที่ชิปไม่พอกับห้องนี้นั่งดู (ระหว่างสะสมแต้มยังเล่นต่อได้จนจบรอบ)
    if (!this.set.target || this.matchOver || !this.round) {
      on.forEach((p) => { if (p.bot && p.chips <= 0) p.chips = 10000; });
      const short = on.filter((p) => !p.bot && p.chips < Dummy.need(this.set));
      if (short.length) {
        r.say?.(`${short.map((p) => p.name).join(', ')} ชิปไม่พอ ห้องนี้ต้องมี ${Dummy.need(this.set).toLocaleString('en-US')}`, 'near');
        on = on.filter((p) => !short.includes(p));
        if (on.length < 2 || on.every((p) => p.bot)) return r.toLobby();
      }
    }
    on = on.map((p) => p.id);
    if (on.length < 2) return r.toLobby('ต้องมีอย่างน้อย 2 คน');
    // คนเกิน 4 ให้คนที่รอได้เล่นก่อน
    const waited = this.seats ? on.filter((id) => !this.seats.includes(id)) : shuffle(on);
    this.seats = [...new Set([...waited, ...on])].slice(0, 4);
    const deck = shuffle(SUITS.flatMap((s) => Array.from({ length: 13 }, (_, i) => ({ id: s + (i + 2), s, r: i + 2 }))));
    // จบรอบสะสมแล้ว เริ่มนับแต้มใหม่
    if (this.matchOver) { r.players.forEach((x) => { x.score = 0; }); this.played = new Set(); this.matchOver = false; }
    this.played ||= new Set();
    this.seats.forEach((id) => this.played.add(id));
    this.hands = Object.fromEntries(this.seats.map((id) => [id, deck.splice(0, DEAL[this.seats.length])]));
    const head = deck.pop();
    head.head = true;
    this.pile = [head];
    this.stock = deck;
    this.melds = [];
    this.born = new Set();
    this.known = Object.fromEntries(this.seats.map((id) => [id, []])); // ไพ่ในมือที่ทุกคนเห็นตอนเก็บจากกองทิ้ง
    this.fines = Object.fromEntries(this.seats.map((id) => [id, []]));
    this.turn = this.round++ % this.seats.length;
    this.last = null;
    this.result = null;
    this.note = '';
    this.alerts = [];
    this.seq = 0;
    this.log = [];
    this.turnNo = 0;
    this.mark = 0;
    this.beginTurn();
  }

  id() { return this.seats[this.turn]; }
  name(id = this.id()) { return this.room.get(id)?.name || ''; }

  // บันทึกเฉพาะของที่ทุกคนเห็นบนโต๊ะ ไม่บอกว่าจั่วได้ใบไหน
  // ev = เกิดอะไรกับไพ่ใบไหน หน้าจอใช้เล่นภาพเคลื่อนไหว
  record(text, id = this.id(), ev) { this.log.push({ t: this.turnNo, id, text, ...(ev && { ev }) }); }
  // เวลาภาพของการเล่นครั้งล่าสุด บอทรอเท่านี้ก่อนเดิน ภาพจึงจบทีละอัน
  pace() { return this.log.length ? paceOf(this.log.slice(this.mark)) : dealMs(this.seats.length, DEAL[this.seats.length]); }
  botDelay() { return this.pace() + 600; }

  beginTurn() {
    this.turnNo++;
    this.phase = 'draw';
    this.wasBorn = this.born.has(this.id());
    this.tookFrom = null;
    if (this.set.seconds) this.room.wait(this.set.seconds * 1000, () => this.auto());
    else this.room.stopWait();
    this.room.sync();
  }

  // หมดเวลาหรือคนหลุด: จั่วแล้วทิ้งใบแต้มน้อยที่ไม่โดนปรับ
  auto() {
    if (this.phase === 'end') return;
    const id = this.id();
    this.mark = this.log.length;
    this.record('หมดเวลาหรือหลุด ระบบเล่นแทน');
    if (this.phase === 'draw') this.draw();
    const hand = this.hands[id];
    const bad = (k) => (this.melds.some((m) => fits(m, k)) ? 100 : 0) + (fills(this.pile, k) ? 100 : 0) + points(k);
    this.discard([...hand].sort((a, b) => bad(a) - bad(b))[0].id);
  }

  fine(id, why) {
    this.fines[id].push(why);
    this.note = `${this.name(id)} โดนปรับ ${PENALTY}: ${why}`;
    this.record(`โดนหัก ${PENALTY}: ${why}`, id, { k: 'fine', pts: PENALTY });
    this.alerts.push({ n: `${this.round}-${++this.seq}`, id, why, points: PENALTY });
  }
  draw() { this.hands[this.id()].push(this.stock.pop()); this.phase = 'act'; this.record('จั่วจากกอง', this.id(), { k: 'draw' }); }
  pick(ids) {
    const hand = this.hands[this.id()];
    const got = [...new Set(ids)].map((i) => hand.find((k) => k.id === i));
    return got.every(Boolean) ? got : null;
  }
  remove(cards) {
    const id = this.id();
    this.hands[id] = this.hands[id].filter((k) => !cards.includes(k));
    this.known[id] = this.known[id].filter((k) => !cards.includes(k));
  }
  lay(cards) {
    const id = this.id();
    cards.forEach((k) => { k.by = id; });
    cards.sort((a, b) => a.r - b.r || a.s.localeCompare(b.s));
    this.melds.push({ n: this.melds.length + 1, owner: id, cards });
    this.born.add(id);
  }

  // ผู้เล่นเลือกครบทุกใบของกองเอง: ids = ใบในกองทิ้ง, use = ใบในมือ ใบในกองที่ลึกสุดคือจุดเริ่มเก็บ
  take(ids, use) {
    const mine = Array.isArray(use) ? this.pick(use) : null;
    const want = new Set(Array.isArray(ids) ? ids : []);
    const chosen = this.pile.filter((k) => want.has(k.id));
    if (!mine || !mine.length || !chosen.length || chosen.length !== want.size) return 'เลือกทั้งใบในกองทิ้งและไพ่ในมือ';
    const meld = [...chosen, ...mine];
    if (!isMeld(meld)) return 'ต้องเลือกให้ครบกอง 3 ใบขึ้นไป (ตอง หรือเรียงดอกเดียวกัน)';
    const target = chosen[0], i = this.pile.indexOf(target);
    const id = this.id(), rest = this.pile.slice(i).filter((k) => !meld.includes(k));
    if (this.hands[id].length - mine.length + rest.length < 1) return 'ต้องเหลือไพ่ในมือไว้ทิ้ง';
    this.alerts = [];
    const taken = this.pile.splice(i);
    this.remove(mine);
    this.hands[id].push(...rest);
    this.known[id].push(...rest);
    this.lay(meld);
    this.record(`เก็บ ${show(chosen)} ลงกอง ${show(meld)}${rest.length ? ` (เข้ามือ ${show(rest)})` : ''}`, id, { k: 'take', ids: meld.map((k) => k.id), rest: rest.map((k) => k.id) });
    this.phase = 'act';
    this.note = `${this.name()} เก็บไพ่จากกองทิ้ง`;
    if (this.last && taken.some((k) => k.id === this.last.card)) {
      this.tookFrom = this.last.by;
    }
    // ตีปี้: กองที่เกิดใช้ไพ่จากกองทิ้งอย่างน้อย 2 ใบ และยังไม่วนกลับถึงตาคนทิ้ง ได้ทั้งหัวและสเปโตโดนสองข้อ รวม -100 (Gang)
    // เก็บสเปโตใบเดียวไม่ใช่ตีปี้ แต่คนที่เพิ่งทิ้งสเปโตใบนั้นให้โดนข้อ "ทิ้งให้เก็บสเปโต"
    const head = chosen.some((k) => k.head), sp = meld.some(speto), pair = chosen.length >= 2;
    for (const k of chosen) {
      if (!k.from || k.from.by === id || this.turnNo - k.from.turn >= this.seats.length) continue;
      if (head && pair) this.fine(k.from.by, 'ตีปี้หัว ให้คนอื่นเก็บหัว');
      if (speto(k) && (pair || k.id === this.last?.card)) this.fine(k.from.by, 'ทิ้งให้เก็บสเปโต');
      else if (sp && pair) this.fine(k.from.by, 'ตีปี้สเปโต ให้คนอื่นเก็บเกิด');
    }
  }

  discard(cardId) {
    const id = this.id(), [k] = this.pick([cardId]) || [];
    if (!k) return;
    this.alerts = [];
    this.remove([k]);
    this.record(`ทิ้ง ${show([k])}`, id, { k: 'drop', ids: [k.id] });
    if (!this.hands[id].length) { this.pile.push(k); return this.finish(id); }
    this.note = '';
    if (this.melds.some((m) => fits(m, k))) this.fine(id, 'ทิ้งดัมมี่ (ใบที่ฝากได้)');
    if (fills(this.pile, k)) this.fine(id, 'ทิ้งเต็ม');
    k.from = { by: id, turn: this.turnNo };
    this.pile.push(k);
    this.last = { card: k.id, by: id };
    if (!this.stock.length) return this.finish(null);
    this.turn = (this.turn + 1) % this.seats.length;
    this.beginTurn();
  }

  finish(knocker) {
    if (knocker && this.tookFrom) this.fine(this.tookFrom, 'ทิ้งให้น็อค');
    this.phase = 'end';
    const rows = this.seats.map((id) => {
      const mine = this.melds.flatMap((m) => m.cards).filter((k) => k.by === id);
      let table = sum(mine) + (mine.some((k) => k.head) ? HEAD : 0), mult = 1;
      const tags = [];
      if (mine.some((k) => k.head)) tags.push('ได้ไพ่หัว');
      if (id === knocker) {
        table += KNOCK;
        tags.push('น็อค');
        if (!this.wasBorn) { mult *= 2; tags.push('น็อคมืด x2'); }
        if (mine.every((k) => k.s === mine[0].s)) { mult *= 2; tags.push('น็อคสี x2'); }
      }
      let hand = sum(this.hands[id]);
      if (!this.born.has(id)) { hand *= 2; tags.push('ไม่เกิด x2'); }
      const fine = this.fines[id].length * PENALTY;
      const total = table * mult - hand - fine;
      const p = this.room.get(id);
      if (p) p.score += total;
      return { id, table: table * mult, hand, fine, total, tags: [...tags, ...this.fines[id]] };
    });
    this.record(knocker ? 'น็อค!' : 'ไพ่กองจั่วหมด จบตา', knocker || this.id(), { k: knocker ? 'knock' : 'end', tags: rows.find((r) => r.id === knocker)?.tags.filter((t) => t.startsWith('น็อค') && t !== 'น็อค') || [] });
    // เกมเดียวจบคิดชิปทุกตา แบบสะสมคิดครั้งเดียวเมื่อมีคนถึงเป้า
    const target = this.set.target || 0, rate = this.set.rate || 500;
    for (const row of rows) {
      row.score = this.room.get(row.id)?.score ?? row.total;
      row.k = toK(target ? row.score : row.total);
    }
    const inMatch = [...this.played].map((id) => this.room.get(id)).filter(Boolean);
    this.matchOver = target > 0 && inMatch.some((p) => p.score >= target);
    const payers = !target ? rows.map((r) => ({ id: r.id, pts: r.total })) : this.matchOver ? inMatch.map((p) => ({ id: p.id, pts: p.score })) : [];
    // คิดเป็นคู่ๆ ตามผลต่างค่า K ได้กับเสียรวมกันเป็นศูนย์เสมอ
    const all = payers.reduce((t, x) => t + toK(x.pts), 0);
    const chips = payers.map((x) => {
      const got = (payers.length * toK(x.pts) - all) * rate, p = this.room.get(x.id);
      if (p) p.chips += got;
      return { id: x.id, got, pts: x.pts, k: toK(x.pts) };
    });
    for (const row of rows) row.chips = chips.find((c) => c.id === row.id)?.got ?? null;
    this.result = { knocker, rows, rate, target, matchOver: this.matchOver, chips };
    this.note = knocker ? `${this.name(knocker)} น็อค!` : 'ไพ่กองจั่วหมด';
    // EXP: เล่นจบ 20 ที่หนึ่ง +30 ที่สอง +10 น็อค +10
    const ranks = [...new Set(rows.map((r) => r.total))].sort((a, b) => b - a);
    this.room.award(rows.map((r) => ({ id: r.id, exp: 20 + (r.total === ranks[0] ? 30 : r.total === ranks[1] ? 10 : 0) + (r.id === knocker ? 10 : 0) })));
    this.room.stopWait();
    this.room.sync();
  }

  botTurn() { return this.phase === 'end' ? null : this.id(); }
  // ห้องชิปสูงบอทเก่งขึ้น: 0 ธรรมดา (ถึง 500) 1 เก่ง (1,000) 2 เซียน (5,000)
  level() { return this.set.rate >= 5000 ? 2 : this.set.rate >= 1000 ? 1 : 0; }
  // สิ่งที่คนนั่งตรงนั้นเห็นได้จริง: มือตัวเองกับของบนโต๊ะ ไม่มีไพ่คนอื่นหรือลำดับกองจั่ว
  table(id) {
    return { me: id, turnNo: this.turnNo, seats: this.seats, phase: this.phase, hand: this.hands[id], pile: this.pile, melds: this.melds, born: this.born, stock: this.stock.length,
      counts: Object.fromEntries(this.seats.map((x) => [x, this.hands[x].length])), known: this.known, last: this.last, took: this.tookFrom, wasBorn: this.wasBorn, fines: this.fines };
  }
  bot(id) {
    if (this.level()) return brain.choose(this.table(id), this.level());
    return this.basic(id);
  }
  // บอทธรรมดา เห็นเฉพาะไพ่ในมือตัวเองกับของบนโต๊ะ
  basic(id) {
    const hand = this.hands[id];
    if (this.phase === 'draw') {
      for (let i = this.pile.length - 1; i >= Math.max(0, this.pile.length - 4); i--) {
        const k = this.pile[i];
        for (let a = 0; a < hand.length; a++) {
          for (let b = a + 1; b < hand.length; b++) {
            if (isMeld([k, hand[a], hand[b]]) && hand.length - 2 + (this.pile.length - i - 1) >= 1) return { t: 'take', ids: [k.id], use: [hand[a].id, hand[b].id] };
          }
        }
      }
      return { t: 'draw' };
    }
    const meld = findMeld(hand);
    if (meld && meld.length < hand.length) return { t: 'meld', ids: meld.map((k) => k.id) };
    if (this.born.has(id) && hand.length > 1) {
      for (const k of hand) {
        const m = this.melds.find((x) => fits(x, k));
        if (m) return { t: 'lay', id: k.id, meld: m.n };
      }
    }
    // ทิ้งใบที่เข้าพวกน้อยที่สุด และเลี่ยงใบที่โดนปรับ
    const keep = (k) => hand.filter((o) => o !== k && (o.r === k.r || (o.s === k.s && Math.abs(o.r - k.r) <= 2))).length * 10
      + (this.melds.some((m) => fits(m, k)) || fills(this.pile, k) ? 100 : 0) + (speto(k) ? 25 : 0) + (this.pile.some((o) => (o.head || speto(o)) && (o.r === k.r || (o.s === k.s && Math.abs(o.r - k.r) <= 2))) ? 15 : 0) - points(k) / 5;
    return { t: 'discard', id: [...hand].sort((a, b) => keep(a) - keep(b))[0].id };
  }

  handle(p, m, host) {
    if (this.phase === 'end') { if (m.t === 'next' && host) this.start(); return; }
    if (p.id !== this.id()) return;
    this.mark = this.log.length;
    let err;
    if (this.phase === 'draw') {
      if (m.t === 'draw') { this.draw(); this.note = `${p.name} จั่ว`; }
      else if (m.t === 'take') err = this.take(m.ids, m.use);
      else return;
    } else if (m.t === 'discard') {
      return this.discard(m.id);
    } else if (m.t === 'meld' && Array.isArray(m.ids)) {
      const cards = this.pick(m.ids);
      if (!cards || !isMeld(cards)) err = 'ต้องเป็นตอง/โฟร์ หรือเรียงดอกเดียวกัน 3 ใบขึ้นไป';
      else if (cards.length >= this.hands[p.id].length) err = 'ต้องเหลือไพ่ในมือไว้ทิ้ง';
      else { this.remove(cards); this.lay(cards); this.note = `${p.name} ลงไพ่`; this.record(`ลง ${show(cards)}`, p.id, { k: 'meld', ids: cards.map((k) => k.id) }); }
    } else if (m.t === 'lay') {
      const meld = this.melds.find((x) => x.n === m.meld), [k] = this.pick([m.id]) || [];
      if (!meld || !k) return;
      if (!this.born.has(p.id)) err = 'ต้องเกิดก่อนถึงจะฝากได้';
      else if (!fits(meld, k)) err = 'ใบนี้ฝากกองนั้นไม่ได้';
      else if (this.hands[p.id].length < 2) err = 'ต้องเหลือไพ่ในมือไว้ทิ้ง';
      else { this.remove([k]); k.by = p.id; meld.cards.push(k); meld.cards.sort((a, b) => a.r - b.r || a.s.localeCompare(b.s)); this.note = `${p.name} ฝากไพ่`; this.record(`ฝาก ${show([k])} กับกองของ ${this.name(meld.owner)}`, p.id, { k: 'lay', ids: [k.id] }); }
    } else return;
    if (err) return p.send({ t: 'chat', kind: 'near', text: err });
    this.room.sync();
  }

  left(p) {
    // โต๊ะไม่จับเวลา: ถ้าเจ้าของตาหลุด ให้เล่นแทนหลังรอสักพัก (ผ่าน gone)
    if (!this.seats.includes(p.id)) return;
  }
  gone(p) { if (this.phase !== 'end' && this.id() === p.id) this.auto(); }
  joined() { if (this.phase !== 'end' && !this.room.get(this.id())?.online) this.auto(); }

  view(p) {
    return {
      phase: this.phase, seats: this.seats, turn: this.phase === 'end' ? null : this.id(),
      mine: this.phase !== 'end' && this.id() === p.id,
      hand: [...(this.hands[p.id] || [])].sort((a, b) => a.s.localeCompare(b.s) || a.r - b.r),
      counts: Object.fromEntries(this.seats.map((id) => [id, this.hands[id].length])),
      pile: this.pile, stock: this.stock.length, melds: this.melds, born: [...this.born],
      note: this.note,
      // ได้เสียของตานี้เห็นทุกคน (rows) แต่ยอดชิปคงเหลือเป็นเรื่องส่วนตัว ห้องส่งให้เฉพาะเจ้าของ
      result: this.result && { ...this.result,
        chips: this.result.chips.filter((c) => c.id === p.id) }, target: this.set.target, alerts: this.alerts, log: this.log,
      fined: Object.fromEntries(this.seats.map((id) => [id, this.fines[id].length * PENALTY])),
      reveal: this.phase === 'end' ? this.hands : null,
    };
  }
}
Object.assign(Dummy, { isMeld, fits, points, speto, toK });
module.exports = Dummy;
