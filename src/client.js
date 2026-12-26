const qrcode = require('qrcode-generator');
const h = require('./ui/h');
const { Room } = require('./room');
const { createHub } = require('./hub');
const { list: AVATARS, groups: AVATAR_GROUPS, charIds, isPhoto } = require('./avatars');
const face = require('./ui/face');
const { idle: fxIdle } = require('./ui/fx-base');
const icon = require('./ui/icons');
const scene = require('./ui/scene');
const menu = require('./ui/games');
const GAMES = { dummy: require('./ui/dummy'), cards: require('./ui/cards') };
window.lwDummy = GAMES.dummy.render; // ให้สคริปต์ทดสอบจัดฉากโต๊ะได้

const app = document.getElementById('app');
const raw = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} } };
// หน้าเว็บบนอินเทอร์เน็ตมีหน้าเข้าเกม: google, guest, offline แต่ละแบบเก็บตัวละครคนละช่อง ไม่ปนกัน (แอปกับวง Wi-Fi ออฟไลน์อยู่แล้ว)
const WEB = !!window.LW_DB && !window.LWHost;
const mode = WEB ? raw.get('lw-mode') || '' : '';
const uid = raw.get('lw-uid') || '';
const PERSONAL = [...require('./transfer').KEYS, 'lw-resume', 'lw-tables', 'lw-room', 'lw-seat'];
const prefix = mode === 'offline' ? 'off:' : mode === 'google' ? `g:${uid}:` : '';
const slot = (k) => (PERSONAL.includes(k) ? prefix + k : k);
const store = { get: (k) => raw.get(slot(k)), set: (k, v) => { raw.set(slot(k), v); if (mode === 'google' && ['lw-me', 'lw-pin', 'lw-name', 'lw-av'].includes(k)) syncSoon(); } };
const account = require('./account');
const transfer = require('./transfer');
const { createOnline, rand } = require('./online');
const sound = require('./ui/sound.js');
const P = require('./profile');
const profileUI = require('./ui/profile');
const counterUI = require('./ui/counter');
const boardUI = require('./ui/board');
const key = store.get('lw-key') || Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
store.set('lw-key', key);
const onServer = location.protocol.startsWith('http') && !window.LW_DB;
const app_ = window.LWHost; // มีเฉพาะในแอป Android: เครื่องนี้เป็นตัวกลางให้เพื่อน

