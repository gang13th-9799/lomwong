// ไพ่สี (แนว UNO): ลงไพ่สีเดียวกันหรือหน้าเดียวกัน ใครหมดมือก่อนชนะ (กติกาที่ Gang เลือก 25 ธ.ค. 2026)
const { shuffle } = require('../text');
const COLORS = ['r', 'y', 'g', 'b'], HAND = 7, CAUGHT = 2, UNIT = 50, BONUS = [50, 20], // โบนัสคนชนะ และที่สอง (เหลือแต้มในมือน้อยสุดในคนที่เหลือ)
   BOT_CHIPS = require('../profile').START_CHIPS;
const COLOR_NAME = { r: 'แดง', y: 'เหลือง', g: 'เขียว', b: 'น้ำเงิน' };
const VALUE_NAME = { skip: 'ข้าม', rev: 'กลับทิศ', '+2': '+2', wild: 'เปลี่ยนสี', '+4': '+4' };

function deck() {
  const d = [];
  const add = (c, v, n = 1) => { while (n--) d.push({ id: `k${d.length + 1}`, c, v }); };
  for (const c of COLORS) {
    add(c, '0');
    for (let n = 1; n <= 9; n++) add(c, String(n), 2);
    for (const v of ['skip', 'rev', '+2']) add(c, v, 2);
  }
  add('w', 'wild', 4);
  add('w', '+4', 4);
  return shuffle(d);
}
const points = (k) => (k.c === 'w' ? 50 : /^\d$/.test(k.v) ? Number(k.v) : 20);
// เวลา (มิลลิวินาที) ที่หน้าจอใช้เล่นภาพของการเล่นครั้งนั้น บอทและปุ่มของคนถัดไปรอเท่านี้ คนอายุเยอะดูทัน
const SHOW_MS = { skip: 3300, rev: 4800, '+2': 3300, wild: 3800, '+4': 5200 };
const drawMs = (n) => 700 + Math.min(n, 6) * 240;
const label = (k) => `${COLOR_NAME[k.c] || ''}${k.c === 'w' ? '' : ' '}${VALUE_NAME[k.v] || k.v}`;

class Cards {
  static min = 2;
  static max = 10;
  // ค่าแรกคือค่าเริ่มต้น; rate = ชิปต่อ 1 หน่วย (50 แต้มในมือ), 0 = ไม่คิดชิป
  static options = { seconds: [30, 60, 90, 0], stack: [0, 1], target: [0, 500], rate: [500, 0, 100, 1000, 5000] };
  // ชิปขั้นต่ำ = หน่วยที่เสียเกือบสูงสุดจากการจำลอง (เกมเดียว 99% ของโต๊ะ 6 คน, สะสมราว 4-6 คน) x ชิปต่อหน่วย
  static LOSS = { 0: 10, 500: 30 };
  static need(set) { return Cards.LOSS[set.target || 0] * (set.rate || 0); }

  constructor(room, settings) { this.room = room; this.set = settings; this.round = 0; }

  start() {
    const r = this.room;
    const on = r.online().map((p) => p.id);
    if (on.length < Cards.min) return r.toLobby('ต้องมีอย่างน้อย 2 คน');
    // แบบจบตาเดียว หรือจบรอบสะสมแล้ว เริ่มนับแต้มใหม่ และเช็กว่าทุกคนมีชิปพอ
    if (!this.set.target || this.matchOver || !this.round) {
      const need = Cards.need(this.set);
      const sitting = r.online().filter((p) => on.includes(p.id));
      sitting.forEach((p) => { if (p.bot && p.chips < need) p.chips = Math.max(BOT_CHIPS, need); });
      const short = sitting.filter((p) => !p.bot && p.chips < need);
      if (short.length) return r.toLobby(`${short.map((p) => p.name).join(', ')} ชิปไม่พอ โต๊ะนี้ต้องมี ${need.toLocaleString('en-US')}`);
      r.players.forEach((p) => { p.score = 0; });
      this.matchOver = false;
      this.lost = {}; // แต้มในมือสะสมของแต่ละคน ใช้คิดชิป
      this.bonus = {}; // โบนัสสะสม หักออกจากแต้มในมือตอนคิดชิป
    }
    // ที่นั่งเดิมคงไว้ คนมาใหม่ต่อท้าย
    const old = (this.seats || []).filter((id) => on.includes(id));
    this.seats = (old.length ? [...old, ...on.filter((id) => !old.includes(id))] : shuffle(on)).slice(0, Cards.max);
    this.stock = deck();
    this.hands = Object.fromEntries(this.seats.map((id) => [id, this.stock.splice(0, HAND)]));
    this.discard = this.stock.splice(this.stock.findIndex((k) => /^\d$/.test(k.v)), 1);
    this.color = this.discard[0].c;
    this.dir = 1;
    this.turn = this.round++ % this.seats.length;
    this.debt = 0; // จำนวนไพ่ที่ต้องจั่วจาก +2/+4 ที่ค้างอยู่
    this.risk = null; // คนที่เหลือใบเดียวแต่ยังไม่ประกาศ
    this.said = null; // คนที่กดประกาศไว้ก่อนลงใบรองสุดท้าย
    this.fresh = {};
    this.log = [];
    this.alerts = [];
    this.seq = 0;
    this.turnNo = 0;
    this.pace = 0;
    this.result = null;
    this.phase = 'play';
    this.beginTurn();
  }

