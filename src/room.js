// ห้องกลางที่ทุกเกมใช้ร่วมกัน: ผู้เล่น หัวห้อง แชต ตัวจับเวลา การหลุดและกลับเข้ามา
// เกมแต่ละเกมมีเมธอด: start, handle, view และเลือกมีได้: chat, joined, left, gone, destroy
const GAMES = { dummy: require('./games/dummy'), cards: require('./games/cards') };
const { list: AVATARS, charIds, isPhoto } = require('./avatars');
const profile = require('./profile');
const GONE_MS = 15000, MAX_PLAYERS = 10, BOT_MS = 1100;
// ชิปของเล่น ไม่มีค่าเป็นเงิน หมดแล้วเติมให้ใหม่
const START_CHIPS = profile.START_CHIPS;
const BOT_COLORS = ['ฟ้า', 'แดง', 'ส้ม', 'ม่วง', 'เขียว', 'ชมพู', 'เทา', 'น้ำตาล', 'คราม', 'เหลือง']; // ตรงกับลำดับสีบนจอ

class Room {
  constructor(code, book = profile.createBook()) {
    this.code = code;
    this.book = book;
    this.players = [];
    this.nextId = 1;
    this.gameId = 'dummy';
    this.game = null;
    this.saved = {};
    this.emptySince = Date.now();
    this.endsAt = this.total = 0;
  }

  // ค่าตั้งของเกมที่เลือกอยู่ ค่าแรกในรายการคือค่าเริ่มต้น
  get settings() {
    return (this.saved[this.gameId] ||= Object.fromEntries(Object.entries(GAMES[this.gameId].options).map(([k, v]) => [k, v[0]])));
  }

  // ชิปขั้นต่ำของห้องตามค่าที่ตั้งไว้ บอทไม่ต้องมีครบ
  need(set = this.settings) { return GAMES[this.gameId].need?.(set) || 0; }
  short(p, set) { return !p.bot && p.chips < this.need(set); }

  online() { return this.players.filter((p) => p.online); }
  freeColor() {
    let c = 0;
    while (this.players.some((p) => p.color === c)) c++;
    return c;
  }
  humans() { return this.players.filter((p) => p.online && !p.bot); }
  addBot() {
    const max = GAMES[this.gameId].max || MAX_PLAYERS;
    if (this.players.length >= max) return;
    const base = `บอท${BOT_COLORS[this.freeColor() % BOT_COLORS.length]}`;
    let name = base;
    for (let n = 2; this.players.some((p) => p.name === name); n++) name = `${base} ${n}`;
    this.players.push({ id: this.nextId++, name, bot: true, send: () => {}, online: true, score: 0, chips: START_CHIPS, color: this.freeColor(), av: this.freeAvatar() });
    this.sync();
  }
  // ถ้าถึงตาบอท ให้บอทเดินทีละขั้นหลังเว้นจังหวะ
  botTick() {
    clearTimeout(this.botTimer);
    const id = this.game?.botTurn?.();
    if (!id || !this.get(id)?.bot || !this.humans().length) return;
    this.botTimer = setTimeout(() => {
      if (this.game?.botTurn() === id) this.game.handle(this.get(id), this.game.bot(id), false);
    }, this.game.botDelay?.() || BOT_MS);
  }
  // ตัวที่ขอถ้ายังว่าง ไม่งั้นตัวแรกที่ว่าง จึงไม่ซ้ำกันในโต๊ะ
  freeAvatar(want, me) {
    if (isPhoto(want)) return want;
    const taken = (i) => this.players.some((p) => p !== me && p.av === i);
    if (Number.isInteger(want) && want >= 0 && want < AVATARS.length && !taken(want)) return want;
    return charIds.find((i) => !taken(i)) ?? AVATARS.findIndex((_, i) => !taken(i));
  }
  get(id) { return this.players.find((p) => p.id === id); }