let st = null, ws = null, info = window.LWHost ? { lan: true, rooms: [] } : null, local = null, screen = 'games', joinArgs = null;
let myName = store.get('lw-name') || '', codeText = null;
let names = JSON.parse(store.get('lw-names') || '[""]');
const saved = store.get('lw-av');
let av = isPhoto(saved) ? saved : saved === null ? charIds[0] : Number(saved);
let avs = JSON.parse(store.get('lw-avs') || JSON.stringify([0, 8, 2, 9].map((i) => charIds[i])));
let chips = Number(store.get('lw-chips') || Room.START_CHIPS);
const RATES = [100, 500, 1000, 5000];
let rate = Number(store.get('lw-rate') || 500);
if (!RATES.includes(rate)) rate = 500;
const keepChips = (m) => { const mine = m.players.find((x) => x.id === m.me)?.chips; if (mine !== undefined && mine !== chips) store.set('lw-chips', (chips = mine)); };
let target = Number(store.get('lw-target') || 0);
// เกมที่เลือกจากหน้าแรก และค่าตั้งโต๊ะของไพ่สี (โหมดเครื่องเดียว)
let gameId = Object.hasOwn(Room.GAMES, store.get('lw-game') || '') ? store.get('lw-game') : 'dummy';
const opt = { stack: 0, target: 0, rate: 500, ...JSON.parse(store.get('lw-cards') || '{}') };
// ชิปขั้นต่ำของห้อง ต่ำกว่าห้องถูกสุด (FLOOR) ต้องไปขอเติมที่เคาน์เตอร์
const { need: needOf, floor: FLOOR } = Room.GAMES.dummy;
const floorOf = () => Room.GAMES[gameId].floor || 0;
const num = (n) => n.toLocaleString('en-US');
const purse = () => mine().chips;
const broke = () => { if (purse() >= floorOf()) return false; openCounter('top'); toast('ชิปไม่พอเล่น ขอเติมที่เคาน์เตอร์ได้เลย'); return true; };
const can = (r, t) => needOf({ rate: r, target: t }) <= purse();
// ชิปพอสำหรับค่าตั้งของเกมที่เลือกอยู่ไหม
const afford = (game, set) => (Room.GAMES[game].need?.(set) || 0) <= purse();
let bots = Number(store.get('lw-bots') ?? 1);
// สมุดตัวละครของเครื่องนี้ (ใช้ตอนเป็นเครื่องเปิดห้อง) และสำเนาตัวละครของเราเอง
let book = P.createBook(() => store.get('lw-book'), (t) => store.set('lw-book', t));
// หน้าเว็บบน GitHub Pages: ไม่มีเซิร์ฟเวอร์ ใช้ Firebase ส่งข้อความ เครื่องคนเปิดโต๊ะเป็นตัวกลาง
let online = null, cloudBook = null;
if (window.LW_DB && !app_ && mode !== 'offline') {
  let table = store.get('lw-table');
  if (!table) store.set('lw-table', (table = rand(20)));
  let secret = store.get('lw-secret');
  if (!secret) store.set('lw-secret', (secret = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))));
  online = createOnline(window.LW_DB, table, secret);
  online.lost(stepDown);
}
const bridge = app_ || online?.bridge;
// ---------- หน้าเข้าเกมและบัญชี ----------
const GOOGLE = window.LW_GOOGLE; // ค่าตั้ง Firebase (online.json) ยังไม่มีก็ยังล็อกอินไม่ได้
const GOOGLE_BONUS = 100000; // ชิปต้อนรับ ให้ครั้งเดียวตอนบัญชีนั้นล็อกอินครั้งแรก
let synced = false, syncTimer = null, busy = false;
const fire = () => account.firebase(GOOGLE);
const record = (get) => ({ key: get('lw-key'), me: get('lw-me'), pin: get('lw-pin'), name: get('lw-name'), av: get('lw-av') });
const revOf = (code) => P.decode(code || '')?.rev ?? -1;
const fill = (put, data) => { for (const [k, v] of Object.entries(data)) if (v !== null && v !== undefined) put(`lw-${k}`, String(v)); const p = P.decode(data.me || ''); if (p) put('lw-chips', String(p.chips)); };
// เขียนขึ้นบัญชีหลังอ่านของเดิมแล้วเท่านั้น จะได้ไม่เอาตัวละครเปล่าไปทับ
function syncSoon() { clearTimeout(syncTimer); if (synced) syncTimer = setTimeout(push, 1500); }
async function push() {
  try { const user = await (await fire()).user(); if (user?.uid === uid) await account.cloud(window.LW_DB, user, record(store.get)); } catch {}
}
async function startAccount() {
  if (mode !== 'google' || !GOOGLE) return;
  try {
    const user = await (await fire()).user();
    if (user?.uid !== uid) { raw.set('lw-mode', null); return location.reload(); }
    const saved = await account.cloud(window.LW_DB, user);
    // เล่นจากเครื่องอื่นมาแล้วของในบัญชีใหม่กว่า
    if (saved && revOf(saved.me) > revOf(store.get('lw-me')) && !joinArgs && !local) { fill((k, v) => raw.set(prefix + k, v), saved); return location.reload(); }
    synced = true; push();
  } catch { toast('ยังต่อบัญชี Google ไม่ได้ ข้อมูลจะเก็บในเครื่องก่อน'); }
}
async function enterAs(next) {
  if (mode === 'google' && next !== 'google' && GOOGLE) { await push(); try { await (await fire()).signOut(); } catch {} }
  raw.set('lw-mode', next); location.reload();
}
async function enterGoogle() {
  if (!GOOGLE) return toast('ล็อกอิน Google ยังตั้งค่าไม่เสร็จ เล่นแบบ Guest ไปก่อน');
  if (busy) return;
  busy = true;
  try {
    const user = await (await fire()).signIn();
    const put = (k, v) => raw.set(`g:${user.uid}:${k}`, v);
    const saved = await account.cloud(window.LW_DB, user);
    if (saved) fill(put, saved);
    else if (!raw.get(`g:${user.uid}:lw-me`)) {
      // บัญชีใหม่: ย้ายตัวละคร Guest ในเครื่องนี้เข้าบัญชี (ย้าย ไม่ใช่สำเนา ชิปจะได้ไม่เป็นสองชุด)
      fill(put, record(raw.get));
      for (const k of ['lw-key', 'lw-me', 'lw-pin', 'lw-chips']) raw.set(k, null);
      if (!raw.get(`g:${user.uid}:lw-name`)) put('lw-name', user.name.slice(0, 16));
      const p = P.decode(raw.get(`g:${user.uid}:lw-me`) || '') || P.fresh(Number(raw.get(`g:${user.uid}:lw-chips`) || Room.START_CHIPS));
      p.chips += GOOGLE_BONUS; p.rev++;
      put('lw-me', P.encode(p)); put('lw-chips', String(p.chips));
      raw.set('lw-welcome', String(GOOGLE_BONUS));
    }
    raw.set('lw-uid', user.uid); raw.set('lw-mode', 'google'); location.reload();
  } catch (e) {
    busy = false;
    toast(String(e?.code || '').includes('popup') ? 'หน้าต่างล็อกอินถูกปิด ลองอีกครั้ง หรือเปิดลิงก์ใน Chrome' : 'ล็อกอินไม่ได้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง');
  }
}
// ย้ายข้อมูลออฟไลน์ไปเครื่องใหม่ (ตอนมีอินเทอร์เน็ต)
function moveData() {
  const off = { get: (k) => raw.get(`off:${k}`), set: (k, v) => raw.set(`off:${k}`, v) };
  const out = h('p', { class: 'movecode', 'aria-live': 'polite' });
  const code = h('input', { class: 'code', maxlength: 11, placeholder: 'รหัสย้ายเครื่อง', autocapitalize: 'characters' });
  const box = h('div', { class: 'popup', role: 'dialog', 'aria-label': 'ย้ายข้อมูลออฟไลน์', onclick: (e) => e.target === box && box.remove() },
    h('div', { class: 'sheet move' }, h('div', { class: 'row' }, h('h2', { class: 'grow' }, 'ย้ายข้อมูลออฟไลน์'), h('button', { onclick: () => box.remove() }, 'ปิด')),
      h('p', { class: 'sub' }, 'ทั้งสองเครื่องต้องต่ออินเทอร์เน็ต รหัสใช้ได้ครั้งเดียว ภายใน 24 ชั่วโมง'),
      h('h3', null, 'เครื่องเก่า'),
      h('button', { class: 'go mvsend', onclick: async (e) => {
        e.target.disabled = true;
        try { out.textContent = await transfer.send(window.LW_DB, off.get); } catch { e.target.disabled = false; toast('ส่งไม่ได้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง'); }
      } }, 'ขอรหัสย้ายเครื่อง'), out,
      h('h3', null, 'เครื่องใหม่ (ข้อมูลออฟไลน์เดิมในเครื่องนี้จะถูกแทนที่)'), code,
      h('button', { class: 'mvrecv', onclick: async () => {
        if (!code.value.trim()) return toast('ใส่รหัสก่อน');
        try { await transfer.receive(window.LW_DB, code.value, off.set); raw.set('lw-mode', 'offline'); location.reload(); }
        catch { toast('รับข้อมูลไม่ได้ เช็กรหัสและอินเทอร์เน็ตอีกครั้ง'); }
      } }, 'รับข้อมูลเข้าเครื่องนี้')));
  document.querySelector('.popup')?.remove();
  document.body.append(box);
}
const loadCloudBook = () => (cloudBook ||= online.loadBook().then((text) => {
  book = P.createBook(() => text, online.saveBook);
}, () => { cloudBook = null; }));
let myCode = store.get('lw-me') || '', myPin = store.get('lw-pin') || '';
const mine = () => P.decode(myCode) || P.fresh(chips);
function keepProfile(prof) {
  if (!prof) return;
  store.set('lw-me', (myCode = prof.code));
  store.set('lw-pin', (myPin = prof.pin));
  if (prof.chips !== chips) store.set('lw-chips', (chips = prof.chips));
}
const refreshUI = () => { profileUI.refresh(); counterUI.refresh(); };
// หน้าตัวละครและเคาน์เตอร์: อยู่ในโต๊ะส่งคำสั่งให้เครื่องเปิดห้อง นอกโต๊ะแก้สำเนาในเครื่องแล้วค่อยส่งตอนเข้าโต๊ะ
function access() {
  const owner = () => local?.players[0];
  return {
    counter: () => openCounter(),
    board: openBoard,
    get: () => (local ? { ...owner().prof, chips: owner().chips } : st?.prof || mine()),
    pin: () => (local ? owner().prof.pin || '' : st?.prof?.pin || myPin),
    inGame: () => (local ? !!local.room.game && local.room.game.phase !== 'end' : !!st?.game && st.game.phase !== 'end'),
    say: toast,
    av: () => (local ? owner().av : st ? st.players.find((p) => p.id === st.me)?.av : avs[0]),
    taken: () => (local ? local.room.players.filter((p) => p !== owner()) : st ? st.players.filter((p) => p.id !== st.me) : []).map((p) => p.av),
    pick: pickMine,
    act: act_,
  };
}
const openProfile = () => profileUI.open(access());
const openCounter = (tab) => counterUI.open(access(), tab);
// เลือกรูปหรือตัวละครพื้นฐานของเราเอง: ถอดชุดอาชีพออกด้วย ไม่อย่างนั้นรูปใหม่ไม่ขึ้น
function pickMine(v) {
  av = avs[0] = v; store.set('lw-av', v); store.set('lw-avs', JSON.stringify(avs));
  if (local) local.room.handle(local.players[0], { t: 'avatar', i: v }); else if (st) send({ t: 'avatar', i: v });
  if ((local ? local.players[0].prof : st?.prof || mine()).eq.job) act_({ a: 'wear', slot: 'job', i: 0 });
  if (!st) draw();
  refreshUI();
}
function act_(m) {
      const owner = () => local?.players[0];
      if (local || st) { if (local) local.room.handle(owner(), { t: 'prof', ...m }); else send({ t: 'prof', ...m }); return; }
      let p = mine();
      if (m.a === 'pin') store.set('lw-pin', (myPin = m.pin));
      else if (m.a === 'restore') { const got = P.decode(m.code); p = { ...got, rev: Math.max(got.rev, p.rev) + 1 }; }
      else { const err = P.apply(p, m); if (err) return toast(err); }
      store.set('lw-me', (myCode = P.encode(p)));
      store.set('lw-chips', (chips = p.chips));
      refreshUI();
      draw();
}
function gained(m) { fxIdle(() => toast(m.up ? `+${m.gain} EXP ขึ้นเลเวล ${m.lv}! 🎉` : `+${m.gain} EXP`)); }
const meButton = () => h('button', { class: 'mebtn', 'aria-label': 'ตัวละครของฉัน', title: 'ตัวละครของฉัน', onclick: openProfile }, '👤');
// อันดับของทุกคนที่เคยเล่นกับเครื่องเปิดห้อง: ในโต๊ะถามห้อง หน้าแรกของเครื่องเพื่อนใช้ /info นอกนั้นอ่านสมุดในเครื่อง
let ranks = null;
function openBoard() {
  const remote = !!st || (onServer && !local);
  ranks = null;
  const own = () => { const p = local ? { ...local.players[0].prof, chips: local.players[0].chips } : mine(); return { ...p, av: typeof avs[0] === 'number' ? avs[0] : undefined, name: myName.trim() || names[0].trim() || p.name || 'คุณ' }; };
  boardUI.open(() => {
    if (!remote) return book.board(key, { [key]: own() });
    if (st || !info?.board) return ranks;
    const tag = (r) => ({ ...r, me: !!myName.trim() && r.name === myName.trim() });
    return { king: info.board.king.map(tag), beggar: info.board.beggar.map(tag) };
  });
  if (st) send({ t: 'board' }); else if (remote || online) loadInfo().then(boardUI.refresh);
}
const cupButton = () => h('button', { class: 'cupbtn', 'aria-label': 'กระดานจัดอันดับ', title: 'กระดานจัดอันดับ', onclick: openBoard }, icon('cup'));
const coinButton = () => h('button', { class: 'coinbtn', 'aria-label': 'เคาน์เตอร์แลกชิป', onclick: () => openCounter() }, icon('coin'), num(mine().chips));
const stamp = (m) => { m.deadline = m.total ? Date.now() + m.left : 0; return m; };

