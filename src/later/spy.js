// จับสายลับ: ทุกคนเห็นคำลับบนกระดาน 12 คำ ยกเว้นสายลับ
const WORDS = require('./words');
const { normalize, shuffle } = require('../text');
const DEAL_MS = 25000, CLUE_MS = 45000, VOTE_MS = 40000, GUESS_MS = 30000;

class Spy {
  static min = 3;
  // ค่าแรกคือค่าเริ่มต้น
  static options = { mode: ['type', 'speak'], laps: [2, 1], talk: [90, 60, 180], spies: [1, 2] };

  constructor(room, settings) { this.room = room; this.set = settings; this.usedWords = new Set(); }

  start() {
    const r = this.room;
    if (r.online().length < Spy.min) return r.toLobby('เหลือผู้เล่นไม่พอ กลับมาที่วงก่อน');
    this.seats = shuffle(r.online().map((p) => p.id));
    this.cat = shuffle(Object.keys(WORDS).filter((c) => c !== this.cat))[0];
    this.board = shuffle(WORDS[this.cat]).slice(0, 12);
    const fresh = this.board.filter((w) => !this.usedWords.has(w));
    this.secret = shuffle(fresh.length ? fresh : this.board)[0];
    this.usedWords.add(this.secret);
    this.spies = shuffle(this.seats).slice(0, this.set.spies === 2 && this.seats.length >= 6 ? 2 : 1);
    this.ready = new Set();
    this.clues = {};
    this.votes = {};
    this.turn = 0;
    this.caught = null;
    this.result = null;
    this.phase = 'deal';
    r.wait(DEAL_MS, () => this.startClues());
    r.sync();
  }

  active() { return this.seats.filter((id) => this.room.get(id)?.online); }
  turnId() { return this.phase === 'clue' ? this.seats[this.turn % this.seats.length] : null; }

  startClues() { this.phase = 'clue'; this.turn = -1; this.nextClue(); }
  nextClue() {
    do this.turn++; while (this.turn < this.seats.length * this.set.laps && !this.room.get(this.turnId())?.online);
    if (this.turn >= this.seats.length * this.set.laps) return this.startTalk();
    this.room.wait(CLUE_MS, () => this.giveClue(this.set.mode === 'type' ? '(ไม่ทัน)' : null));
    this.room.sync();
  }
  giveClue(text) {
    if (text) (this.clues[this.turnId()] ||= []).push(text);
    this.nextClue();
  }

  startTalk() {
    this.phase = 'talk';
    this.ready.clear();
    this.room.wait(this.set.talk * 1000, () => this.startVote());
    this.room.sync();
  }
  startVote() {
    this.phase = 'vote';
    this.room.wait(VOTE_MS, () => this.count());
    this.room.sync();
  }

  count() {
    const tally = {};
    Object.values(this.votes).forEach((id) => { tally[id] = (tally[id] || 0) + 1; });
    const top = Math.max(0, ...Object.values(tally));
    const lead = Object.keys(tally).filter((id) => tally[id] === top).map(Number);
    if (lead.length !== 1) return this.finish('escape', lead.length ? 'คะแนนโหวตเสมอกัน สายลับรอด' : 'ไม่มีใครโหวต สายลับรอด');
    this.caught = lead[0];
    const name = this.room.get(this.caught)?.name;
    if (!this.spies.includes(this.caught)) return this.finish('escape', `${name} ไม่ใช่สายลับ`);
    this.phase = 'guess';
    this.room.wait(GUESS_MS, () => this.finish('caught', `จับ ${name} ได้ และเดาคำลับไม่ทัน`));
    this.room.sync();
  }

  finish(result, note) {
    this.phase = 'reveal';
    this.result = result;
    this.note = note;
    this.gains = {};
    for (const id of this.seats) {
      const spy = this.spies.includes(id), right = this.spies.includes(this.votes[id]);
      const g = spy ? { escape: 3, stolen: 2, caught: 0, void: 0 }[result]
        : result === 'void' ? 0 : (result === 'caught' ? 2 : 0) + (right ? 1 : 0);
      this.gains[id] = g;
      const p = this.room.get(id);
      if (p) p.score += g;
    }
    this.room.stopWait();
    this.room.sync();
  }

