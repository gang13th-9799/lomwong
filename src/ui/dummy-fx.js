// ภาพเคลื่อนไหวของดัมมี่: เล่นตามบันทึกการเล่น ทีละอันจนจบ (เวลาอยู่ใน games/dummy-pace.js บอทรอเท่ากัน)
const h = require('./h');
const icon = require('./icons');
const { q, rect, still, center, box, ghost, hide, hold, later, shake, burst, ring, caption, glow } = require('./fx-base');
const { MS, REST, DEAL_GAP, msOf, inOrder, dealMs } = require('../games/dummy-pace');
const { card: sound } = require('./sound');
const { speto } = require('../games/dummy-cards');
const NAME = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }, SUIT = { c: '♣', d: '♦', h: '♥', s: '♠' };
let prev = null, until = 0;

const inHand = (id) => `.hand .card[data-id="${id}"]`, inPile = (id) => `.center .cards .card[data-id="${id}"]`, inMeld = (id) => `.melds .card[data-id="${id}"]`;
const seat = (id) => rect(q(`.felt .chair[data-seat="${id}"] .face`));
const backs = (id) => rect(q(`.felt .chair[data-seat="${id}"] .backs`)) || seat(id);
const cry = (text, x, y, cls, ms, delay = 0) => caption(text, x, y, `fxd ${cls}`, ms, delay);

// ถ่ายแบบไพ่จากบนโต๊ะ: ชั้นภาพลอยอยู่นอก #app จึงต้องพกสไตล์ติดตัวไปด้วย
const LOOK = ['display', 'flex-direction', 'align-items', 'justify-content', 'gap', 'padding', 'width', 'height', 'min-width', 'box-sizing', 'border', 'border-radius', 'background', 'box-shadow', 'color', 'font', 'letter-spacing', 'text-align', 'text-indent'];
function snap(el) {
  const copy = el.cloneNode(true), from = [el, ...el.querySelectorAll('*')], to = [copy, ...copy.querySelectorAll('*')];
  from.forEach((e, i) => { const c = getComputedStyle(e); to[i].removeAttribute('class'); to[i].style.cssText = LOOK.map((k) => `${k}:${c.getPropertyValue(k)}`).join(';'); });
  return copy;
}
// ไพ่ลอยที่จะขยายได้ z เท่าโดยไม่เบลอ: วาดใหญ่ไว้ก่อนแล้วย่อ คืนฟังก์ชันบอกตำแหน่ง (จุดกลางจอ, ขนาดเทียบของจริง)
function floating(el, to, z) {
  const node = h('div', { class: 'fxcard' }, el), [bx, by] = center(to);
  el.style.zoom = z;
  return { node, area: box(bx, by, to.width * z, to.height * z), at: (x, y, s, turn = '') => ({ transform: `translate(${x - bx}px,${y - by}px) scale(${s / z}) ${turn}` }) };
}
const back = (bk, w = 34, hh = 48) => h('i', { class: `cardback bk${bk}`, style: `width:${w}px;height:${hh}px` });
const mid = () => [innerWidth / 2, innerHeight * 0.4];

