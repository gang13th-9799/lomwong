// เครื่องมือภาพเคลื่อนไหวที่ทุกเกมใช้ร่วมกัน: เล่นครั้งเดียวแล้วเก็บทิ้ง ไม่มีอะไรวนค้าง จึงกินแบตน้อย
// จอถูกวาดใหม่ทั้งหน้าได้ตลอด ภาพลอยจึงอยู่ชั้นแยกนอก #app และซ่อนของจริงด้วย <style> ไม่ใช่แตะตัว element
const h = require('./h');
let busy = null, until = 0;

const q = (s) => document.querySelector(s);
const rect = (el) => { const r = el?.getBoundingClientRect(); return r && r.width ? r : null; };
const still = () => typeof window === 'undefined' || !document.body.animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
const layer = () => q('.fx') || document.body.appendChild(h('div', { class: 'fx', 'aria-hidden': 'true' }));
const center = (r) => [r.left + r.width / 2, r.top + r.height / 2];
const box = (x, y, w, hh = w) => ({ left: x - w / 2, top: y - hh / 2, width: w, height: hh });

// วางของลอยทับตำแหน่ง r แล้วเล่น frames จบแล้วเก็บทิ้ง
function ghost(node, r, frames, opt, done) {
  Object.assign(node.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  layer().append(node);
  const a = node.animate(frames, { fill: 'both', ...opt });
  a.onfinish = a.oncancel = () => { node.remove(); done?.(); };
}
// ซ่อนของจริงไว้จนภาพลอยมาถึง (วาดจอใหม่ระหว่างทางก็ยังซ่อนอยู่)
function hide(selector) {
  const css = h('style', null, `${selector}{visibility:hidden!important}`);
  layer().append(css);
  return () => css.remove();
}
// คนถัดไปรอจนเล่นจบ
function hold(ms) {
  document.body.classList.add('fxbusy');
  clearTimeout(busy);
  until = Date.now() + ms;
  busy = setTimeout(() => document.body.classList.remove('fxbusy'), ms);
}
const clone = (el) => { const n = el.cloneNode(true); n.classList.remove('sel', 'new', 'in'); n.style.margin = '0'; return n; };
const later = (ms, fn) => setTimeout(() => { if (q('.felt')) fn(); }, ms);
const shake = (el, power = 7, ms = 420) => el?.animate([0, -1, 1, -0.7, 0.7, -0.3, 0].map((k) => ({ translate: `${k * power}px ${-k * power / 2}px` })), { duration: ms });

// เศษสี่เหลี่ยมแบบพิกเซลกระจายออกจากจุด x,y
function burst(x, y, colors, n, reach, size = 12, ms = 800) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 3) * 0.2, d = reach * (0.55 + ((i * 7) % 10) / 20);
    ghost(h('i', { class: `fxbit ${colors[i % colors.length]}` }), box(x, y, i % 3 ? size : size * 1.6), [
      { transform: 'none', opacity: 1 },
      { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d * 0.7}px) rotate(${180 + i * 40}deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${Math.cos(a) * d * 1.15}px,${Math.sin(a) * d * 0.7 + 40}px) rotate(${260 + i * 40}deg) scale(.2)`, opacity: 0 },
    ], { duration: ms, easing: 'cubic-bezier(.1,.7,.4,1)' });
  }
}
function ring(x, y, cls, size, grow, width, delay = 0) {
  const n = h('i', { class: `fxring ${cls}` });
  n.style.borderWidth = `${width}px`;
  ghost(n, box(x, y, size), [{ transform: 'scale(.4)', opacity: 0 }, { opacity: 1, offset: 0.12 }, { transform: `scale(${grow})`, opacity: 0 }], { duration: 700, delay, easing: 'ease-out' });
}
function caption(text, x, y, cls, ms, delay = 0) {
  ghost(h('b', { class: `fxname ${cls}` }, h('span', null, text)), box(x, y, Math.min(innerWidth - 20, 420), 52), [
    { transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: 0.14 }, { transform: 'scale(1)', offset: 0.22 },
    { transform: 'scale(1)', opacity: 1, offset: 0.86 }, { transform: 'translateY(-18px)', opacity: 0 },
  ], { duration: ms, delay, easing: 'ease-out' });
}
// ขอบจอเรืองสีวาบหนึ่งครั้ง
function glow(cls, delay) {
  ghost(h('i', { class: `fxglow ${cls}` }), { left: 0, top: 0, width: innerWidth, height: innerHeight },
    [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: 1000, delay });
}

// ข้อความลอยอย่าง EXP รอให้ภาพจบก่อน (เผื่อภาพเริ่มหลังข้อความมาถึงนิดเดียว)
const idle = (fn) => setTimeout(() => setTimeout(fn, Math.max(0, until - Date.now())), 60);
module.exports = { idle, q, rect, still, center, box, ghost, hide, hold, clone, later, shake, burst, ring, caption, glow };