  join(key, name, send, av, chips, extra = {}) {
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'ไม่มีชื่อ';
    let p = this.players.find((x) => x.key === key) || this.players.find((x) => !x.online && x.name === name);
    if (p) {
      clearTimeout(p.goneTimer);
      if (p.online && p.send !== send) p.send({ t: 'replaced' });
      if (p.key !== key) { p.prof = this.open(key, p.name, p.chips, extra); p.chips = p.prof.chips; }
      Object.assign(p, { key, send, online: true });
      if (av !== undefined) p.av = this.freeAvatar(av, p);
    } else {
      if (this.players.length >= MAX_PLAYERS) return { error: 'ห้องนี้เต็มแล้ว (สูงสุด 10 คน)' };
      const base = name;
      const prof = this.open(key, base, chips, extra);
      // คนเปิดโต๊ะชิปไม่ถึงค่าเริ่มต้น ให้เริ่มที่ห้องถูกสุด คนที่ตามมาต้องมีชิปถึงขั้นต่ำ
      if (!this.players.length) { if (this.short(prof)) this.settings.rate = Math.min(...GAMES[this.gameId].options.rate); }
      if (prof.chips < (GAMES[this.gameId].floor || 0)) return { error: 'ชิปไม่พอ ไปขอเติมที่เคาน์เตอร์ก่อน' };
      if (this.short(prof)) return { error: `ชิปไม่พอ โต๊ะนี้ต้องมี ${this.need().toLocaleString('en-US')} ชิป คุณมี ${prof.chips.toLocaleString('en-US')}` };
      for (let n = 2; this.players.some((x) => x.name === name); n++) name = `${base} ${n}`;
      p = { id: this.nextId++, key, name, send, online: true, score: 0, prof, chips: prof.chips, color: this.freeColor(), av: this.freeAvatar(av) };
      this.players.push(p);
      this.persist(p);
      this.say(`${name} เข้าวงมาแล้ว`);
    }
    if (!this.get(this.hostId) || this.get(this.hostId).bot) this.hostId = p.id;
    this.emptySince = 0;
    this.sync();
    // เพิ่งกู้โต๊ะ: คนอื่นยังต่อกลับไม่ครบ อย่าเพิ่งเล่นแทน
    if (!(this.graceUntil > Date.now())) this.game?.joined?.(p);
    return { player: p };
  }

  open(key, name, chips, { code, pin }) {
    return this.book.open(key, { name, chips, code, pin }, (k) => this.players.some((x) => x.key === k && x.online));
  }
  // จำรูปไว้ใช้บนกระดานอันดับ (รูปที่ใส่เองใหญ่เกินไป ไม่เก็บ)
  keepFace(p) { if (isPhoto(p.av)) delete p.prof.av; else p.prof.av = p.av; }
  // ชิปบนโต๊ะคือชิปของตัวละคร เปลี่ยนเมื่อไรก็จดลงสมุด
  persist(p) {
    if (p.bot) return;
    this.keepFace(p);
    p.chips = Math.max(0, p.chips);
    if (p.prof.chips !== p.chips) { p.prof.chips = p.chips; p.prof.rev++; }
    this.book.put(p.key, p.prof);
  }
  // เกมเรียกตอนจบตา results = [{ id, exp }] โต๊ะที่มีคนจริงคนเดียวได้ครึ่ง
  award(results) {
    const real = results.map((r) => ({ p: this.get(r.id), exp: r.exp })).filter((r) => r.p && !r.p.bot);
    for (const { p, exp } of real) {
      if (p.online && exp > 0) {
        const before = profile.level(p.prof.exp).lv;
        const gain = real.length > 1 ? exp : Math.round(exp / 2);
        p.prof.exp += gain;
        p.prof.rev++;
        const lv = profile.level(p.prof.exp).lv;
        p.send({ t: 'exp', gain, lv, up: lv > before });
      }
      this.persist(p);
    }
  }
  custom(p, m) {
    p.prof.chips = p.chips;
    let err = null;
    if (m.a === 'pin') p.prof.pin = profile.validPin(m.pin);
    else if (m.a === 'restore') {
      const got = profile.decode(m.code);
      if (!got) err = 'รหัสเซฟไม่ถูกต้อง';
      else if (this.game) err = 'ใส่รหัสได้ตอนอยู่นอกเกม';
      else p.prof = { ...got, rev: Math.max(got.rev, p.prof.rev) + 1, name: p.prof.name, pin: p.prof.pin };
    } else err = profile.apply(p.prof, m, !!this.game && this.game.phase !== 'end' && !(m.a === 'refill' && !this.game.seats?.includes(p.id)));
    if (err) return p.send({ t: 'chat', kind: 'near', text: err });
    p.chips = p.prof.chips;
    this.keepFace(p);
    this.book.put(p.key, p.prof);
    this.sync();
  }

  leave(p, send) {
    if (p.send !== send || !p.online) return; // มีการเชื่อมต่อใหม่มาแทนแล้ว
    p.online = false;
    if (!this.humans().length) this.emptySince = Date.now();
    clearTimeout(p.goneTimer);
    p.goneTimer = setTimeout(() => this.gone(p), GONE_MS);
    this.sync();
    this.game?.left?.(p);
  }

  gone(p) {
    if (p.online || !this.players.includes(p) || !this.humans().length) return;
    if (p.id === this.hostId) this.hostId = this.humans()[0].id;
    if (!this.game) this.players = this.players.filter((x) => x !== p);
    this.sync();
    this.game?.gone?.(p);
  }

