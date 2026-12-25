// ไพ่ แต้ม และการจับกองของดัมมี่ ใช้ร่วมกันระหว่างกติกากับบอท
const SUITS = ['c', 'd', 'h', 's'];

const speto = (k) => (k.r === 2 && k.s === 'c') || (k.r === 12 && k.s === 's');
// K = หน่วยคิดชิปของวง: ครบ 50 แต้มนับ 1K เศษปัดทิ้ง (ติดลบก็ตัดเศษเข้าหาศูนย์) ไม่เกี่ยวกับไพ่ K
const K_POINTS = 50;
const toK = (pts) => Math.trunc(pts / K_POINTS) || 0;
const points = (k) => (speto(k) ? 50 : k.r === 14 ? 15 : k.r >= 10 ? 10 : 5);
function isMeld(cards) {
  if (cards.length < 3) return false;
  if (cards.every((k) => k.r === cards[0].r)) return true;
  if (!cards.every((k) => k.s === cards[0].s)) return false;
  const r = cards.map((k) => k.r).sort((a, b) => a - b);
  return r.every((v, i) => !i || v === r[i - 1] + 1);
}
const fits = (meld, k) => isMeld([...meld.cards, k]);
// กองที่ดีที่สุดแบบง่าย: ตองก่อน แล้วค่อยเรียง
function findMeld(hand) {
  for (let r = 14; r >= 2; r--) {
    const same = hand.filter((k) => k.r === r);
    if (same.length >= 3) return same;
  }
  for (const s of SUITS) {
    let run = [];
    for (const k of hand.filter((x) => x.s === s).sort((a, b) => a.r - b.r)) {
      if (run.length && k.r !== run[run.length - 1].r + 1) { if (run.length >= 3) return run; run = []; }
      run.push(k);
    }
    if (run.length >= 3) return run;
  }
  return null;
}
// ทิ้งเต็ม: ใบที่ทิ้งทำให้กองทิ้งมีครบกองอยู่แล้ว (ร่วมกับไพ่ในกองสองใบ)
const fills = (pile, k) => pile.some((a, i) => pile.slice(i + 1).some((b) => isMeld([a, b, k])));
const show = (cards) => cards.map((k) => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[k.r] || k.r) + { c: '♣', d: '♦', h: '♥', s: '♠' }[k.s]).join(' ');
const sum = (cards) => cards.reduce((t, k) => t + points(k), 0);
module.exports = { SUITS, speto, K_POINTS, toK, points, isMeld, fits, findMeld, fills, show, sum };
