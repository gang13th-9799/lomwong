// จดโต๊ะเก็บไว้แล้วกู้คืน: เกมอ้างไพ่ใบเดียวกันจากหลายที่ (มือ, ไพ่ที่ทุกคนเห็น) จึงต้องจำการอ้างซ้ำด้วย
const { Room } = require('./room');

function freeze(root, skip) {
  const nodes = [], seen = new Map();
  const enc = (v) => {
    if (v === null || typeof v !== 'object') return typeof v === 'function' ? null : v;
    if (v === skip) return null;
    if (!seen.has(v)) {
      const i = nodes.length, node = [];
      seen.set(v, i); nodes.push(node);
      if (Array.isArray(v)) node.push('a', v.map(enc));
      else if (v instanceof Set) node.push('s', [...v].map(enc));
      else node.push('o', Object.entries(v).filter(([, x]) => x !== undefined && typeof x !== 'function').map(([k, x]) => [k, enc(x)]));
    }
    return { $: seen.get(v) };
  };
  return { root: enc(root), nodes };
}
function thaw({ root, nodes }) {
  const made = nodes.map(([type]) => (type === 'a' ? [] : type === 's' ? new Set() : {}));
  const dec = (v) => (v !== null && typeof v === 'object' ? made[v.$] : v);
  nodes.forEach(([type, items], i) => {
    if (type === 'a') items.forEach((x) => made[i].push(dec(x)));
    else if (type === 's') items.forEach((x) => made[i].add(dec(x)));
    else items.forEach(([k, x]) => { made[i][k] = dec(x); });
  });
  return dec(root);
}

function pack(r) {
  return freeze({
    code: r.code, gameId: r.gameId, saved: r.saved, nextId: r.nextId, hostId: r.hostId,
    left: r.total ? Math.max(0, r.endsAt - Date.now()) : 0, total: r.total,
    players: r.players.map(({ send, goneTimer, ...p }) => p),
    game: r.game ? { ...r.game, room: undefined } : null,
  }, r);
}
const BACK_MS = 45000; // เวลารอให้ทุกคนต่อกลับหลังกู้โต๊ะ ก่อนระบบเล่นแทน
function unpack(data, book, onChange) {
  const d = thaw(data), r = new Room(d.code, book);
  Object.assign(r, { gameId: d.gameId, saved: d.saved, nextId: d.nextId, hostId: d.hostId, onChange, graceUntil: Date.now() + BACK_MS });
  r.players = d.players.map((p) => ({ ...p, send: () => {}, online: !!p.bot }));
  if (d.game) {
    r.game = Object.assign(Object.create(Room.GAMES[d.gameId].prototype), d.game, { room: r });
    if (d.total) { r.wait(Math.max(d.left, BACK_MS), () => r.game.auto()); r.total = Math.max(d.total, BACK_MS); }
  }
  for (const p of r.players) if (!p.bot) p.goneTimer = setTimeout(() => r.gone(p), BACK_MS);
  return r;
}
module.exports = { freeze, thaw, pack, unpack, BACK_MS };