function toast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; t.style.display = 'block';
  clearTimeout(t.timer); t.timer = setTimeout(() => { t.style.display = 'none'; }, 2500);
}

// ปุ่มที่ต้องแตะสองครั้ง (บางเบราว์เซอร์ปิด confirm())
function twice(btn, ask, act) {
  if (btn.dataset.armed) return act();
  btn.dataset.armed = '1';
  btn.textContent = ask;
}

// ---------- โหมดเครื่องเดียว: ห้องทำงานในเบราว์เซอร์ ส่งเครื่องต่อกัน ----------
window.lwRoom = () => local?.room; // ให้สคริปต์ทดสอบจัดไพ่ได้
function startLocal(list) {
  const room = new Room('เครื่องเดียว', book);
  room.gameId = gameId;
  local = { room, views: {}, players: [], seen: null, last: null, pending: false };
  list.forEach((n, i) => {
    let p = null;
    const send = (m) => {
      if (m.t === 'state') { local.views[m.me] = stamp(m); if (i === 0) { keepChips(m); keepProfile(m.prof); } schedule(); }
      else if (m.t === 'exp') { if (i === 0) gained(m); }
      else if (m.text && m.kind !== 'info') toast(m.text);
    };
    p = room.join(i === 0 ? key : `local:${n}`, n, send, avs[i], i === 0 ? chips : undefined, i === 0 ? { code: myCode, pin: myPin } : {}).player;
    local.players.push(p);
    if (!i && gameId === 'dummy') room.handle(p, { t: 'set', k: 'rate', v: RATES[0] }); // คนที่สองเป็นต้นไปเข้าได้ก่อน แล้วเช็กชิปตอนเริ่มเกม
  });
  for (let i = 0; i < bots; i++) room.handle(local.players[0], { t: 'bot' });
  // หลายคนใช้เครื่องเดียวต้องเสียเวลาส่งเครื่อง จึงไม่จับเวลา
  if (list.length > 1) room.handle(local.players[0], { t: 'set', k: 'seconds', v: 0 });
  for (const [k, v] of Object.entries(gameId === 'dummy' ? { rate, target } : opt)) room.handle(local.players[0], { t: 'set', k, v });
  room.handle(local.players[0], { t: 'start' });
  if (!room.game) { room.destroy(); local = null; draw(); } // มีคนชิปไม่พอ กลับไปหน้าตั้งโต๊ะ
}
function schedule() {
  if (local && !local.pending) { local.pending = true; queueMicrotask(() => { if (local) { local.pending = false; draw(); } }); }
}