// จั่ว: หลังไพ่ลอยขึ้น พลิกเป็นหน้าไพ่กลางทาง แล้วลงช่องในมือ
function draw(el, from, to, bk, show) {
  const [ax, ay] = center(from), [bx, by] = center(to), mx = (ax + bx) / 2, my = Math.min(ay, by + (ay - by) * 0.45), T = MS.draw - 50;
  const f = floating(snap(el), to, 1.7), b = floating(back(bk, to.width, to.height), to, 1.7);
  ghost(b.node, b.area, [{ ...b.at(ax, ay, 0.9), opacity: 1 }, { ...b.at(mx, my, 1.7, 'rotateY(90deg)'), opacity: 1 }], { duration: T * 0.45, easing: 'ease-in' });
  ghost(f.node, f.area, [{ ...f.at(mx, my, 1.7, 'rotateY(-90deg)'), opacity: 0 }, { opacity: 1, offset: 0.02 }, { ...f.at(mx, my, 1.7), offset: 0.35 }, { ...f.at(bx, by - 12, 1.15), offset: 0.85 }, f.at(bx, by, 1)], { duration: T * 0.55, delay: T * 0.45, easing: 'ease-out' }, show);
}
function drawBack(from, to, bk) {
  const [ax, ay] = center(from), [bx, by] = center(to), n = floating(back(bk), box(bx, by, 34, 48), 1.5);
  ghost(n.node, n.area, [n.at(ax, ay, 1.1), { ...n.at((ax + bx) / 2, (ay + by) / 2 - 24, 1.5, 'rotate(-12deg)'), offset: 0.5 }, { ...n.at(bx, by, 0.6), opacity: 1, offset: 0.92 }, { ...n.at(bx, by, 0.5), opacity: 0 }], { duration: MS.draw - 100, easing: 'ease-in-out' });
}
// ทิ้ง: หมุนโค้งกลางอากาศ มีเงาตาม กระแทกลงกองทิ้ง
function drop(el, from, to, who, cls, show) {
  const [ax, ay] = center(from), [bx, by] = center(to), big = Math.min(2.4, innerHeight * 0.3 / to.height), look = snap(el), T = 900;
  for (let i = 3; i >= 0; i--) {
    const f = floating(i ? look.cloneNode(true) : look, to, big), s = from.height / to.height;
    if (i) f.node.firstChild.style.opacity = String(0.36 - i * 0.09);
    ghost(f.node, f.area, [f.at(ax, ay, s, 'rotate(0deg)'), { ...f.at((ax + bx) / 2, Math.min(ay, by) - 10, big, 'rotate(200deg)'), offset: 0.45 }, { ...f.at(bx, by - 12, 1.35, 'rotate(360deg)'), offset: 0.8 }, { ...f.at(bx, by, 0.9, 'rotate(360deg)'), offset: 0.92 }, f.at(bx, by, 1, 'rotate(360deg)')],
      { duration: T, delay: i * 50, easing: 'ease-in-out' }, i ? undefined : show);
  }
  cry(`${who} ทิ้ง`, Math.max(110, Math.min(innerWidth - 110, bx)), Math.max(26, by - to.height * 0.9), `fxsmall ${cls}`, 1050);
  later(T * 0.86, () => { sound('put'); burst(bx, by, [cls, 'ucream'], 10, 80, 8, 500); ring(bx, by, cls, to.width, 2.6, 5); });
}
// ลงหรือเก็บ: ไพ่ทั้งชุดบินมาคลี่เป็นพัดกลางจอให้ดูชัดๆ แล้วลงโต๊ะทีละใบ
function spread(items, title, cls, gold, T) {
  const [x, y] = mid(), n = items.length, to = items[0].to, big = Math.min(3.2, innerHeight * 0.34 / to.height, innerWidth * 0.8 / (to.width * (1 + (n - 1) * 0.66)));
  const gap = to.width * big * 0.66, tilt = Math.min(8, 30 / n), low = y + (to.height * big) / 2 + 40;
  ghost(h('i', { class: 'fxdim' }), { left: 0, top: 0, width: innerWidth, height: innerHeight }, [{ opacity: 0 }, { opacity: 1, offset: 0.14 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: T });
  ghost(h('i', { class: `fxrays ${gold ? 'ugold' : cls}` }), box(x, y, Math.min(innerWidth, innerHeight) * 1.3), [
    { transform: 'rotate(0deg) scale(.2)', opacity: 0 }, { transform: 'rotate(20deg) scale(1)', opacity: 1, offset: 0.25 }, { transform: 'rotate(60deg) scale(1.05)', opacity: 1, offset: 0.66 }, { transform: 'rotate(75deg) scale(1.3)', opacity: 0 }], { duration: T * 0.9 });
  sound('draw');
  items.forEach(({ el, from, to: end, show }, i) => {
    const k = i - (n - 1) / 2, px = x + k * gap, py = y + Math.abs(k) * Math.abs(k) * 3, [ax, ay] = center(from), [bx, by] = center(end);
    const f = floating(snap(el), end, big), late = i * 0.022, r = `rotate(${k * tilt}deg)`;
    ghost(f.node, f.area, [{ ...f.at(ax, ay, from.height / end.height, 'rotate(-25deg)') }, { ...f.at(px, py - 14, big, r), offset: 0.2 + late }, { ...f.at(px, py, big * 0.96, r), offset: 0.27 + late },
      { ...f.at(px, py - 5, big, r), offset: 0.64 + late }, { ...f.at(px, py - 22, big, r), offset: 0.7 + late }, { ...f.at(bx, by, 0.85), offset: Math.min(0.96, 0.82 + late) }, f.at(bx, by, 1)], { duration: T, easing: 'ease-in-out' }, show);
    later(T * Math.min(0.96, 0.82 + late), () => { sound('put'); ring(bx, by, cls, end.width, 1.9, 4); });
  });
  cry(title, x, Math.min(innerHeight - 30, low), cls, T * 0.56, T * 0.16);
  later(T * 0.24, () => burst(x, y, [cls, 'ucream', 'ugold'], 16, Math.min(innerWidth, innerHeight) * 0.42, 11));
  if (gold) { later(T * 0.36, () => { burst(x, y, ['ugold', 'ucream'], 26, Math.min(innerWidth, innerHeight) * 0.55, 14); ring(x, y, 'ugold', 120, 4, 9); }); cry(gold, x, Math.max(28, y - (to.height * big) / 2 - 34), 'ugold', T * 0.44, T * 0.28); glow('ugold', T * 0.3); }
  const [bx, by] = center(items[(n - 1) >> 1].to);
  later(T * 0.93, () => burst(bx, by, [cls, 'ucream'], 14, 100, 10, 450));
}
// ฝาก: ใบเดียวขยายขึ้นมาให้เห็น แล้วเสียบเข้ากอง กองสั่นรับ
function lay(el, from, to, title, cls, show) {
  const [ax, ay] = center(from), [bx, by] = center(to), [x, y] = mid(), big = Math.min(3, innerHeight * 0.32 / to.height), f = floating(snap(el), to, big), T = MS.lay - 150;
  const mx = (x * 2 + bx) / 3, my = (y * 2 + by) / 3;
  sound('draw');
  ghost(f.node, f.area, [f.at(ax, ay, from.height / to.height, 'rotate(-20deg)'), { ...f.at(mx, my, big, 'rotate(8deg)'), offset: 0.28 }, { ...f.at(mx, my - 6, big, 'rotate(-3deg)'), offset: 0.62 }, { ...f.at(bx, by, 0.85), offset: 0.86 }, { ...f.at(bx, by, 1.15), offset: 0.93 }, f.at(bx, by, 1)], { duration: T, easing: 'ease-in-out' }, show);
  cry(title, mx, Math.min(innerHeight - 30, my + (to.height * big) / 2 + 28), cls, T * 0.62, T * 0.16);
  later(T * 0.86, () => { sound('put'); burst(bx, by, [cls, 'ucream'], 14, 90, 9, 500); ring(bx, by, cls, to.width * 1.5, 2.4, 6); shake(el.closest('.meld') && q(inMeld(el.dataset.id))?.closest('.meld'), 5); });
}
// โดนหัก: ป้ายแดงพุ่งจากกลางโต๊ะไปกระแทกรูปคนที่โดน
function fine(id, pts) {
  const at = seat(id);
  if (!at) return;
  const size = 88, [sx, sy] = center(at), [x, y] = mid(), px = Math.max(size / 2 + 8, Math.min(innerWidth - size / 2 - 8, sx)), py = Math.max(size / 2 + 8, Math.min(innerHeight - size / 2 - 8, sy));
  ghost(h('b', { class: 'fxstamp fxfine' }, `-${pts}`), box(px, py, size), [
    { transform: `translate(${x - px}px,${y - py}px) scale(.3) rotate(-90deg)`, opacity: 0 }, { transform: `translate(${x - px}px,${y - py}px) scale(1.7) rotate(8deg)`, opacity: 1, offset: 0.22 }, { transform: `translate(${x - px}px,${y - py}px) scale(1.5) rotate(0deg)`, offset: 0.36 },
    { transform: 'scale(.8)', offset: 0.5 }, { transform: 'scale(1.15)', offset: 0.58 }, { transform: 'scale(1)', opacity: 1, offset: 0.88 }, { transform: 'scale(1.4)', opacity: 0 }], { duration: MS.fine - 50, easing: 'ease-in-out' });
  later(MS.fine * 0.48, () => { burst(px, py, ['ured', 'ucream'], 14, 100, 10); ring(px, py, 'ured', 80, 2.4, 7); glow('ured', 0); shake(q(`.felt .chair[data-seat="${id}"]`), 10, 500); });
}
// หงายไพ่ที่เหลือของทุกคนทีละใบ
function reveal(show) {
  show();
  document.querySelectorAll('.held').forEach((row) => row.querySelectorAll('i').forEach((i, n) => i.animate([{ transform: 'perspective(300px) rotateY(90deg) translateY(-8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: n * 45, fill: 'backwards', easing: 'ease-out' })));
}
// น็อค: ตัวละครคนชนะโผล่ใหญ่กลางจอ แสงทองหมุน พลุพิกเซลสองข้าง
function knock(id, title, tags, show) {
  const [x, y] = mid(), T = MS.knock, side = Math.min(innerHeight * 0.44, innerWidth * 0.42, 220), small = Math.min(innerWidth, innerHeight), img = q(`.felt .chair[data-seat="${id}"] .face`)?.firstChild;
  const face = h('div', { class: 'fxchamp' }, img ? img.cloneNode(true) : null);
  if (face.firstChild?.removeAttribute) face.firstChild.removeAttribute('class');
  face.style.fontSize = `${side * 0.7}px`;
  ghost(h('i', { class: 'fxdim' }), { left: 0, top: 0, width: innerWidth, height: innerHeight }, [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: T });
  for (const [size, dir, cls] of [[1.7, 1, 'ugold'], [1.15, -1, 'ucream']]) ghost(h('i', { class: `fxrays ${cls}` }), box(x, y, small * size), [{ transform: 'rotate(0deg) scale(.1)', opacity: 0 }, { transform: `rotate(${30 * dir}deg) scale(1)`, opacity: 0.6, offset: 0.2 }, { transform: `rotate(${95 * dir}deg) scale(1.05)`, opacity: 0.6, offset: 0.72 }, { transform: `rotate(${115 * dir}deg) scale(1.4)`, opacity: 0 }], { duration: T * 0.96 });
  ghost(face, box(x, y, side), [{ transform: 'translateY(120%) scale(.4)', opacity: 0 }, { transform: 'translateY(-10%) scale(1.12)', opacity: 1, offset: 0.15 }, { transform: 'none', offset: 0.22 }, { transform: 'translateY(-9%)', offset: 0.32 }, { transform: 'none', offset: 0.4 }, { transform: 'translateY(-9%)', offset: 0.5 }, { transform: 'none', offset: 0.58 }, { transform: 'none', opacity: 1, offset: 0.76 }, { transform: 'scale(.4)', opacity: 0 }], { duration: T * 0.94, easing: 'ease-in-out' });
  cry(title, x, Math.min(innerHeight - 64, y + side / 2 + 26), 'ugold fxbig', T * 0.72, T * 0.12);
  if (tags.length) cry(tags.join('  '), x, Math.min(innerHeight - 18, y + side / 2 + 76), 'ured', T * 0.55, T * 0.26);
  const pop = ['ugold', 'ured', 'ucream', 'ugreen'];
  later(T * 0.13, () => { shake(q('.felt'), 9); burst(x, y, pop, 28, small * 0.6, 13); ring(x, y, 'ugold', 140, 5, 10); glow('ugold', 0); });
  later(T * 0.32, () => burst(innerWidth * 0.2, innerHeight * 0.3, pop, 18, small * 0.35, 11));
  later(T * 0.46, () => burst(innerWidth * 0.8, innerHeight * 0.3, pop, 18, small * 0.35, 11));
  later(T * 0.76, () => reveal(show));
}
// แจกไพ่: จากกองจั่ววนรอบโต๊ะทีละใบ
function deal(now, stock) {
  const [ax, ay] = center(stock), n = now.seats.length;
  now.seats.forEach((id, s) => {
    const own = id === now.me, list = [...document.querySelectorAll(own ? '.hand .card' : `.felt .chair[data-seat="${id}"] .backs i`)];
    list.forEach((el, i) => {
      const to = rect(el);
      if (!to) return;
      const show = hide(own ? inHand(el.dataset.id) : `.felt .chair[data-seat="${id}"] .backs i:nth-child(${i + 1})`), [bx, by] = center(to), delay = (i * n + s) * DEAL_GAP, w = own ? to.width : 30, f = floating(back(now.back(now.me), w, w * 1.4), box(bx, by, w, w * 1.4), 1.3);
      ghost(f.node, f.area, [{ ...f.at(ax, ay, 1), opacity: 0 }, { opacity: 1, offset: 0.05 }, { ...f.at((ax + bx) / 2, (ay + by) / 2 - 20, 1.3, 'rotate(160deg)'), offset: 0.5 }, f.at(bx, by, own ? 1 : 0.5, 'rotate(360deg)')], { duration: 420, delay, easing: 'ease-out' }, () => {
        show();
        if (own) q(inHand(el.dataset.id))?.animate([{ transform: 'perspective(400px) rotateY(80deg)' }, { transform: 'none' }], { duration: 200 });
      });
      if (own) later(delay, () => sound('draw'));
    });
  });
}

const label = (cards) => (cards.every((k) => k.r === cards[0].r) ? `${cards.length > 3 ? 'โฟร์' : 'ตอง'} ${NAME[cards[0].r] || cards[0].r}` : `เรียง ${cards.map((k) => NAME[k.r] || k.r).join('-')} ${SUIT[cards[0].s]}`);

// เรียกตอน render ก่อนจอเปลี่ยน (ที่เดิมของไพ่วัดจากจอเก่า) คืนเวลารวมจนเล่นจบ หรือ null ถ้าไม่เล่น
function play(now) {
  fx.knockAt = 0;
  if (still()) { prev = null; return null; }
  const was = prev, log = now.log.length;
  prev = { code: now.code, me: now.me, log };
  const fresh = !log && (!was || was.log > 0 || was.code !== now.code);
  if (!fresh && (!was || was.code !== now.code || was.me !== now.me || log < was.log || log - was.log > 8)) return null;
  const spots = new Map([...document.querySelectorAll('.hand .card, .center .cards .card')].map((el) => [el.dataset.id, rect(el)]));
  const steps = fresh ? [] : inOrder(now.log.slice(was.log));
  const looks = new Map(steps.flatMap((e) => (e.id === now.me ? [] : e.ev.rest || [])).map((id) => [id, q(inPile(id))]).filter(([, el]) => el).map(([id, el]) => [id, snap(el)]));
  const wait = Math.max(0, until - Date.now()), total = fresh ? dealMs(now.seats.length, Math.max(...Object.values(now.counts))) : steps.reduce((t, e) => t + msOf(e.ev), 0);
  if (total) { until = Date.now() + wait + total; hold(wait + total); }
  let at = wait;
  const plan = steps.map((e) => { const x = { e, at }; if (e.ev.k === 'knock') fx.knockAt = at; at += msOf(e.ev); return x; });
  queueMicrotask(() => requestAnimationFrame(() => {
    const stock = rect(q('.center .stock'));
    if (!q('.felt') || !stock) return;
    if (fresh) return deal(now, stock);
    // ซ่อนของจริงทุกใบที่ยังไม่ถึงคิวก่อน แล้วค่อยเล่นตามเวลา
    for (const { e: { id, ev }, at: t } of plan) {
      const cls = `fc${now.color(id)}`, mine = id === now.me, home = mine ? rect(q('.hand')) || seat(id) : backs(id);
      const start = (k, to) => (mine && spots.get(k)) || box(...center(home), to.width, to.height);
      if (ev.k === 'draw') {
        const el = mine && [...document.querySelectorAll('.hand .card')].find((c) => !spots.has(c.dataset.id)), to = el ? rect(el) : home;
        const show = el && hide(inHand(el.dataset.id));
        later(t, () => { sound('draw'); if (el) draw(el, stock, to, now.back(now.me), show); else if (to) drawBack(stock, to, now.back(now.me)); });
      } else if (ev.k === 'drop') {
        const el = q(inPile(ev.ids[0])), to = rect(el);
        if (!to) continue;
        const show = hide(inPile(ev.ids[0]));
        later(t, () => { sound('draw'); drop(q(inPile(ev.ids[0])) || el, start(ev.ids[0], to), to, now.name(id), cls, show); });
      } else if (ev.k === 'meld' || ev.k === 'take') {
        const cards = now.melds.flatMap((m) => m.cards).filter((k) => ev.ids.includes(k.id));
        const items = cards.map((k) => ({ id: k.id, el: q(inMeld(k.id)) })).filter((x) => x.el).map((x) => { const to = rect(x.el); return { ...x, to, from: spots.get(x.id) || start(x.id, to), show: hide(inMeld(x.id)) }; });
        if (!items.length) continue;
        const gold = cards.some(speto) ? 'สเปโต! +50' : cards.some((k) => k.head) ? 'ได้ไพ่หัว! +50' : '', T = MS[ev.k] - 200;
        const rest = (ev.rest || []).map((k) => { const el = mine ? q(inHand(k)) : null, to = el ? rect(el) : box(...center(home), 30, 42); return { k, from: spots.get(k), to, el, show: el && hide(inHand(k)) }; });
        // ใบที่เก็บติดมาด้วยรออยู่ที่กองทิ้งก่อน แล้วค่อยบินเข้ามือ
        for (const x of rest) x.look = mine ? x.el && snap(x.el) : looks.get(x.k);
        later(t, () => {
          rest.forEach(({ from, to, look, show }, i) => {
            if (!look || !from) return show?.();
            const size = mine ? to : box(...center(to), from.width, from.height), f = floating(look, size, 1.4), [ax, ay] = center(from), [bx, by] = center(to), s = from.height / size.height, len = MS[ev.k] + 420 + i * REST, go = MS[ev.k] / len;
            ghost(f.node, f.area, [f.at(ax, ay, s), { ...f.at(ax, ay, s), offset: go * 0.96 }, { ...f.at((ax + bx) / 2, (ay + by) / 2 - 30, 1.4), opacity: 1, offset: (1 + go) / 2 }, { ...f.at(bx, by, mine ? 1 : 0.5), opacity: mine ? 1 : 0 }], { duration: len }, show);
            later(MS[ev.k] + i * REST, () => sound('draw'));
          });
          spread(items.map((x) => ({ ...x, el: q(inMeld(x.id)) || x.el })), `${now.name(id)} ${ev.k === 'take' ? 'เก็บ! ' : ''}${label(cards)}`, cls, gold, T);
        });
      } else if (ev.k === 'lay') {
        const k = ev.ids[0], el = q(inMeld(k)), to = rect(el);
        if (!to) continue;
        const show = hide(inMeld(k));
        later(t, () => lay(q(inMeld(k)) || el, start(k, to), to, `${now.name(id)} ฝาก!`, cls, show));
      } else if (ev.k === 'fine') later(t, () => fine(id, ev.pts));
      else {
        const show = hide('.felt .held');
        if (ev.k === 'knock') later(t, () => knock(id, `${now.name(id)} น็อค!`, ev.tags, show));
        else later(t, () => { cry('ไพ่กองจั่วหมด', ...mid(), 'ugold', MS.end * 0.8); later(MS.end * 0.5, () => reveal(show)); });
      }
    }
    // ไพ่ในมือเลื่อนเข้าที่อย่างนุ่มนวล (ตอนลากอยู่ไม่ต้อง)
    if (!now.drag) for (const el of document.querySelectorAll('.hand .card')) {
      const old = spots.get(el.dataset.id), r = rect(el);
      if (!old || !r || !steps.length && Math.abs(old.left - r.left) < 2) continue;
      const dx = old.left - r.left, dy = old.top - r.top;
      if (Math.abs(dy) < 30 && Math.abs(dx) > 1) el.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 240, easing: 'ease-out' });
    }
  }));
  return total ? wait + total : 0;
}
// หน้าสรุป: ชิปวิ่งจากคนเสียไปหาคนได้
function pay() {
  if (still()) return;
  requestAnimationFrame(() => {
    const cells = (c) => [...document.querySelectorAll(`.result td b.${c}`)].filter((el) => /[1-9]/.test(el.textContent));
    const win = cells('win'), lose = cells('lose');
    win.forEach((w, i) => {
      const to = rect(w);
      lose.forEach((l, j) => {
        const from = rect(l);
        if (!to || !from) return;
        const [ax, ay] = center(from), [bx, by] = center(to), size = 26;
        for (let n = 0; n < 5; n++) ghost(h('i', { class: 'fxchip' }, icon('coin')), box(bx, by, size), [{ transform: `translate(${ax - bx}px,${ay - by}px) scale(.4)`, opacity: 0 }, { opacity: 1, offset: 0.12 }, { transform: `translate(${(ax - bx) / 2 - 60 - n * 9}px,${(ay - by) / 2}px) scale(1.4) rotate(180deg)`, offset: 0.5 }, { transform: 'scale(1) rotate(360deg)', opacity: 1, offset: 0.92 }, { transform: 'scale(.5) rotate(360deg)', opacity: 0 }], { duration: 850, delay: 150 + n * 80 + (i + j) * 120, easing: 'ease-in-out' });
      });
      w.animate([{ scale: 1 }, { scale: 1.35, offset: 0.4 }, { scale: 1 }], { duration: 450, delay: 1000 + i * 120 });
    });
  });
}
const fx = { play, pay, knockAt: 0 };
module.exports = fx;