  handle(p, m) {
    const host = p.id === this.hostId;
    if (m.t === 'chat') {
      const text = String(m.text || '').trim().slice(0, 80);
      if (text && !this.game?.chat?.(p, text)) this.cast({ t: 'chat', name: p.name, id: p.id, text });
    } else if (m.t === 'board') {
      p.send({ t: 'board', ...this.book.board(p.key) });
    } else if (m.t === 'prof') {
      this.custom(p, m);
    } else if (m.t === 'avatar') {
      if (this.freeAvatar(m.i, p) === m.i) { p.av = m.i; this.persist(p); this.sync(); }
    } else if (m.t === 'emo') {
      if (Number.isInteger(m.i) && m.i >= 0 && m.i < 6) this.cast({ t: 'emo', id: p.id, i: m.i });
    } else if (m.t === 'lobby') {
      if (host && this.game) this.toLobby();
    } else if (this.game) {
      this.game.handle(p, m, host);
    } else if (host && m.t === 'game' && Object.hasOwn(GAMES, m.id)) {
      this.gameId = m.id;
      this.sync();
    } else if (host && m.t === 'bot') {
      this.addBot();
    } else if (host && m.t === 'unbot') {
      this.players = this.players.filter((x) => !(x.bot && x.id === m.id));
      this.sync();
    } else if (host && m.t === 'set') {
      const opts = GAMES[this.gameId].options;
      if (!Object.hasOwn(opts, m.k) || !opts[m.k].includes(m.v)) return;
      const next = { ...this.settings, [m.k]: m.v };
      if (this.need(next) > this.need() && this.short(p, next)) return p.send({ t: 'chat', kind: 'near', text: `ชิปของคุณไม่พอ ต้องมี ${this.need(next).toLocaleString('en-US')}` });
      this.settings[m.k] = m.v;
      this.sync();
    } else if (host && m.t === 'start' && this.online().length >= GAMES[this.gameId].min) {
      const short = this.online().filter((x) => this.short(x));
      if (short.length) { this.sync(); return this.say(`${short.map((x) => x.name).join(', ')} ชิปไม่พอ โต๊ะนี้ต้องมี ${this.need().toLocaleString('en-US')}`, 'near'); }
      this.players = this.online();
      this.players.forEach((x) => { x.score = 0; });
      this.game = new GAMES[this.gameId](this, { ...this.settings });
      this.game.start();
    }
  }

  toLobby(note) {
    this.stopWait();
    this.game?.destroy?.();
    this.game = null;
    clearTimeout(this.botTimer);
    if (this.humans().length) this.players = this.online();
    if (!this.get(this.hostId)) this.hostId = (this.humans()[0] || this.players[0]).id;
    if (note) this.say(note);
    this.sync();
  }

  destroy() {
    clearTimeout(this.botTimer);
    this.stopWait();
    this.game?.destroy?.();
    this.players.forEach((p) => clearTimeout(p.goneTimer));
  }

  wait(ms, fn) {
    clearTimeout(this.timer);
    this.total = ms;
    this.endsAt = Date.now() + ms;
    this.timer = setTimeout(fn, ms);
  }
  stopWait() { clearTimeout(this.timer); this.total = this.endsAt = 0; }

  cast(m, except) { this.players.forEach((p) => { if (p.online && p !== except) p.send(m); }); }
  say(text, kind = 'info') { this.cast({ t: 'chat', kind, text }); }
  sync() {
    this.players.forEach((p) => {
      if (!p.online) return;
      p.send({
        t: 'state', code: this.code, me: p.id, host: this.hostId, gameId: this.gameId,
        settings: this.settings, need: this.need(), min: GAMES[this.gameId].min, max: GAMES[this.gameId].max || MAX_PLAYERS,
        left: Math.max(0, this.endsAt - Date.now()), total: this.total,
        players: this.players.map((x) => ({ id: x.id, name: x.name, bot: !!x.bot, short: this.short(x), color: x.color, av: x.av, job: x.prof?.eq.job || 0, back: x.prof?.eq.back || 0, online: x.online, score: x.score, chips: x.id === p.id ? x.chips : undefined, lv: x.bot ? undefined : profile.level(x.prof.exp).lv })),
        prof: p.bot ? undefined : { ...p.prof, chips: p.chips, pin: p.prof.pin || '', code: profile.encode({ ...p.prof, chips: p.chips }) },
        game: this.game ? this.game.view(p) : null,
      });
    });
    this.botTick();
    this.onChange?.();
  }
}
Room.GAMES = GAMES;
Room.START_CHIPS = START_CHIPS;
module.exports = { Room };
