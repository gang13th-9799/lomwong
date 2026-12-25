// สร้าง element สั้นๆ ข้อความจากผู้เล่นเข้าเป็น text node เสมอ
const icon = require('./icons');
// ข้อความที่มีอีโมจิเหรียญหรือคน เปลี่ยนเป็นไอคอนพิกเซล
const rich = (t) => (typeof t === 'string' && /🪙|👤/.test(t) ? t.split(/(🪙|👤)/).map((x) => (x === '🪙' ? icon('coin') : x === '👤' ? icon('me') : x)) : t);
module.exports = function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k.startsWith('aria-') && typeof v === 'boolean') el.setAttribute(k, String(v));
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).map(rich).flat().filter((x) => x !== null && x !== false && x !== undefined));
  return el;
};
