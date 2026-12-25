// เวลา (มิลลิวินาที) ของภาพเคลื่อนไหวแต่ละอย่าง ใช้ร่วมกันทั้งบอท (รอให้จบ) และหน้าจอ (เล่นต่อคิว)
const MS = { draw: 800, drop: 1150, lay: 1500, meld: 2500, take: 2600, fine: 1500, knock: 3000, end: 1500 };
const REST = 90; // เก็บกองแล้วมีใบเข้ามือ เพิ่มใบละเท่านี้
const msOf = (ev) => (ev ? MS[ev.k] + (ev.rest?.length ? 500 + ev.rest.length * REST : 0) : 0);
// โดนหักแต้มเล่นหลังสุดเสมอ ให้เห็นก่อนว่าเกิดอะไรขึ้น
const inOrder = (log) => [...log.filter((e) => e.ev && e.ev.k !== 'fine'), ...log.filter((e) => e.ev?.k === 'fine')];
const paceOf = (log) => log.reduce((t, e) => t + msOf(e.ev), 0);
const DEAL_GAP = 75;
const dealMs = (people, each) => 600 + people * each * DEAL_GAP;
module.exports = { MS, REST, DEAL_GAP, msOf, inOrder, paceOf, dealMs };