  id() { return this.seats[this.turn]; }
  name(id = this.id()) { return this.room.get(id)?.name || ''; }
  top() { return this.discard[this.discard.length - 1]; }
  record(text, id = this.id()) { this.log.push({ t: this.turnNo, id, text }); }
  after(n = 1) { const len = this.seats.length; return (((this.turn + this.dir * n) % len) + len) % len; }

  beginTurn() {
    this.turnNo++;
    this.drawn = null;
    const p = this.room.get(this.id());
    if (this.set.seconds) this.room.wait(this.set.seconds * 1000, () => this.auto());
    // โต๊ะไม่จับเวลา: คนที่หลุดไปแล้วให้ระบบเล่นแทน โต๊ะจะได้ไม่ค้าง
    else if (p && !p.bot && !p.online) this.room.wait(15000, () => this.auto());
    else this.room.stopWait();
    this.room.sync();
  }

  next(steps = 1) { this.turn = this.after(steps); this.beginTurn(); }

  // หมดเวลาหรือหลุด: จั่ว (ตามที่ค้าง หรือ 1 ใบ) แล้วข้ามตา
  auto() {
    if (this.phase !== 'play') return;
    const id = this.id();
    this.risk = null;
    this.said = null;
    if (!this.drawn) { delete this.fresh[id]; this.take(id, this.debt || 1); }
    this.record('หมดเวลาหรือหลุด ระบบเล่นแทน');
    this.debt = 0;
    this.next();
  }

  take(id, n) {
    const got = [];
    while (n-- > 0) {
      if (!this.stock.length) this.stock = shuffle(this.discard.splice(0, this.discard.length - 1));
      if (!this.stock.length) break;
      got.push(this.stock.pop());
    }
    this.hands[id].push(...got);
    this.pace = drawMs(got.length);
    this.fresh[id] = [...(this.fresh[id] || []), ...got.map((k) => k.id)];
    return got;
  }

  playable(k) {
    if (this.drawn && k.id !== this.drawn) return false;
    if (this.debt) return !!this.set.stack && k.v === this.top().v;
    return k.c === 'w' || k.c === this.color || k.v === this.top().v;
  }

  alert(id, text, only) { this.alerts.push({ n: `${this.round}-${++this.seq}`, id, text, only }); }

  handle(p, m, host) {
    if (this.phase === 'end') { if (m.t === 'next' && host) this.start(); return; }
    if (!this.seats.includes(p.id)) return;
    if (m.t === 'one') {
      if (this.risk === p.id) this.risk = null;
      else if (this.id() === p.id && this.hands[p.id].length === 2 && this.said !== p.id) this.said = p.id;
      else return;
      this.record('ประกาศ ใบเดียว!', p.id);
      return this.room.sync();
    }
    if (m.t === 'catch') {
      const id = this.risk;
      if (!id || id === p.id) return;
      this.risk = null;
      this.take(id, CAUGHT);
      this.record(`จับได้ว่า ${this.name(id)} ลืมประกาศ จั่ว ${CAUGHT} ใบ`, p.id);
      this.alert(id, `${this.name(id)} ลืมประกาศ จั่ว ${CAUGHT} ใบ`);
      return this.room.sync();
    }
    if (this.id() !== p.id) return;
    if (m.t === 'play') this.play(p, m);
    else if (m.t === 'draw' && !this.drawn) this.drawCard(p);
    else if (m.t === 'pass' && this.drawn) { delete this.fresh[p.id]; this.said = null; this.record('จั่วแล้วเก็บไว้'); this.next(); }
  }

  drawCard(p) {
    this.risk = null; // คนถัดไปเริ่มเล่นแล้ว จับไม่ได้อีก
    this.said = null;
    delete this.fresh[p.id];
    if (this.debt) {
      const n = this.take(p.id, this.debt).length;
      this.record(`จั่ว ${n} ใบ เสียตา`);
      this.debt = 0;
      return this.next();
    }
    const [k] = this.take(p.id, 1);
    this.record('จั่ว 1 ใบ');
    if (k && this.playable(k)) { this.drawn = k.id; return this.room.sync(); }
    this.next();
  }