// ---------- แอป Android: โต๊ะทั้งหมดอยู่ในแอป เพื่อนต่อเข้ามาทาง Wi-Fi ----------
let hub = null;
// ---------- กันโต๊ะหาย: เครื่องเปิดโต๊ะจดโต๊ะไว้ เปิดใหม่กู้ได้ และออนไลน์เพื่อนรับช่วงได้ ----------
const KEEP_MS = 6 * 3600 * 1000;
const json = (k) => { try { return JSON.parse(store.get(k)); } catch { return null; } };
let saveTimer = null;
function keepSoon() { saveTimer ||= setTimeout(keepNow, 700); }
function keepNow() {
  clearTimeout(saveTimer); saveTimer = null;
  if (!hub) return;
  const rooms = hub.snapshot();
  store.set('lw-tables', JSON.stringify({ at: Date.now(), rooms }));
  if (online) for (const r of rooms) online.save(r.code, r.data);
}
window.addEventListener('pagehide', keepNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) keepNow(); });
async function resume() {
  const me = json('lw-resume'), kept = json('lw-tables');
  const invite = new URLSearchParams(location.search).get('r');
  if ((WEB && !mode) || !me || !bridge || Date.now() - me.at > KEEP_MS || (invite && invite !== me.code)) return;
  const table = kept?.rooms.find((r) => r.code === me.code);
  if (online && me.guest) return void (connect(me.args));
  if (!table) return;
  if (online) {
    if (await online.takenBy(me.code).catch(() => null)) return void connect(me.args); // เพื่อนรับโต๊ะไปแล้ว กลับเข้าเป็นผู้เล่น
    await loadCloudBook();
  }
  if (joinArgs || local) return;
  hostHub();
  try { hub.restore(table.data); } catch { return store.set('lw-resume', ''); } // โต๊ะจากเกมรุ่นเก่ากู้ไม่ได้
  if (online) online.bridge.claim(me.code).catch(() => {});
  publish();
  connect(me.args);
}
function stepDown(code) {
  if (!hub?.has(code)) return;
  hub.drop(code);
  keepNow();
  if (joinArgs?.room === code) { toast('เพื่อนรับโต๊ะไปแล้ว กำลังเข้าเป็นผู้เล่น'); const args = joinArgs, sock = ws; ws = null; sock?.close(); connect(args); }
}
// เครื่องเพื่อน: เจ้าของโต๊ะเงียบ คนถัดไปรับช่วงได้ ถ้ายังไม่กดอีกครึ่งนาที ใครก็กดได้
let lostAt = 0, taking = false;
function canTake() {
  if (!online || !st || !lostAt || hub?.has(st.code) || json('lw-seat')?.code !== st.code) return false;
  const next = st.players.find((p) => !p.bot && p.online && p.id !== st.host);
  return next?.id === st.me || Date.now() - lostAt > 30000;
}
async function takeOver() {
  if (taking) return;
  taking = true;
  const { code } = st, args = { ...joinArgs, room: code };
  try {
    const data = await online.fetchCopy(code, json('lw-seat').key);
    await loadCloudBook();
    const sock = ws; ws = null; sock?.close();
    hostHub();
    hub.restore(data, st.me);
    await online.bridge.claim(code);
    lostAt = 0;
    keepNow(); publish(); connect(args);
  } catch { toast('ยังรับโต๊ะไม่ได้ ลองอีกครั้ง'); if (!ws && joinArgs) connect(joinArgs); }
  taking = false;
  draw();
}
function lostBar() {
  if (!online || !st || !lostAt) return null;
  return h('div', { class: 'lostbar', role: 'alert' }, h('span', null, 'คนเปิดโต๊ะหลุด กำลังรอ'),
    canTake() ? h('button', { class: 'go takeover', onclick: takeOver }, 'รับเป็นเจ้าของโต๊ะ') : null);
}
function hostHub() {
  if (hub) return hub;
  hub = createHub(book, keepSoon);
  const guests = new Map();
  window.lwNet = {
    open: (id) => guests.set(id, hub.connect((m) => bridge.send(id, JSON.stringify(m)))),
    message: (id, raw) => guests.get(id)?.message(raw),
    close: (id) => { guests.get(id)?.close(); guests.delete(id); },
  };
  bridge.start();
  setInterval(publish, 3000);
  publish();
  return hub;
}
function publish() {
  const before = info?.url;
  const rooms = hub.list();
  info = { lan: !!app_, url: bridge.url() || null, rooms, board: hub.board() };
  bridge.setInfo(JSON.stringify(info));
  if (info.url !== before && st && !st.game) draw(); // เปิด hotspot ทีหลัง QR ต้องขึ้นเอง
  bridge.keepOn(info.rooms.length > 0 || !!local?.room.game); // ไม่มีใครเล่นก็ปล่อยให้จอดับได้
}
// ทำตัวเหมือน WebSocket สำหรับคนที่ถือเครื่องตัวกลาง
function localSocket() {
  const sock = { readyState: 1 };
  const conn = hostHub().connect((m) => queueMicrotask(() => sock.onmessage?.({ data: JSON.stringify(m) })));
  sock.send = (raw) => conn.message(raw);
  sock.close = () => conn.close();
  queueMicrotask(() => sock.onopen?.());
  return sock;
}

// ---------- โหมดหลายเครื่อง ----------
function connect(args) {
  joinArgs = args;
  // ออนไลน์: โต๊ะใหม่ หรือโต๊ะที่เครื่องนี้เปิดเอง = เป็นตัวกลาง นอกนั้นเข้าโต๊ะเพื่อน
  const own = online && (!args.room || hub?.has(args.room));
  if (own && !hub) { loadCloudBook().then(() => { if (joinArgs === args) { hostHub(); connect(args); } }); return; }
  ws = app_ || own ? localSocket() : online ? online.guestSocket(String(args.room)) : new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  const sock = ws;
  ws.onopen = () => sock.send(JSON.stringify({ t: 'join', key, chips, save: myCode, pin: myPin, ...joinArgs }));
  sock.onkey = (key) => { if (joinArgs?.room) store.set('lw-seat', JSON.stringify({ code: String(joinArgs.room), key })); };
  ws.onmessage = (e) => {
    if (ws !== sock) return;
    const m = JSON.parse(e.data);
    if (m.t === 'exp') gained(m);
    else if (m.t === 'state') { st = stamp(m); keepChips(m); keepProfile(m.prof); refreshUI(); if (own && joinArgs.room !== m.code) queueMicrotask(publish); joinArgs.room = m.code; store.set('lw-room', m.code); lostAt = 0; if (bridge) store.set('lw-resume', JSON.stringify({ code: m.code, args: joinArgs, guest: !own, at: Date.now() })); draw(); }
    else if (m.t === 'board') { ranks = m; boardUI.refresh(); }
    else if (m.t === 'nojoin') {
      if (!m.wait || !st) { toast(m.text); return leave(); }
      // นั่งอยู่แล้วแต่เจ้าของโต๊ะยังไม่ตอบ: รอต่อ ไม่เด้งออก
      lostAt ||= Date.now(); draw();
      setTimeout(() => { if (ws === sock && joinArgs) connect(joinArgs); }, 3000);
    }
    else if (m.t === 'replaced') { leave(); toast('ชื่อนี้เปิดจากเครื่องอื่นแล้ว'); }
    else if (m.text) toast(m.text);
  };
  ws.onclose = () => { if (ws === sock && joinArgs) { toast('หลุดจากวง กำลังต่อใหม่'); if (st) { lostAt ||= Date.now(); draw(); } setTimeout(() => { if (ws === sock && joinArgs) connect(joinArgs); }, 1500); } };
}
function leave() {
  store.set('lw-resume', ''); lostAt = 0;
  const sock = ws; ws = null; joinArgs = null; st = null; local?.room.destroy(); local = null; screen = 'home2';
  store.set('lw-room', ''); sock?.close(); draw(); loadInfo(); // วาดหน้าแรกทันที รายการโต๊ะค่อยตามมา
}
const send = (m) => ws?.readyState === 1 && ws.send(JSON.stringify(m));

