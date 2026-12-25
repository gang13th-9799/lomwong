// เล่นออนไลน์ผ่าน Firebase Realtime Database (REST + EventSource ไม่ต้องใช้ SDK)
// เครื่องคนเปิดโต๊ะเป็นตัวกลางเหมือนแอป Android, Firebase แค่ส่งข้อความต่อและเก็บสมุดตัวละคร
const rand = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => (v % 36).toString(36)).join('');

function createOnline(db, table) {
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
  let started = false, lock = null;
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
          if (k === 'o') { drop(g); x = { n: ++serial, seen: Date.now(), q: queue() }; guests.set(g, x); net().open(x.n); return; }
          if (!x) return void req('POST', `${base}/down/${g}`, { k: 'gone' }).catch(() => {});
          x.seen = Date.now();
          if (k === 'm') net().message(x.n, d);
          else if (k === 'c') drop(g);
        });
      });
      setInterval(() => {
        req('PUT', `${base}/alive`, Date.now()).catch(() => {});
        for (const [gid, x] of guests) if (Date.now() - x.seen > 90000) drop(gid);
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
    keepOn(on) {
      if (on && !lock && navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { lock = l; l.addEventListener('release', () => { lock = null; }); }).catch(() => {});
      if (!on && lock) { lock.release(); lock = null; }
    },
  };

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
    const nojoin = (text) => { sock.onmessage?.({ data: JSON.stringify({ t: 'nojoin', text }) }); end(true); };
    sock.send = (raw) => { up('m', raw); };
    sock.close = () => { if (sock.readyState === 1) up('c'); end(true); };
    req('GET', `c_${encodeURIComponent(code)}`).then((id) => {
      if (sock.readyState === 3) return;
      if (!id || id === table) return nojoin(`ไม่พบโต๊ะ ${code} เช็กรหัสอีกที`);
      host = id;
      es = inbox(`t_${host}/down/${gid}`, ({ k, d }) => {
        if (k === 'gone') return end();
        answered = true; clearTimeout(wait);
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
      }, 20000);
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

  return { bridge, guestSocket, loadBook, saveBook };
}
module.exports = { createOnline, rand };