  play(p, m) {
    const hand = this.hands[p.id], i = hand.findIndex((k) => k.id === m.id), k = hand[i];
    if (!k || !this.playable(k) || (k.c === 'w' && !COLORS.includes(m.color))) return;
    this.risk = null;
    delete this.fresh[p.id];
    hand.splice(i, 1);
    this.discard.push(k);
    this.color = k.c === 'w' ? m.color : k.c;
    this.pace = SHOW_MS[k.v] || 1300;
    this.record(`ลง ${label(k)}${k.c === 'w' ? ` เลือกสี${COLOR_NAME[m.color]}` : ''}`);
    let steps = 1;
    if (k.v === 'rev') { if (this.seats.length === 2) steps = 2; else this.dir *= -1; }
    if (k.v === 'skip') steps = 2;
    if (k.v === '+2') this.debt += 2;
    if (k.v === '+4') this.debt += 4;
    if (!hand.length) return this.finish(p.id);
    if (hand.length === 1 && this.said !== p.id) {
      // บอทลืมประกาศบ้างนานๆ ครั้ง ให้คนมีจังหวะจับ
      if (p.bot && (this.level() || Math.random() > 0.15)) this.record('ประกาศ ใบเดียว!');
      else this.risk = p.id;
    }
    this.said = null;
    if (k.v === 'skip') this.record(`${this.name(this.seats[this.after(1)])} โดนข้าม`);
    this.turn = this.after(steps);
    if (this.debt) this.alert(this.id(), `คุณโดน +${this.debt}`, this.id());
    this.beginTurn();
  }

  finish(winner) {
    // ใบสุดท้ายเป็น +2/+4: คนถัดไปต้องจั่วก่อนนับแต้ม
    if (this.debt) {
      const id = this.seats[this.after(1)], n = this.take(id, this.debt).length;
      this.record(`จั่ว ${n} ใบก่อนนับแต้ม`, id);
      this.debt = 0;
    }
    const left = (id) => this.hands[id].reduce((s, k) => s + points(k), 0);
    const gain = this.seats.reduce((s, id) => s + left(id), 0);
    const second = Math.min(...this.seats.filter((id) => id !== winner).map(left));
    const bonus = (id) => (id === winner ? BONUS[0] : left(id) === second ? BONUS[1] : 0); // ที่สองเสมอกัน ได้ทุกคน
    for (const id of this.seats) {
      const x = this.room.get(id);
      if (x) x.score += (id === winner ? gain : 0) + bonus(id);
      this.bonus[id] = (this.bonus[id] || 0) + bonus(id);
    }
    this.record('ไพ่หมดมือ!', winner);
    for (const id of this.seats) this.lost[id] = (this.lost[id] || 0) + left(id);
    this.matchOver = !!this.set.target && this.seats.some((id) => (this.room.get(id)?.score || 0) >= this.set.target);
    const rows = this.seats.map((id) => ({ id, cards: this.hands[id].length, left: left(id), lost: this.lost[id], bonus: bonus(id), score: this.room.get(id)?.score || 0 }));
    const chips = this.settle(winner);
    for (const row of rows) Object.assign(row, chips[row.id] || {});
    this.result = { winner, gain, rows, chips, rate: this.set.rate || 0, target: this.set.target, matchOver: this.matchOver };
    this.phase = 'end';
    this.risk = this.said = null;
    this.room.award(rows.map((x) => ({ id: x.id, exp: 20 + (x.id === winner ? 30 : x.left === second ? 10 : 0) })));
    this.room.stopWait();
    this.room.sync();
  }