function join(room) {
  if (broke()) return;
  if (!myName.trim()) return toast('ใส่ชื่อก่อน');
  store.set('lw-name', myName);
  connect({ name: myName, av, room, game: gameId });
}
async function loadInfo() {
  if (app_) return draw(); // แอปยังไม่เปิดเซิร์ฟเวอร์จนกว่าจะเปิดโต๊ะ ประหยัดแบต
  if (online) { info ||= { lan: false, rooms: [] }; await loadCloudBook(); info.board = book.board(); }
  if (onServer) { try { info = await (await fetch('/info')).json(); } catch { info = null; } }
  const seen = JSON.stringify(info);
  if (!st && !local && seen !== lastSeen) { lastSeen = seen; draw(); } // วาดใหม่เมื่อรายการโต๊ะเปลี่ยนจริง
}
let lastSeen = '';

// ---------- หน้าจอ ----------
// ---------- หน้าต่างเลือกรูป ----------
// ลอยอยู่นอก #app เพื่อไม่ให้การวาดจอใหม่ (ตอนเพื่อนเข้าวง) ปิดหน้าต่างทิ้ง
function choose(chosen, taken, pick) {
  const close = () => box.remove();
  const done = (v) => { close(); pick(v); };
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (e) => e.target.files[0] && shrink(e.target.files[0], done) });
  const box = h('div', { class: 'popup', role: 'dialog', 'aria-label': 'เลือกรูปของคุณ', onclick: (e) => e.target === box && close() },
    h('div', { class: 'sheet' },
      h('div', { class: 'row' }, h('h2', { class: 'grow' }, 'เลือกรูปของคุณ'), h('button', { onclick: close }, 'ปิด')),
      h('button', { class: 'go', onclick: () => file.click() }, 'ใช้รูปของฉันเอง'), file,
      AVATAR_GROUPS.map(([title, ids]) => [h('h3', null, title), h('div', { class: 'avatars' }, ids.map((i) => h('button', {
        'aria-pressed': chosen === i, disabled: taken.includes(i), onclick: () => done(i) }, face(i))))])));
  document.querySelector('.popup')?.remove();
  document.body.append(box);
}
// ตัดกลางเป็นจัตุรัส 96px ให้เล็กพอส่งหากันในวง
function shrink(file, done) {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    const side = Math.min(img.width, img.height), c = document.createElement('canvas');
    c.width = c.height = 96;
    c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 96, 96);
    URL.revokeObjectURL(url);
    const out = c.toDataURL('image/jpeg', 0.7);
    if (isPhoto(out)) done(out); else toast('ใช้รูปนี้ไม่ได้ ลองรูปอื่น');
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('เปิดรูปนี้ไม่ได้ ลองรูปอื่น'); };
  img.src = url;
}
const myFace = (value, taken, pick, job) => h('button', { class: 'avatar', 'aria-label': 'เปลี่ยนรูป', onclick: () => choose(value, taken, pick) }, face(value, job));
// เปิดมาเลือกเกมก่อน เพื่อนที่สแกน QR หรือเปิดลิงก์ที่ระบุเกม (#dummy) เข้าหน้าเปิดโต๊ะของเกมนั้นเลย
const hashed = menu.list.find((g) => g.ready && location.hash === `#${g.id}`);
if (hashed) gameId = hashed.id;
if (new URLSearchParams(location.search).get('r') || hashed) screen = 'home';
const afterEntry = screen;
if (WEB && !mode) screen = 'entry';
const MODE_NAME = { google: 'Google', guest: 'Guest', offline: 'ออฟไลน์' };
const modeButton = () => (WEB ? h('button', { class: 'modebtn', 'aria-label': 'เปลี่ยนวิธีเข้าเกม', onclick: () => { screen = 'entry'; draw(); } }, MODE_NAME[mode]) : null);
function entry() {
  const way = (ico, title, sub, go, main) => h('button', { class: `way ${main ? 'go' : ''}`, 'aria-label': title, onclick: go }, icon(ico), h('span', null, h('b', null, title), h('small', null, sub)));
  // โหลดตัวล็อกอินรอไว้ กดแล้วหน้าต่าง Google จะเด้งทันที ไม่โดนเบราว์เซอร์บล็อก
  if (GOOGLE && navigator.onLine) fire().catch(() => {});
  const pick = (next) => () => { if (mode !== next) return enterAs(next); screen = afterEntry; draw(); };
  return [
    scene(), h('div', { class: 'corner-btns' }, mode ? h('button', { class: 'tohome', onclick: () => { screen = 'games'; draw(); } }, icon('back'), 'ย้อนกลับ') : null, fullButton()),
    h('div', { class: 'homebox' }, h('h1', null, 'ล้อมวง'),
      way('me', 'เข้าด้วย Google', `ครั้งแรกรับ ${num(GOOGLE_BONUS)} ชิป ตัวละครตามไปทุกเครื่อง`, mode === 'google' ? pick('google') : enterGoogle, true),
      way('door', 'เข้าแบบ Guest', 'เล่นออนไลน์ได้เลย ข้อมูลอยู่ในเครื่องนี้', pick('guest')),
      way('bot', 'เล่นออฟไลน์', 'ไม่ใช้เน็ต ข้อมูลแยกจากออนไลน์', pick('offline')),
      h('button', { class: 'movelink', onclick: moveData }, 'ย้ายข้อมูลออฟไลน์ไปเครื่องใหม่')),
  ];
}
function games() {
  const pick = (g) => { if (!g.ready) return toast(`${g.name} ยังทำไม่เสร็จ รอเล่นเร็วๆ นี้`); gameId = g.id; store.set('lw-game', g.id); screen = 'home'; draw(); loadInfo(); };
  return [h('header', { class: 'bar gamesbar' }, h('h1', null, 'ล้อมวง'), h('span', { class: 'ask' }, 'เลือกเกมที่จะเล่น'), modeButton(), coinButton(), cupButton(), meButton(), fullButton()), menu.deskSign(() => openCounter()), menu.posters(pick)];
}
function home() {
  if (screen === 'entry') return entry();
  if (screen === 'games') return games();
  if (screen === 'pass') {
    const dummy = gameId === 'dummy', max = Room.GAMES[gameId].max || 10;
    if (!can(rate, target)) target = 0;
    if (!can(rate, target)) rate = RATES.filter((r) => can(r, 0)).pop() || RATES[0];
    if (!dummy && !afford(gameId, opt)) opt.target = 0;
    if (!dummy && !afford(gameId, opt)) opt.rate = [...Room.GAMES[gameId].options.rate].sort((a, b) => b - a).find((v) => afford(gameId, { ...opt, rate: v })) ?? 0;
    bots = Math.max(0, Math.min(bots, max - names.length), 2 - names.length);
    return [h('div', { class: 'setup' },
      h('section', { class: 'panel' }, h('h3', null, 'ผู้เล่นในเครื่องนี้ (แตะรูปเพื่อเปลี่ยน)'),
      names.map((n, i) => h('div', { class: 'row' },
        myFace(avs[i], names.flatMap((_, k) => (k !== i ? [avs[k]] : [])), (v) => { if (!i) return pickMine(v); avs[i] = v; draw(); }, i ? 0 : mine().eq.job),
        h('div', { class: 'grow' }, h('input', { value: n, placeholder: names.length > 1 ? `คนที่ ${i + 1}` : 'ชื่อของคุณ', maxlength: 16, oninput: (e) => { names[i] = e.target.value; } })))),
      h('div', { class: 'row' },
        h('button', { disabled: names.length >= 4, onclick: () => { names.push(''); draw(); } }, 'เพิ่มคน'),
        h('button', { disabled: names.length <= 1, onclick: () => { names.pop(); draw(); } }, 'ลดคน')),
      h('div', { class: 'row' }, h('span', null, 'บอท'), Array.from({ length: max }, (_, n) => h('button', {
        'aria-pressed': bots === n, disabled: n + names.length > max || n + names.length < 2, onclick: () => { bots = n; draw(); } }, String(n)))),
      ),
      dummy ? h('section', { class: 'panel' }, h('h3', null, 'ตั้งโต๊ะ'),
      h('div', { class: 'row' }, h('span', null, `1K (50 แต้ม) = กี่ชิป (คุณมี 🪙 ${num(purse())})`), RATES.map((v) => h('button', {
        'aria-pressed': rate === v, disabled: !can(v, 0), onclick: () => { rate = v; if (!can(v, target)) target = 0; store.set('lw-rate', v); draw(); } }, v.toLocaleString('en-US')))),
      h('div', { class: 'row' }, h('span', null, 'แบบเล่น'), [[0, 'เกมเดียวจบ'], [500, 'สะสม 500'], [1000, 'สะสม 1000']].map(([v, text]) => h('button', {
        'aria-pressed': target === v, disabled: !can(rate, v), onclick: () => { target = v; store.set('lw-target', v); draw(); } }, text))),
      h('p', { class: 'sub' }, `ห้องนี้ต้องมีชิปอย่างน้อย ${num(needOf({ rate, target }))}`),
      ) : h('section', { class: 'panel' }, h('h3', null, 'ตั้งโต๊ะ'),
        Object.entries(GAMES[gameId].options).filter(([k]) => k !== 'seconds').map(([k, [text, values]]) => h('div', { class: 'row' }, h('span', null, text),
          Object.entries(values).map(([v, t]) => h('button', { 'aria-pressed': opt[k] === Number(v), disabled: opt[k] !== Number(v) && !afford(gameId, { ...opt, [k]: Number(v) }), onclick: () => { opt[k] = Number(v); store.set('lw-cards', JSON.stringify(opt)); draw(); } }, t)))),
        h('p', { class: 'sub' }, `ห้องนี้ต้องมีชิปอย่างน้อย ${num(Room.GAMES[gameId].need?.(opt) || 0)} (คุณมี 🪙 ${num(purse())})`)),
      h('div', { class: 'row wide' }, h('button', { onclick: () => { screen = 'home'; draw(); } }, 'กลับ'),
        h('button', { class: 'go grow', onclick: () => { if (broke()) return; store.set('lw-names', JSON.stringify(names)); store.set('lw-bots', bots); store.set('lw-avs', JSON.stringify(avs)); startLocal(names.map((n, i) => n.trim() || (names.length > 1 ? `คนที่ ${i + 1}` : 'คุณ'))); } }, 'เริ่มเกม')))];
  }
  // เพื่อนที่สแกน QR หรือเปิดลิงก์เชิญ ไปหน้าเข้าโต๊ะเลย ไม่ต้องเลือกอะไร
  const invite = new URLSearchParams(location.search).get('r'), net = (onServer || bridge) && info;
  const joining = net && (screen === 'join' || (invite && screen !== 'home2'));
  const back = () => { screen = joining ? 'home2' : 'games'; draw(); };
  // ทางเลือกหลัก: ไอคอน ชื่อ และคำอธิบายสั้นๆ ว่าใช้ตอนไหน
  const way = (ico, title, sub, go, main) => h('button', { class: `way ${main ? 'go' : ''}`, 'aria-label': title, onclick: go }, icon(ico), h('span', null, h('b', null, title), h('small', null, sub)));
  const named = (go) => { if (net && !myName.trim()) { toast('ใส่ชื่อก่อน'); app.querySelector('.who1 input')?.focus(); return; } go(); };
  const me = net ? h('div', { class: 'who1' }, myFace(av, [], pickMine, mine().eq.job),
    h('label', null, h('small', null, 'ชื่อของคุณ (แตะรูปเพื่อเปลี่ยนรูป)'), h('input', { value: myName, maxlength: 16, placeholder: 'ชื่อของคุณ', oninput: (e) => { myName = e.target.value; } }))) : null;
  const rooms = net ? info.rooms : [];
  const ways = () => [
    net ? way('plus', 'เปิดโต๊ะใหม่', 'สร้างโต๊ะ แล้วชวนเพื่อนสแกนเข้ามา', () => named(() => join('')), true) : null,
    net ? way('door', 'เข้าโต๊ะเพื่อน', rooms.length ? `มี ${rooms.length} โต๊ะเปิดรออยู่` : 'ใช้รหัส 4 หลักจากเพื่อน', () => { screen = 'join'; draw(); }) : null,
    way('bot', 'เล่นกับบอท', 'เล่นคนเดียว หรือผลัดกันเล่นเครื่องเดียว', () => { screen = 'pass'; draw(); }, !net),
  ];
  const enter = () => {
    const code = h('input', { class: 'code', inputmode: 'numeric', maxlength: 4, placeholder: 'รหัสโต๊ะ 4 หลัก', value: codeText ?? invite ?? store.get('lw-room') ?? '', oninput: (e) => { codeText = e.target.value; } });
    return [
      h('label', { class: 'codebox' }, h('small', null, 'รหัสโต๊ะ 4 หลัก (ดูได้จากจอเพื่อนที่เปิดโต๊ะ)'), code),
      h('button', { class: 'go', onclick: () => named(() => (code.value.trim() ? join(code.value.trim()) : (toast('ใส่รหัสโต๊ะก่อน'), code.focus()))) }, 'เข้าโต๊ะ'),
      rooms.length ? h('div', { class: 'list' }, h('small', null, 'หรือแตะโต๊ะที่เปิดอยู่'),
        rooms.map((r) => h('button', { class: 'way', disabled: r.need > purse(), onclick: () => named(() => join(r.code)) }, icon('door'), h('span', null, h('b', null, `โต๊ะของ ${r.host || '?'}`),
          h('small', null, `${GAMES[r.game].name}, ${r.count} คน, รหัส ${r.code}${r.need ? `, ต้องมีชิป ${num(r.need)}` : ''}`))))) : null,
    ];
  };
  return [
    scene(), h('div', { class: 'corner-btns' }, joining ? h('button', { class: 'tohome', onclick: back }, icon('back'), 'ย้อนกลับ') : menu.backButton(back), fullButton()),
    h('div', { class: 'homebox' }, h('h1', null, joining ? 'เข้าโต๊ะเพื่อน' : GAMES[gameId].name), me, joining ? enter() : ways(),
      info?.apk ? h('a', { href: '/lomwong.apk', class: 'sub' }, 'ติดตั้งแอปลงเครื่องนี้ (Android)') : null),
  ];
}

