// วาดรูปทายคำ
const WORDS = require('./words');
const { split, normalize, distance, shuffle } = require('../text');
const PICK_MS = 15000, REVEAL_MS = 7000, MAX_POINTS = 60000;

class Draw {
  static min = 2;
  static options = { rounds: [2, 1, 3], seconds: [80, 60, 120] };

  constructor(room, settings) {
    this.room = room; this.set = settings;
    this.used = new Set(); this.drew = new Set();
    this.strokes = []; this.points = 0; this.hintTimers = [];
  }

  start() { this.round = 1; this.nextTurn(); }

  nextTurn() {
    const r = this.room, on = r.online();
    this.hintTimers.forEach(clearTimeout);
    if (on.length < Draw.min) return r.toLobby('เหลือผู้เล่นไม่พอ กลับมาที่วงก่อน');
    let d = on.find((p) => !this.drew.has(p.id));
    if (!d) {
      if (this.round >= this.set.rounds) return this.finish();
      this.round++;
      this.drew.clear();
      d = on[0];
    }
    this.drew.add(d.id);
    this.drawer = d.id;
    this.word = null;
    this.shown = new Set(); this.guessed = new Set(); this.gains = {};
    this.choices = this.pick3();
    this.phase = 'pick';
    this.clearBoard();
    r.wait(PICK_MS, () => this.begin(this.choices[0]));
    r.sync();
  }

  pick3() {
    const out = [];
    for (const cat of shuffle(Object.keys(WORDS))) {
      const free = WORDS[cat].filter((w) => !this.used.has(w));
      if (free.length) out.push({ cat, text: shuffle(free)[0] });
      if (out.length === 3) return out;
    }
    this.used.clear();
    return this.pick3();
  }

  begin(word) {
    this.word = word;
    this.used.add(word.text);
    this.phase = 'draw';
    const ms = this.set.seconds * 1000, n = split(word.text).length;
    this.hintTimers = (n >= 5 ? [0.5, 0.75] : n >= 3 ? [0.6] : []).map((f) => setTimeout(() => {
      this.shown.add(shuffle([...Array(n).keys()].filter((i) => !this.shown.has(i)))[0]);
      this.room.sync();
    }, ms * f));
    this.room.wait(ms, () => this.reveal('หมดเวลา'));
    this.room.sync();
  }

  reveal(note) {
    this.hintTimers.forEach(clearTimeout);
    const all = this.room.players.filter((p) => p.id !== this.drawer && (p.online || this.guessed.has(p.id))).length;
    if (this.guessed.size) this.gains[this.drawer] = Math.round((80 * this.guessed.size) / all);
    this.room.players.forEach((p) => { p.score += this.gains[p.id] || 0; });
    this.phase = 'reveal';
    this.note = note;
    this.room.wait(REVEAL_MS, () => this.nextTurn());
    this.room.sync();
  }

  finish() { this.phase = 'end'; this.drawer = null; this.room.stopWait(); this.room.sync(); }
  destroy() { this.hintTimers.forEach(clearTimeout); }

  handle(p, m) {
    if (p.id !== this.drawer) return;
    if (m.t === 'pick' && this.phase === 'pick' && Object.hasOwn(this.choices, m.i)) return this.begin(this.choices[m.i]);
    if (this.phase !== 'draw') return;
    if (m.t === 's') this.stroke(p, m);
    if (m.t === 'clear') this.clearBoard();
    if (m.t === 'undo' && this.strokes.length) {
      this.points -= this.strokes.pop().p.length;
      this.room.cast({ t: 'strokes', list: this.strokes });
    }
  }

  stroke(p, m) {
    if (!Number.isInteger(m.id) || !Array.isArray(m.p) || m.p.length % 2 || m.p.length > 2000) return;
    if (!m.p.every((n) => Number.isInteger(n) && n >= -50 && n <= 1050) || this.points + m.p.length > MAX_POINTS) return;
    let s = this.strokes[this.strokes.length - 1];
    if (!s || s.id !== m.id) {
      if (!/^#[0-9a-f]{6}$/i.test(m.c) || !(m.w >= 1 && m.w <= 80)) return;
      s = { id: m.id, c: m.c, w: m.w, p: [] };
      this.strokes.push(s);
    }
    s.p.push(...m.p);
    this.points += m.p.length;
    this.room.cast({ t: 's', id: s.id, c: s.c, w: s.w, p: m.p }, p);
  }
  clearBoard() { this.strokes = []; this.points = 0; this.room.cast({ t: 'strokes', list: [] }); }

  // คืน true เมื่อจัดการข้อความแล้ว ไม่ต้องส่งต่อเป็นแชต
  chat(p, text) {
    if (this.phase === 'pick') return p.id === this.drawer; // กันคนวาดหลุดปาก
    if (this.phase !== 'draw') return false;
    if (p.id === this.drawer || this.guessed.has(p.id)) return true;
    const a = normalize(text), b = normalize(this.word.text);
    if (a === b) {
      this.guessed.add(p.id);
      this.gains[p.id] = 40 + Math.round((60 * Math.max(0, this.room.endsAt - Date.now())) / this.room.total);
      this.room.say(`${p.name} ทายถูกแล้ว`, 'good');
      this.room.sync();
      this.check();
      return true;
    }
    if (a.includes(b)) { p.send({ t: 'chat', kind: 'near', text: 'มีคำตอบอยู่ในนั้น พิมพ์เฉพาะคำตอบ' }); return true; }
    if (b.length >= 4 && distance(a, b) <= 1) { p.send({ t: 'chat', kind: 'near', text: `"${text}" ใกล้มากแล้ว` }); return true; }
    return false;
  }

  check() {
    if (this.phase !== 'draw') return;
    const rest = this.room.online().filter((p) => p.id !== this.drawer);
    if (rest.length && rest.every((p) => this.guessed.has(p.id))) this.reveal('ทายถูกครบทุกคน');
  }
  joined(p) { p.send({ t: 'strokes', list: this.strokes }); }
  left() { this.check(); }
  gone(p) {
    if (p.id !== this.drawer) return;
    if (this.phase === 'pick') this.nextTurn();
    if (this.phase === 'draw') this.reveal(`${p.name} หลุดไป ข้ามตานี้`);
  }

  view(p) {
    const knows = this.phase === 'reveal' || p.id === this.drawer || this.guessed?.has(p.id);
    return {
      phase: this.phase, round: this.round, rounds: this.set.rounds, drawer: this.drawer, note: this.note,
      choices: this.phase === 'pick' && p.id === this.drawer ? this.choices : null,
      cat: this.word?.cat, word: this.word && knows ? this.word.text : null,
      hint: this.word ? split(this.word.text).map((c, i) => (this.shown.has(i) ? c : null)) : null,
      guessed: [...this.guessed], gains: this.phase === 'reveal' ? this.gains : {},
    };
  }
}
module.exports = Draw;