  // คิดชิปเป็นคู่ๆ ตามผลต่างหน่วย (แบบดัมมี่) รวมได้เสียเป็นศูนย์ เกมเดียวจบคิดทุกตา สะสมคิดตอนจบรอบ
  settle(winner) {
    const rate = this.set.rate || 0;
    if (!rate || (this.set.target && !this.matchOver)) return {};
    const list = Object.keys(this.lost).map(Number).map((id) => this.room.get(id)).filter(Boolean)
      // แต้มคิดชิป = แต้มในมือ หักโบนัส ติดลบได้ ปัดเศษเข้าหาศูนย์แบบดัมมี่ (คนชนะตาเดียว -50 = -1 หน่วย)
      // เกมเดียวจบ คนชนะนับไพ่ในมือเป็น 0 แม้ถูกจั่วระหว่างจบ
      .map((p) => ({ p, units: Math.trunc(((!this.set.target && p.id === winner ? 0 : this.lost[p.id]) - this.bonus[p.id]) / UNIT) || 0 }));
    const all = list.reduce((s, x) => s + x.units, 0);
    for (const x of list) x.got = (all - list.length * x.units) * rate;
    // คนเสียมีชิปไม่พอ: จ่ายเท่าที่มี แล้วหักส่วนที่ขาดจากคนได้มากสุดก่อน
    let gap = 0;
    for (const x of list) if (x.got < -x.p.chips) { gap += -x.p.chips - x.got; x.got = -x.p.chips; }
    for (const x of [...list].sort((a, b) => b.got - a.got)) { const cut = Math.min(gap, Math.max(0, x.got)); x.got -= cut; gap -= cut; }
    for (const x of list) { x.p.chips += x.got; this.room.persist(x.p); }
    return Object.fromEntries(list.map((x) => [x.p.id, { units: x.units, got: x.got }]));
  }

  // ห้องชิปสูง บอทเก่งขึ้น: 1,000 = เก่ง (วางแผนไพ่ ไม่ลืมประกาศ), 5,000 = เซียน (เก่ง + จับคนลืมไวขึ้น) กฎง่ายๆ ไม่กินแบต
  level() { return this.set.rate >= 5000 ? 2 : this.set.rate >= 1000 ? 1 : 0; }

  // ---------- บอท: เห็นแค่ไพ่ตัวเอง จำนวนใบคนอื่น และกองกลาง ----------
  botTurn() { return this.phase === 'play' ? this.id() : null; }
  // คนจริงลืมประกาศ: บอทรอ 3 วินาทีก่อนจับ (ห้อง 5,000 เซียนจับใน 2 วินาที)
  botDelay() {
    const think = this.pace + 700;
    return this.risk && !this.room.get(this.risk)?.bot ? Math.max(think, this.pace + (this.level() > 1 ? 2000 : 3000)) : think;
  }
  bot(id) {
    if (this.risk && this.risk !== id) return { t: 'catch' };
    const hand = this.hands[id], ok = hand.filter((k) => this.playable(k));
    if (!ok.length) return this.drawn ? { t: 'pass' } : { t: 'draw' };
    const many = (c) => hand.filter((k) => k.c === c).length;
    // คนถัดไปใกล้หมดมือ ใช้ไพ่กัดก่อน ปกติเก็บไพ่เปลี่ยนสีไว้ท้ายๆ
    const danger = this.hands[this.seats[this.after(1)]].length <= 2;
    const level = this.level();
    // ระดับเก่งขึ้นไป: มีคนใกล้หมดมือ รีบทิ้งไพ่แต้มสูง เพราะจ่ายตามแต้มที่เหลือ
    const ending = level && this.seats.some((s) => s !== id && this.hands[s].length <= 2);
    const value = (k) => (k.c === 'w' ? 0 : 10 + many(k.c)) + (danger && ['+4', '+2', 'skip', 'rev'].includes(k.v) ? 40 : 0) + points(k) / (ending ? 1 : 100);
    // ห้องชิปน้อย (ธรรมดา): เลือกใบที่ลงได้แบบสบายๆ ไม่วางแผน
    const k = level ? [...ok].sort((a, b) => value(b) - value(a))[0] : ok[Math.floor(Math.random() * ok.length)];
    return { t: 'play', id: k.id, color: [...COLORS].sort((a, b) => many(b) - many(a))[0] };
  }

  gone(p) { if (this.phase === 'play' && this.id() === p.id) this.auto(); }
  joined() {}

  view(p) {
    const mine = this.hands[p.id], myTurn = this.phase === 'play' && this.id() === p.id;
    return {
      phase: this.phase, seats: this.seats, turn: this.phase === 'play' ? this.id() : null, mine: myTurn,
      dir: this.dir, color: this.color, top: this.top(), debt: this.debt, stock: this.stock.length,
      hand: (mine || []).map((k) => ({ ...k, ok: myTurn && this.playable(k) })),
      fresh: this.fresh[p.id] || [], drawn: myTurn ? this.drawn : null, risk: this.risk, said: this.said,
      counts: Object.fromEntries(this.seats.map((id) => [id, this.hands[id].length])),
      log: this.log, alerts: this.alerts.filter((a) => !a.only || a.only === p.id).slice(-3), target: this.set.target,
      result: this.result, pace: this.pace, reveal: this.phase === 'end' ? this.hands : null,
    };
  }
}
Object.assign(Cards, { points, COLOR_NAME });
module.exports = Cards;
