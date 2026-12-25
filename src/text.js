const seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
const split = (w) => Array.from(seg.segment(w), (s) => s.segment);

// ตัดช่องว่าง/อักขระล่องหน และรวมนิคหิต+สระอาเป็นสระอำ เพื่อให้พิมพ์ต่างคีย์บอร์ดแล้วยังตรงกัน
const normalize = (s) => String(s).toLowerCase()
  .replace(/[\s\u200b-\u200d\ufeff.\-]/g, '')
  .replace(/\u0e4d([\u0e48-\u0e4b]?)\u0e32/g, '$1\u0e33')
  .replace(/เเ/g, 'แ')
  .normalize('NFC');

function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
module.exports = { split, normalize, distance, shuffle };
