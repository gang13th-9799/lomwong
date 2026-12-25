// เล่นออนไลน์ผ่าน Firebase Realtime Database (REST + EventSource ไม่ต้องใช้ SDK)
// เครื่องคนเปิดโต๊ะเป็นตัวกลางเหมือนแอป Android, Firebase แค่ส่งข้อความต่อและเก็บสมุดตัวละคร
const rand = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => (v % 36).toString(36)).join('');
// สำเนาโต๊ะมีไพ่ในมือทุกคน จึงเข้ารหัสก่อนขึ้นฐานข้อมูล กุญแจส่งให้เฉพาะคนในโต๊ะ
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const aes = (key) => crypto.subtle.importKey('raw', un64(key), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function seal(key, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const out = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(key), new TextEncoder().encode(JSON.stringify(value)));
  return `${b64(iv)}.${b64(new Uint8Array(out))}`;
}
async function unseal(key, text) {
  const [iv, data] = text.split('.').map(un64);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await aes(key), data)));
}

function createOnline(db, table, secret) {
  const url = (path) => `${db.replace(/\/+$/, '')}/lw/${path}.json`;
  const req = (method, path, body) => fetch(url(path), { method, body: body === undefined ? undefined : JSON.stringify(body) })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  // ส่งทีละข้อความตามลำดับ ข้อความใหม่จะได้ไม่แซงข้อความเก่า
  const queue = () => { let last = Promise.resolve(); return (job) => (last = last.then(job, job).catch(() => {})); };
  // ฟังกล่องข้อความ: เรียก got ตามลำดับแล้วลบทิ้ง
  function inbox(path, got) {
    const es = new EventSource(url(path)), seen = new Set();
    const take = (id, v) => { if (v == null || seen.has(id)) return; seen.add(id); req('DELETE', `${path}/${id}`).catch(() => {}); got(v); };
    const on = (e) => {
      const { path: at, data } = JSON.parse(e.data);
      if (data == null) return;
      if (at === '/') Object.keys(data).sort().forEach((k) => take(k, data[k]));
      else take(at.slice(1), data);
    };
    es.addEventListener('put', on); es.addEventListener('patch', on);
    return es;
  }

  // ---------- เครื่องเปิดโต๊ะ: หน้าตาเดียวกับสะพานของแอป Android ----------
  let started = false, lock = null, onLost = () => {};
  const guests = new Map(); // guestId -> { n, seen, q }
  const codes = new Set();
  let serial = 0;
  const net = () => window.lwNet;
  const drop = (gid) => { const g = guests.get(gid); if (!g) return; guests.delete(gid); net().close(g.n); };
  const bridge = {
    start() {
      if (started) return;
      started = true;
      const base = `t_${table}`;
      req('DELETE', base).catch(() => {}).then(() => {
        req('PUT', `${base}/alive`, Date.now()).catch(() => {});
        inbox(`${base}/up`, ({ g, k, d }) => {
          let x = guests.get(g);
          if (k === 'o') {
            drop(g); x = { n: ++serial, seen: Date.now(), q: queue() }; guests.set(g, x); net().open(x.n);
            x.q(() => req('POST', `${base}/down/${g}`, { k: 'key', d: secret }));
            return;
          }
          if (!x) return void req('POST', `${base}/down/${g}`, { k: 'gone' }).catch(() => {});
          x.seen = Date.now();
          if (k === 'm') net().message(x.n, d);
          else if (k === 'c') drop(g);
        });
      });
      setInterval(() => {
        req('PUT', `${base}/alive`, Date.now()).catch(() => {});
        for (const [gid, x] of guests) if (Date.now() - x.seen > 90000) drop(gid);
        // มีเพื่อนรับโต๊ะไปแล้ว (เราหลุดไปนาน) ต้องวางมือ
        for (const code of codes) takenBy(code).then((id) => { if (id) { codes.delete(code); onLost(code); } }, () => {});
      }, 10000);
    },
    url: () => `${location.origin}${location.pathname}`.replace(/\/(index\.html)?$/, ''),
    send(n, text) {
      for (const [gid, x] of guests) if (x.n === n) x.q(() => req('POST', `t_${table}/down/${gid}`, { k: 'm', d: text }));
    },
    // ประกาศรหัสโต๊ะ ให้เพื่อนหาโต๊ะเจอจากเลข 4 หลัก
    setInfo(json) {
      for (const { code } of JSON.parse(json).rooms) {
        if (codes.has(code)) continue;
        codes.add(code);
        req('PUT', `c_${code}`, table).catch(() => codes.delete(code));
      }
    },
    claim(code) {
      codes.add(code);
      // จดว่ารับต่อจากใคร รหัสโต๊ะที่บังเอิญซ้ำกับคนอื่นจะได้ไม่ทำให้โต๊ะเดิมถูกปิด
      return owner(code).then((from) => (from && from !== table ? req('PUT', `m_${code}`, { from, to: table }) : null)).then(() => req('PUT', `c_${code}`, table));
    },
    keepOn(on) {
      if (on && !lock && navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { lock = l; l.addEventListener('release', () => { lock = null; }); }).catch(() => {});
      if (!on && lock) { lock.release(); lock = null; }
    },
  };

  // ---------- สำเนาโต๊ะ ให้เพื่อนรับช่วงได้ ----------
  const owner = (code) => req('GET', `c_${encodeURIComponent(code)}`);
  // มีคนรับโต๊ะนี้ไปจากเครื่องเราหรือเปล่า
  const takenBy = async (code) => {
    const [id, move] = await Promise.all([owner(code), req('GET', `m_${encodeURIComponent(code)}`)]);
    return move && move.from === table && move.to === id && id !== table ? id : null;
  };
  const saving = queue(), sent = new Map();
  const save = (code, data) => saving(async () => {
    const text = JSON.stringify(data.nodes);
    if (sent.get(code) === text) return;
    const id = await owner(code);
    if (id && id !== table) return;
    await req('PUT', `s_${code}`, await seal(secret, data));
    sent.set(code, text);
  });
  const fetchCopy = (code, key) => req('GET', `s_${encodeURIComponent(code)}`).then((text) => unseal(key, text));

  // ---------- เครื่องเพื่อน: ทำตัวเหมือน WebSocket ----------
  function guestSocket(code) {
    const gid = rand(16), q = queue();
    const sock = { readyState: 0 };
    let es = null, host = null, ping = null, answered = false, wait = null, beat = null, stale = 0;
    const up = (k, d) => q(() => req('POST', `t_${host}/up`, { g: gid, k, ...(d === undefined ? {} : { d }) }));
    const end = (silent) => {
      if (sock.readyState === 3) return;
      sock.readyState = 3;
      es?.close(); clearInterval(ping); clearTimeout(wait);
      window.removeEventListener('pagehide', bye);
      if (!silent) sock.onclose?.();
    };
    const bye = () => { if (host) navigator.sendBeacon(url(`t_${host}/up`), JSON.stringify({ g: gid, k: 'c' })); };
    const nojoin = (text) => { sock.onmessage?.({ data: JSON.stringify({ t: 'nojoin', text, wait: true }) }); end(true); };
    sock.send = (raw) => { up('m', raw); };
    sock.close = () => { if (sock.readyState === 1) up('c'); end(true); };
    req('GET', `c_${encodeURIComponent(code)}`).then((id) => {
      if (sock.readyState === 3) return;
      if (!id || id === table) return nojoin(`ไม่พบโต๊ะ ${code} เช็กรหัสอีกที`);
      host = id;
      es = inbox(`t_${host}/down/${gid}`, ({ k, d }) => {
        if (k === 'gone') return end();
        answered = true; clearTimeout(wait);
        if (k === 'key') return void sock.onkey?.(d);
        sock.onmessage?.({ data: d });
      });
      up('o');
      sock.readyState = 1;
      window.addEventListener('pagehide', bye);
      sock.onopen?.();
      wait = setTimeout(() => { if (!answered) nojoin('โต๊ะนี้ไม่ตอบ คนเปิดโต๊ะต้องเปิดหน้าเกมค้างไว้'); }, 15000);
      ping = setInterval(() => {
        up('p');
        req('GET', `t_${host}/alive`).then((v) => { stale = v === beat ? stale + 1 : 0; beat = v; if (stale >= 3) end(); }).catch(() => {});
      }, 10000);
    }).catch(() => { sock.readyState = 3; sock.onclose?.(); });
    return sock;
  }

  // ---------- สมุดตัวละครกลาง (กระดานอันดับไม่หายเมื่อปิดหน้า) ----------
  let saved = {};
  const loadBook = () => req('GET', 'book').then((all) => {
    saved = all || {};
    return JSON.stringify(Object.fromEntries(Object.entries(saved).map(([k, v]) => [k, JSON.parse(v)])));
  });
  function saveBook(text) {
    const all = JSON.parse(text), changed = {};
    for (const [k, p] of Object.entries(all)) { const v = JSON.stringify(p); if (saved[k] !== v) changed[k] = saved[k] = v; }
    for (const k of Object.keys(saved)) if (!(k in all)) { changed[k] = null; delete saved[k]; }
    if (Object.keys(changed).length) req('PATCH', 'book', changed).catch(() => {});
  }

  return { bridge, guestSocket, loadBook, saveBook, save, fetchCopy, takenBy, lost: (fn) => { onLost = fn; } };
}
module.exports = { createOnline, rand };
