// ย้ายข้อมูลออฟไลน์ไปเครื่องใหม่: ฝากขึ้นอินเทอร์เน็ตแบบเข้ารหัสด้วยรหัสที่ให้ผู้เล่น รับแล้วลบทิ้ง
// ข้อมูลออฟไลน์ไปได้แค่ช่องออฟไลน์ของเครื่องใหม่ ไม่ปนกับออนไลน์
const KEYS = ['lw-me', 'lw-pin', 'lw-chips', 'lw-book', 'lw-key', 'lw-name', 'lw-av', 'lw-avs', 'lw-names'];
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // ตัดตัวที่อ่านสับสน (0 O 1 I L)
const DAY = 24 * 3600 * 1000;
const enc = new TextEncoder();
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const clean = (code) => String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');

async function box(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('lomwong-move'), iterations: 200000 }, base, 384));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { key, path: `x_${Array.from(bits.slice(32), (v) => v.toString(16).padStart(2, '0')).join('')}` };
}
const req = (db, path, method, body) => fetch(`${db.replace(/\/+$/, '')}/lw/${path}.json`, { method, body }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });

// get/set = ช่องเก็บออฟไลน์ของเครื่องนี้
async function send(db, get) {
  const code = Array.from(crypto.getRandomValues(new Uint8Array(10)), (v) => ABC[v % ABC.length]).join('');
  const { key, path } = await box(code);
  const data = { at: Date.now(), values: Object.fromEntries(KEYS.map((k) => [k, get(k)]).filter(([, v]) => v !== null)) };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const out = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(data)));
  await req(db, path, 'PUT', JSON.stringify(`${b64(iv)}.${b64(new Uint8Array(out))}`));
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}
async function receive(db, typed, set) {
  const { key, path } = await box(clean(typed));
  const text = await req(db, path, 'GET');
  if (!text) throw new Error('none');
  const [iv, body] = text.split('.').map(un64);
  const data = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, body)));
  if (Date.now() - data.at > DAY) { await req(db, path, 'DELETE'); throw new Error('old'); }
  for (const k of KEYS) set(k, data.values[k] ?? null);
  await req(db, path, 'DELETE').catch(() => {});
}
module.exports = { send, receive, KEYS };
