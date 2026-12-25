// เสียงเตือนสั้น ๆ ด้วย WebAudio (ไม่ต้องมีไฟล์เสียง) พร้อมสั่น
let ctx = null, off = false;
try { off = localStorage.getItem('lw-mute') === '1'; } catch {}
const unlock = () => { // เบราว์เซอร์ให้เปิดเสียงได้หลังผู้เล่นแตะจอแล้ว
  try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch {}
};
if (typeof document !== 'undefined') document.addEventListener('pointerdown', unlock, true);
const TUNES = { turn: [[520, 0.12]], mine: [[660, 0.12], [880, 0.22]], hurry: [[988, 0.12], [0, 0.08], [988, 0.12], [0, 0.08], [988, 0.2]], win: [[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.35]] };
const BUZZ = { turn: 60, mine: [150, 80, 150], hurry: [300, 100, 300], win: [100, 60, 100, 60, 300] };
function play(name, wait = 0) {
  if (off) return;
  try { navigator.vibrate?.(BUZZ[name]); } catch {}
  if (!ctx) return;
  let t = ctx.currentTime + wait;
  for (const [f, d] of TUNES[name]) {
    if (f) {
      const o = ctx.createOscillator(), v = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      v.gain.setValueAtTime(0.3, t); v.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(v); v.connect(ctx.destination); o.start(t); o.stop(t + d);
    }
    t += d;
  }
}
// เสียงไพ่: เสียงซ่าสั้นๆ ผ่านตัวกรอง ให้เหมือนกระดาษ [เริ่มวินาทีที่, ความถี่ต้น, ความถี่ท้าย, ยาว, ความดัง]
const CARDS = {
  draw: [[0, 1400, 4200, 0.17, 0.16]], // ปาดไพ่ออกจากกอง
  lay: [[0, 1100, 500, 0.07, 0.3], [0.08, 1300, 600, 0.07, 0.26], [0.16, 1100, 450, 0.09, 0.3]], // วางเรียงลงโต๊ะ
  put: [[0, 1100, 450, 0.09, 0.3]], // ฝากหนึ่งใบ
  drop: [[0, 3200, 1500, 0.1, 0.12], [0.09, 800, 300, 0.1, 0.36]], // โยนลงกองทิ้ง
};
CARDS.take = [...CARDS.draw, ...CARDS.lay.map(([at, ...x]) => [at + 0.2, ...x])];
let hiss = null;
function card(name, wait = 0) {
  if (off || !ctx) return;
  if (!hiss) {
    hiss = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  for (const [at, from, to, len, loud] of CARDS[name]) {
    const t = ctx.currentTime + wait + at, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain();
    n.buffer = hiss; f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    v.gain.setValueAtTime(0.001, t); v.gain.exponentialRampToValueAtTime(loud * 1.8, t + 0.012); v.gain.exponentialRampToValueAtTime(0.001, t + len);
    n.connect(f); f.connect(v); v.connect(ctx.destination); n.start(t); n.stop(t + len);
  }
}
const muted = () => off;
const toggle = () => { off = !off; try { localStorage.setItem('lw-mute', off ? '1' : '0'); } catch {} if (!off) { unlock(); play('turn'); } };
module.exports = { play, card, muted, toggle };
