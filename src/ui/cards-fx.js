// การเคลื่อนไหวของไพ่สี: เล่นครั้งเดียวตอนมีคนเล่น (ไม่มีอะไรวนค้าง จึงกินแบตน้อย)
// ระหว่างเล่น ปุ่มของคนถัดไปรอ และบอทรอ (Cards.pace) จึงไม่มีอันใหม่ซ้อน คนอายุเยอะดูทัน
// จอถูกวาดใหม่ทั้งหน้าได้ตลอด ภาพลอยจึงอยู่ชั้นแยกนอก #app และซ่อนของจริงด้วย <style> ไม่ใช่แตะตัว element
const h = require('./h');
let prev = null;

const { q, rect, still, center, box, ghost, hide, hold, clone, later, shake, burst, ring, caption, glow } = require('./fx-base');
const seat = (id) => rect(q(`.uno [data-seat="${id}"] .face`));

// ไพ่ธรรมดา: โค้งหมุนหนึ่งรอบ มีเงาตามหลัง ลงกองแล้วเด้ง
function toss(node, from, to, who, cls, done) {
  const [ax, ay] = center(from), [bx, by] = center(to), dx = ax - bx, dy = ay - by, s = Math.min(1.4, from.height / to.height);
  const path = [
    { transform: `translate(${dx}px,${dy}px) scale(${s}) rotate(-360deg)` },
    { transform: `translate(${dx / 2}px,${dy / 2 - 70}px) scale(1.7) rotate(-150deg)`, offset: 0.45 },
    { transform: 'translate(0px,-14px) scale(1.35) rotate(0deg)', offset: 0.8 },
    { transform: 'scale(1.12,.86)', offset: 0.9 },
    { transform: 'none' },
  ];
  for (let i = 3; i > 0; i--) {
    const tail = node.cloneNode(true);
    tail.style.opacity = String(0.34 - i * 0.08);
    ghost(tail, to, path, { duration: 850, delay: i * 55, easing: 'ease-in-out' });
  }
  ghost(node, to, path, { duration: 850, easing: 'ease-in-out' }, done);
  ghost(h('b', { class: 'fxwho' }, who), box(bx, by - to.height * 0.95, 160, 28), [
    { opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none', offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 },
  ], { duration: 1300 });
  later(760, () => { burst(bx, by, [cls, 'ucream'], 10, 80, 9); ring(bx, by, cls, to.width, 2.6, 5); });
}
// ไพ่พิเศษ: มืดรอบๆ บินมาขยายใหญ่กลางจอ พลิกให้เห็นชัด ค้างไว้ แล้วกระแทกลงกอง
const SHOW = 1900;
function showcase(node, from, to, title, cls, done) {
  const x = innerWidth / 2, y = innerHeight * 0.42;
  const [ax, ay] = center(from), [bx, by] = center(to), big = Math.min(3, (innerHeight * 0.5) / to.height);
  const at = (px, py, s, extra = '') => `translate(${px - bx}px,${py - by}px) perspective(600px) scale(${s}) ${extra}`;
  ghost(h('i', { class: 'fxdim' }), { left: 0, top: 0, width: innerWidth, height: innerHeight },
    [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], { duration: SHOW });
  ghost(h('i', { class: `fxrays ${cls}` }), box(x, y, Math.min(innerWidth, innerHeight) * 1.25), [
    { transform: 'rotate(0deg) scale(.2)', opacity: 0 }, { transform: 'rotate(25deg) scale(1)', opacity: 1, offset: 0.25 },
    { transform: 'rotate(80deg) scale(1.05)', opacity: 1, offset: 0.78 }, { transform: 'rotate(100deg) scale(1.3)', opacity: 0 },
  ], { duration: SHOW });
  ghost(node, to, [
    { transform: at(ax, ay, from.height / to.height, 'rotateY(-180deg)'), offset: 0 },
    { transform: at(x, y, big * 1.15, 'rotateY(0deg) rotate(6deg)'), offset: 0.24 },
    { transform: at(x, y, big, 'rotate(-2deg)'), offset: 0.32 },
    { transform: at(x, y - 10, big * 1.04, 'rotate(2deg)'), offset: 0.7 },
    { transform: at(x, y - 34, big * 1.2, 'rotate(-6deg)'), offset: 0.8 },
    { transform: at(bx, by, 0.88, 'rotate(0deg)'), offset: 0.93 },
    { transform: at(bx, by, 1), offset: 1 },
  ], { duration: SHOW, easing: 'ease-in-out' }, done);
  later(SHOW * 0.26, () => burst(x, y, [cls, 'ucream', 'ugold'], 18, Math.min(innerWidth, innerHeight) * 0.45, 13));
  caption(title, x, y + (to.height * big) / 2 + 34, cls, SHOW * 0.62, SHOW * 0.22);
  later(SHOW * 0.93, () => { burst(bx, by, [cls, 'ucream'], 16, 130, 11); ring(bx, by, cls, to.width, 3.6, 8); ring(bx, by, 'ucream', to.width, 2.6, 4, 90); shake(q('.felt.uno'), 9); });
}
// ไพ่ดำ: วงล้อสี่สีหมุนโตขึ้น แตกออกสี่ทิศ แล้วคลื่นสีที่เลือกท่วมจอ
function wild(pile, color, name) {
  const [x, y] = center(pile);
  ghost(h('i', { class: 'fxwheel' }), box(x, y, 210), [
    { transform: 'rotate(0deg) scale(.2)', opacity: 0 }, { transform: 'rotate(240deg) scale(1)', opacity: 1, offset: 0.35 },
    { transform: 'rotate(620deg) scale(1.15)', opacity: 1, offset: 0.78 }, { transform: 'rotate(820deg) scale(.1)', opacity: 0 },
  ], { duration: 1000, easing: 'cubic-bezier(.4,.1,.6,1)' });
  later(760, () => {
    burst(x, y, ['ur', 'uy', 'ug', 'ub'], 28, 220, 14);
    for (let i = 0; i < 3; i++) ring(x, y, `u${color}`, 100, 6 - i, 12 - i * 3, i * 150);
    glow(`u${color}`, 0);
    caption(`สี${name}!`, x, y, `u${color}`, 1100);
    shake(q('.felt.uno'), 6);
  });
}
// ป้ายพุ่งจากกองไปกระแทกคนที่โดน
function stamp(content, hit, from, cls) {
  const at = seat(hit);
  if (!at) return;
  const [x, y] = center(at), [fx, fy] = center(from), size = 84;
  const px = Math.max(size / 2 + 4, Math.min(innerWidth - size / 2 - 4, x)), py = Math.max(size / 2 + 4, y);
  ghost(h('b', { class: `fxstamp ${cls}` }, content), box(px, py, size), [
    { transform: `translate(${fx - px}px,${fy - py}px) scale(.3) rotate(-200deg)`, opacity: 0 },
    { opacity: 1, offset: 0.1 },
    { transform: `translate(${(fx - px) / 2}px,${(fy - py) / 2 - 60}px) scale(1.9) rotate(-60deg)`, offset: 0.28 },
    { transform: 'scale(.82)', offset: 0.45 },
    { transform: 'scale(1.18)', offset: 0.55 },
    { transform: 'scale(1)', offset: 0.62 },
    { transform: 'scale(1)', opacity: 1, offset: 0.88 },
    { transform: 'scale(1.5)', opacity: 0 },
  ], { duration: 1300, easing: 'ease-in-out' });
  later(580, () => { burst(px, py, ['ur', 'ucream'], 14, 100, 10); ring(px, py, 'ur', 70, 2.4, 6); shake(q(`.uno [data-seat="${hit}"] .chair`), 10, 500); });
}
// กลับทิศ: พายุหมุนกลางโต๊ะเบรกแล้วสะบัดกลับ จากนั้นดาวหางทองพุ่งจากคนลงไปทีละคนตามทิศใหม่ ลากเส้นแสงรอบวง
const ROUND = 1700, LOOP = 2500;
function reverse(pile, dir, order, nextName) {
  const [cx, cy] = center(pile), size = Math.min(innerWidth, innerHeight) * 0.8;
  for (const [cls, s, turn, o] of [['', 1, 1, 0.95], ['in', 0.66, 1.5, 0.8]]) {
    ghost(h('i', { class: `fxvortex ${cls}` }), box(cx, cy, size * s), [
      { transform: `rotate(0deg) scale(.2)`, opacity: 0 }, { transform: `rotate(${-200 * dir * turn}deg) scale(1.05)`, opacity: o, offset: 0.24 },
      { transform: `rotate(${-214 * dir * turn}deg) scale(.92)`, opacity: o, offset: 0.34 }, { transform: `rotate(${520 * dir * turn}deg) scale(1.1)`, opacity: o, offset: 0.8 },
      { transform: `rotate(${660 * dir * turn}deg) scale(1.5)`, opacity: 0 },
    ], { duration: LOOP, easing: 'ease-in-out' });
  }
  const spots = order.map((id) => [id, seat(id)]).filter(([, r]) => r).map(([id, r]) => [id, center(r)]);
  if (spots.length < 2) return;
  const n = spots.length, step = ROUND / n, start = LOOP * 0.3;
  spots.forEach(([, [x1, y1]], i) => {
    const [id, [x2, y2]] = spots[(i + 1) % n], at = start + i * step;
    const len = Math.hypot(x2 - x1, y2 - y1), a = `rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)`;
    const line = h('i', { class: 'fxstreak' });
    line.style.transformOrigin = '0 50%';
    const life = LOOP + 500 - at;
    ghost(line, { left: x1, top: y1 - 7, width: len, height: 14 }, [
      { transform: `${a} scaleX(0)`, opacity: 1 }, { transform: `${a} scaleX(1)`, opacity: 1, offset: step / life },
      { transform: `${a} scaleX(1)`, opacity: 0.9, offset: 0.82 }, { transform: `${a} scaleX(1)`, opacity: 0 },
    ], { duration: life, delay: at, easing: 'linear' });
    const comet = h('i', { class: 'fxcomet' });
    comet.style.opacity = '0'; // เห็นเฉพาะช่วงที่กำลังพุ่งช่วงของตัวเอง
    ghost(comet, box(x1, y1, 46, 34), [
      { opacity: 1, transform: `${a} scale(1.3)` }, { opacity: 1, transform: `translate(${x2 - x1}px,${y2 - y1}px) ${a} scale(1)` },
    ], { duration: step, delay: at, fill: 'none' });
    later(at + step, () => {
      burst(x2, y2, ['ugold', 'ucream'], 8, 60, 9, 600);
      ring(x2, y2, 'ugold', 60, 2, 5);
      q(`.uno [data-seat="${id}"] .chair`)?.animate([{ scale: 1 }, { scale: 1.28 }, { scale: 1 }], { duration: 320 });
    });
  });
  later(start + ROUND, () => { shake(q('.felt.uno'), 7); if (nextName) caption(`ต่อไป ${nextName}`, cx, cy, 'ugold', 1100); });
}
// จั่ว: ทีละใบ พลิกกลางอากาศ
function deal(node, from, to, delay, done) {
  const [ax, ay] = center(from), [bx, by] = center(to), dx = ax - bx, dy = ay - by;
  ghost(node, to, [
    { transform: `translate(${dx}px,${dy}px) scale(1.2)` },
    { transform: `translate(${dx / 2}px,${dy / 2 - 60}px) perspective(500px) rotateY(90deg) scale(1.7)`, offset: 0.5 },
    { transform: 'translate(0px,-12px) scale(1.2)', offset: 0.85 },
    { transform: 'none' },
  ], { duration: 650, delay, easing: 'ease-in-out' }, done);
}

const TITLE = { skip: 'ข้าม!', rev: 'กลับทิศ!', '+2': 'จั่ว 2!', '+4': 'จั่ว 4!', wild: 'เปลี่ยนสี!' };
// เรียกตอน render ก่อนจอเปลี่ยน: ที่เดิมของไพ่ในมือวัดจากจอเก่า แล้วเล่นภาพหลังวาดเสร็จ
function fx(now, icons) {
  if (still()) return;
  const was = prev;
  const spots = new Map([...document.querySelectorAll('.uhand .card')].map((el) => [el.dataset.id, rect(el)]));
  prev = now;
  // เข้าโต๊ะ เปลี่ยนคนถือเครื่อง หรือเริ่มตาใหม่: ไม่เล่นย้อน
  if (!was || was.code !== now.code || was.me !== now.me || now.log < was.log) return;
  const played = now.top !== was.top;
  const drew = Object.entries(now.counts).map(([id, n]) => [Number(id), n - (was.counts[id] ?? n)]).filter(([, n]) => n > 0);
  if (played || drew.length) hold(now.pace);
  queueMicrotask(() => requestAnimationFrame(() => {
    if (!q('.felt.uno')) return;
    const top = q('.upile .card.top'), stock = rect(q('.upile .stock')), pile = rect(top);
    if (played && pile) {
      const by = was.turn, from = (by === now.me && spots.get(now.top)) || rect(q(`.uno [data-seat="${by}"] .backs`)) || seat(by);
      if (from) {
        const show = hide('.upile .card.top'), v = now.value, len = now.seats.length;
        if (was.topNode) ghost(clone(was.topNode), pile, [{ opacity: 1 }, { opacity: 1 }], { duration: TITLE[v] ? SHOW : 850 });
        const card = clone(top), cls = `u${now.topColor}`;
        if (!TITLE[v]) toss(card, from, pile, now.name(by), cls, show);
        else {
          showcase(card, from, pile, `${now.name(by)}: ${TITLE[v]}`, cls, show);
          const black = v === 'wild' || v === '+4';
          if (black) later(SHOW, () => wild(pile, now.color, now.colorName));
          if (v === 'rev') {
            const start = now.seats.indexOf(by);
            const order = now.seats.map((_, i) => now.seats[(((start + now.dir * i) % len) + len) % len]);
            later(SHOW - 100, () => reverse(pile, now.dir, order, now.turn ? now.name(now.turn) : ''));
          }
          if (v === 'skip') {
            const hit = now.seats[(now.seats.indexOf(by) + now.dir + len) % len];
            later(SHOW, () => { const n = h('span'); n.innerHTML = icons.skip; stamp(n, hit, pile, 'skip'); });
          }
          if ((v === '+2' || v === '+4') && now.debt) later(SHOW + (black ? 1400 : 0), () => { stamp(`+${now.debt}`, now.turn, pile, 'plus'); glow('ur', 550); });
        }
      }
    }
    // จั่ว: ของเราเป็นหน้าไพ่ลงช่องในมือ ของคนอื่นเป็นหลังไพ่
    if (stock) {
      for (const [id, got] of drew) {
        if (id === now.me) {
          [...document.querySelectorAll('.uhand .card')].filter((el) => !spots.has(el.dataset.id)).forEach((el, i) => {
            const to = rect(el);
            if (to) deal(clone(el), stock, to, i * 240, hide(`.uhand .card[data-id="${el.dataset.id}"]`));
          });
        } else {
          const to = rect(q(`.uno [data-seat="${id}"] .backs i:last-child`)), at = seat(id);
          if (!to) continue;
          for (let i = 0; i < Math.min(got, 6); i++) deal(h('i', { class: `fxback bk${now.backOf}` }), stock, box(...center(to), 26, 36), i * 240);
          if (at) caption(`จั่ว ${got}`, center(at)[0] < 80 ? 80 : Math.min(center(at)[0], innerWidth - 80), at.bottom + 14, 'fxsmall', 900 + Math.min(got, 6) * 240);
        }
      }
    }
    // ไพ่ในมือเลื่อนและยกอย่างนุ่มนวล
    for (const el of document.querySelectorAll('.uhand .card')) {
      const old = spots.get(el.dataset.id), r = rect(el);
      if (!old || !r) continue;
      const dx = old.left - r.left, dy = old.top - r.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], { duration: 260, easing: 'ease-out' });
    }
  }));
}
module.exports = fx;