  handle(p, m, host) {
    const seated = this.seats.includes(p.id);
    if (m.t === 'next' && host && this.phase === 'reveal') return this.start();
    if (!seated) return;
    if (m.t === 'ready' && (this.phase === 'deal' || this.phase === 'talk')) {
      this.ready.add(p.id);
      this.checkReady();
    } else if (m.t === 'clue' && this.turnId() === p.id) {
      if (this.set.mode === 'speak') return this.giveClue(null);
      const text = String(m.text || '').trim().slice(0, 24), n = normalize(text);
      if (!n) return;
      // ห้ามทุกคำบนกระดานกับทุกคนเท่ากัน ไม่อย่างนั้นข้อความเตือนจะบอกใบ้คำลับให้สายลับ
      if (this.board.some((w) => n.includes(normalize(w)))) return p.send({ t: 'chat', kind: 'near', text: 'ห้ามใบ้ด้วยคำที่อยู่บนกระดาน' });
      this.giveClue(text);
    } else if (m.t === 'vote' && this.phase === 'vote' && m.id !== p.id && this.seats.includes(m.id)) {
      this.votes[p.id] = m.id;
      this.checkVotes();
    } else if (m.t === 'steal' && this.phase === 'guess' && p.id === this.caught && this.board.includes(m.word)) {
      const ok = m.word === this.secret;
      this.finish(ok ? 'stolen' : 'caught', ok ? `จับ ${p.name} ได้ แต่เดาคำลับถูก` : `จับ ${p.name} ได้ และเดาผิดเป็น "${m.word}"`);
    }
  }

  checkReady() {
    const a = this.active(), n = a.filter((id) => this.ready.has(id)).length;
    if (this.phase === 'deal' && n === a.length) return this.startClues();
    if (this.phase === 'talk' && n > a.length / 2) return this.startVote();
    this.room.sync();
  }
  checkVotes() {
    if (this.active().every((id) => this.votes[id])) return this.count();
    this.room.sync();
  }

  left() {
    if (!this.active().length) return;
    if (this.phase === 'deal' || this.phase === 'talk') this.checkReady();
    if (this.phase === 'vote') this.checkVotes();
  }
  gone(p) {
    if (this.phase === 'reveal') return;
    if (this.spies.includes(p.id) && !this.spies.some((id) => this.room.get(id)?.online)) return this.finish('void', `สายลับ (${p.name}) หลุดไป ตานี้ไม่คิดคะแนน`);
    if (this.active().length < Spy.min) return this.room.toLobby('เหลือผู้เล่นไม่พอ กลับมาที่วงก่อน');
    if (this.turnId() === p.id) this.giveClue(null);
  }

  // ช่วงผลัดกันใบ้ ห้ามคุยแทรก
  chat() { return this.phase === 'deal' || this.phase === 'clue'; }

  view(p) {
    const seated = this.seats.includes(p.id), done = this.phase === 'reveal', spy = this.spies.includes(p.id);
    return {
      phase: this.phase, mode: this.set.mode, seats: this.seats, seated, cat: this.cat, board: this.board,
      role: seated ? (spy ? 'spy' : 'crew') : 'watch',
      secret: done || (seated && !spy) ? this.secret : null,
      spyCount: this.spies.length, clues: this.clues, turn: this.turnId(),
      lap: Math.floor(Math.max(0, this.turn) / this.seats.length) + 1, laps: this.set.laps,
      ready: [...this.ready], voted: Object.keys(this.votes).map(Number), myVote: this.votes[p.id] || null,
      caught: this.caught,
      ...(done ? { spies: this.spies, votes: this.votes, result: this.result, note: this.note, gains: this.gains } : {}),
    };
  }
}
module.exports = Spy;