function rules(ui) { return h('details', null, h('summary', null, 'กติกา'), h('ul', null, ui.rules.map((r) => h('li', null, r)))); }
// หน้าต่างกติกาตอนเล่น: ลอยอยู่นอก #app เหมือนหน้าต่างบันทึก
function showRules(ui) {
  document.querySelector('.popup')?.remove();
  const box = h('div', { class: 'popup', role: 'dialog', 'aria-label': 'กติกา', onclick: (e) => e.target === box && box.remove() },
    h('div', { class: 'sheet' }, h('div', { class: 'row' }, h('h2', { class: 'grow' }, 'กติกา'), h('button', { onclick: () => box.remove() }, 'ปิด')),
      h('ul', null, ui.rules.map((r) => h('li', null, r)))));
  document.body.append(box);
}
// เต็มจอ: ใช้ทั้งหน้าเว็บ หน้าต่างลอยจึงขึ้นด้วย บางแอปและ iPhone ไม่ยอมให้ จึงบอกทางออกแทนการเงียบ
const inFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
async function toggleFull() {
  const d = document, el = d.documentElement;
  try {
    if (inFull()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else await (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
  } catch { toast('หน้านี้ขยายเต็มจอไม่ได้ ลองเปิดลิงก์ใน Chrome'); }
}
function fullButton() {
  const label = inFull() ? 'ออกจากเต็มจอ' : 'เต็มจอ';
  return h('button', { class: 'fullbtn', 'aria-label': label, title: label, onclick: toggleFull }, icon(inFull() ? 'unfull' : 'full'));
}
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => draw());
// แถบบนของโต๊ะ: เงื่อนไขห้องด้านซ้าย ปุ่มรองรวมกันด้านขวา
function bar(ui, view, ask, exit) {
  return h('header', { class: 'bar' }, h('span', { class: 'grow' }, `${ui.name}: ${ui.info(view)}`),
    h('button', { class: 'rulebtn', 'aria-label': 'กติกา', title: 'กติกา', onclick: () => showRules(ui) }, icon('book')),
    ui.logIcon(view),
    h('button', { class: 'sndbtn', 'aria-label': 'เปิดปิดเสียง', title: 'เปิดปิดเสียง', onclick: (e) => { sound.toggle(); e.currentTarget.replaceChildren(icon(sound.muted() ? 'mute' : 'sound')); } }, icon(sound.muted() ? 'mute' : 'sound')),
    meButton(),
    fullButton(),
    exit ? h('button', { class: 'exit', 'aria-label': ask, title: ask, onclick: (e) => twice(e.currentTarget, 'แตะอีกครั้ง', exit) }, icon('close')) : null);
}

function lobby() {
  const host = st.me === st.host, ui = GAMES[st.gameId];
  const link = info?.url ? `${info.url}/?r=${st.code}` : app_ ? 'http://localhost' : online ? `${online.bridge.url()}/?r=${st.code}` : `${location.origin}/?r=${st.code}`;
  const noIp = !online && /\/\/(localhost|127\.)/.test(link); // ลิงก์นี้เพื่อนเปิดไม่ได้
  const qr = h('div', { class: 'qr' });
  const q = qrcode(0, 'M'); q.addData(link); q.make();
  qr.innerHTML = q.createSvgTag({ scalable: true, margin: 0 });
  return [h('div', { class: 'setup' },
    h('section', { class: 'panel' }, h('h2', null, `โต๊ะ ${st.code}: ${ui.name}`), noIp ? (app_ ? [h('p', { class: 'note' }, 'เครื่อง Host เปิด hotspot แล้วกดปุ่มสร้าง QR code ให้เพื่อนสแกน'),
      h('button', { class: 'go mkqr', onclick: () => {
        const url = app_.url() || null;
        if (!url) return toast('ยังไม่เจอ hotspot เปิดก่อนแล้วกดอีกครั้ง');
        info = { ...info, url }; draw();
      } }, 'สร้าง QR code')] : h('p', { class: 'note' }, 'ยังหาที่อยู่ของเครื่องนี้ไม่เจอ เปิด hotspot แล้วรอสักครู่')) : [qr, h('p', { class: 'sub' }, `สแกน หรือเปิด ${link}`)],
    ),
    h('section', { class: 'panel' }, h('h3', null, 'ผู้เล่น'),
    h('div', { class: 'list' }, st.players.map((p) => h('div', { class: 'row' }, h('span', { class: 'mini' }, face(p.av, p.job)), h('span', { class: 'grow' }, `${p.name}${p.lv ? ` Lv.${p.lv}` : ''}${p.id === st.host ? ' (หัวห้อง)' : ''}${p.online ? '' : ' (หลุด)'}${p.id === st.me ? ` 🪙 ${p.chips.toLocaleString('en-US')}` : ''}${p.short ? ' ชิปไม่พอ' : ''}`),
      host && p.bot ? h('button', { onclick: () => send({ t: 'unbot', id: p.id }) }, 'เอาออก') : null))),
    h('div', { class: 'row' }, myFace(st.players.find((p) => p.id === st.me)?.av, st.players.filter((p) => p.id !== st.me).map((p) => p.av),
      pickMine, st.prof?.eq.job), h('span', { class: 'sub grow' }, 'แตะรูปเพื่อเปลี่ยน'), h('button', { onclick: openProfile }, '👤 ตัวละคร'), h('button', { onclick: () => openCounter() }, '🪙 เคาน์เตอร์'), cupButton()),
    host ? h('button', { disabled: st.players.length >= st.max, onclick: () => send({ t: 'bot' }) }, 'เพิ่มบอท') : null,
    ),
    h('section', { class: 'panel wide' }, h('h3', null, 'ตั้งโต๊ะ'),
    st.need ? h('p', { class: 'sub' }, `โต๊ะนี้ต้องมีชิปอย่างน้อย ${num(st.need)}`) : null,
    host ? Object.entries(ui.options).map(([k, [label, values]]) => h('div', { class: 'row' }, h('span', null, label),
      Object.entries(values).map(([v, text]) => h('button', { 'aria-pressed': st.settings[k] === Number(v), disabled: k !== 'seconds' && st.settings[k] !== Number(v) && !afford(st.gameId, { ...st.settings, [k]: Number(v) }), onclick: () => send({ t: 'set', k, v: Number(v) }) }, text)))) : null,
    host ? h('button', { class: 'go', disabled: st.players.length < st.min, onclick: () => send({ t: 'start' }) }, st.players.length < st.min ? 'รอเพื่อน หรือเพิ่มบอท' : 'เริ่มเกม')
      : h('p', { class: 'sub' }, 'รอหัวห้องเริ่มเกม'),
    rules(ui), h('button', { onclick: leave }, 'ออกจากโต๊ะ')))];
}

function localScreen() {
  const room = local.room, game = room.game;
  if (!game) { room.destroy(); local = null; screen = 'pass'; return home(); } // ชิปไม่พอเล่นตาต่อไป: กลับไปเลือกห้องที่ถูกลง
  const solo = local.players.length === 1;
  const turn = game.phase === 'end' ? local.players[0].id : game.id();
  const human = local.players.find((p) => p.id === turn);
  if (game.phase === 'end') local.seen = null;
  else if (!solo && human && local.seen !== turn) {
    return [h('div', { class: 'cover' }, h('h1', null, `ส่งเครื่องให้ ${human.name}`), h('p', { class: 'sub' }, game.note || 'คนอื่นห้ามดูนะ'),
      h('button', { class: 'go', onclick: () => { local.seen = turn; draw(); } }, `ฉันคือ ${human.name} เปิดไพ่`))];
  }
  if (human) local.last = human;
  // ตาบอท: คนที่ถือเครื่องอยู่คือคนที่เพิ่งเล่น จึงโชว์มุมมองของคนนั้น
  const me = human || local.last || (solo ? local.players[0] : null);
  if (!me) return [h('div', { class: 'cover' }, h('h2', null, `${room.get(turn).name} กำลังเล่น`))];
  const view = local.views[me.id];
  const ui = GAMES[view.gameId];
  return [bar(ui, view, 'เลิกเล่น (คะแนนจะหายหมด)', leave), ui.render(view, (m) => room.handle(me, m), draw)];
}

function draw() {
  // วาดใหม่แล้วคืนเคอร์เซอร์ให้ช่องที่กำลังพิมพ์ ไม่อย่างนั้นรายการโต๊ะจะไม่ขึ้นหลังใส่ชื่อ
  const typing = document.activeElement?.tagName === 'INPUT' ? document.activeElement.placeholder : null;
  let out;
  if (local) out = localScreen();
  else if (!st || screen === 'entry') out = home();
  else if (!st.game) out = lobby();
  else {
    const ui = GAMES[st.gameId];
    out = [bar(ui, st, 'จบเกม', st.me === st.host ? () => send({ t: 'lobby' }) : null), ui.render(st, send, draw)];
  }
  app.replaceChildren(...[out, lostBar()].flat(Infinity).filter(Boolean));
  if (local) refreshUI();
  app.classList.toggle('game', !!app.querySelector('.bar:not(.gamesbar)'));
  if (typing) app.querySelector(`input[placeholder="${typing}"]`)?.focus();
}
// นับถอยหลัง
let warned = null;
setInterval(() => {
  for (const el of document.querySelectorAll('.clock')) {
    const left = Math.max(0, el.dataset.end - Date.now());
    el.textContent = Math.ceil(left / 1000);
    el.style.setProperty('--left', left / el.dataset.total);
    el.classList.toggle('hurry', left < 15000);
    // เหลือ 15 วินาทีในตาของเรา: เตือนครั้งเดียว
    if (el.dataset.mine && left > 0 && left <= 15000 && warned !== el.dataset.end) {
      warned = el.dataset.end; sound.play('hurry');
      const t = h('div', { class: 'hurrynote', role: 'alert' }, '⏰ เหลือ 15 วินาที!');
      document.body.append(t); setTimeout(() => t.remove(), 3500);
    }
  }
}, 1000); // วินาทีละครั้งพอ ประหยัดแบต
window.addEventListener('beforeunload', (e) => { if (local?.room.game) e.preventDefault(); });
draw();
loadInfo();
resume().finally(startAccount);
if (raw.get('lw-welcome')) { toast(`รับชิปโบนัส ${num(Number(raw.get('lw-welcome')))} ชิปแล้ว`); raw.set('lw-welcome', null); }
// เก็บหน้าเกมไว้ในเครื่อง เปิดเล่นออฟไลน์ได้แม้ไม่มีอินเทอร์เน็ต
if (WEB && navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(() => {});
setInterval(async () => {
  if (lostAt && st) draw(); // ปุ่มรับโต๊ะอาจเพิ่งกดได้
  if (!st && !local && ['home', 'home2', 'join'].includes(screen)) loadInfo();
  if (st && !st.game && (onServer || app_)) {
    try { const next = app_ ? { ...info, url: app_.url() || null } : await (await fetch('/info')).json(); if (next.url !== info?.url) { info = next; draw(); } } catch {}
  }
}, 5000);
