// ตัวละคร 8 บิต (ภาพชั่วคราว รอสไตล์ที่ Gang อนุมัติ) วาดเป็นสี่เหลี่ยมบนตาราง 16x24
// จุดเดียวที่วาดตัวละคร: avatar8({ body, face, hair, outfit, item }, pose) เปลี่ยนภาพได้ที่ไฟล์นี้
const SKIN = '#f2c29b', INK = '#20202a', HAIR = '#4a2e20';
module.exports = function avatar8(look, pose = 'idle') {
  const { body = 5, face = 0, hair = 0, outfit = 0, item = 0 } = look || {};
  let out = '';
  const r = (x, y, w, h, c) => { out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`; };
  const female = body < 3, wide = [0, 0, 1, -1, 0, 0, 1, 1][body], top = body === 3 ? 2 : body === 4 ? -1 : 0;
  const x = 5 - wide, w = 6 + wide * 2, ty = 10 + top;
  const shirt = ['#4fb3ff', '#f4f6fb', '#ff8a5c', '#d9e4f5', '#2b3050'][outfit];
  const pants = ['#3f6b4a', '#1f2a55', '#2fa59a', '#4a4f63', '#2b3050'][outfit];
  const long = outfit === 3 || outfit === 4;
  // ขา รองเท้า
  const ly = ty + 6, lh = 22 - ly;
  r(x + 1, ly, 2, lh, long ? pants : SKIN); r(x + w - 3, ly, 2, lh, long ? pants : SKIN);
  if (!long) { r(x + 1, ly, w - 2, 2, pants); }
  r(x, 22, 3, 1, outfit ? INK : '#e0533d'); r(x + w - 3, 22, 3, 1, outfit ? INK : '#e0533d');
  // ตัว แขน
  r(x, ty, w, 6, shirt);
  const up = pose === 'happy' || pose === 'attack' ? -3 : 0;
  r(x - 2, ty + up, 2, 2, shirt); r(x - 2, ty + 2 + up, 2, 3, long ? shirt : SKIN);
  r(x + w, ty, 2, 2, shirt); r(x + w, ty + 2, 2, 3, long ? shirt : SKIN);
  if (outfit === 4) { r(7, ty, 2, 4, '#f4f6fb'); r(7, ty + 1, 2, 3, '#c1121f'); }
  if (outfit === 1) r(7, ty, 2, 4, '#1f2a55');
  if (outfit === 3) r(7, ty, 2, 5, '#3567c9');
  if (outfit === 2) { r(x + 1, ty + 1, 1, 1, '#ffe066'); r(x + w - 2, ty + 3, 1, 1, '#ffe066'); }
  // หัว
  const hy = 3 + top;
  r(4, hy, 8, 7, SKIN);
  r(4, hy - 1, 8, 2, HAIR); r(4, hy + 1, 1, 2, HAIR); r(11, hy + 1, 1, 2, HAIR);
  if (hair === 1 || female) r(3, hy + 1, 1, hair === 1 ? 9 : 5, HAIR), r(12, hy + 1, 1, hair === 1 ? 9 : 5, HAIR);
  if (hair === 2) { r(12, hy, 2, 2, HAIR); r(13, hy + 2, 1, 5, HAIR); }
  if (hair === 3) for (let i = 4; i < 12; i += 2) r(i, hy - 3, 1, 2, HAIR);
  if (hair === 4) { r(3, hy - 2, 10, 3, HAIR); r(2, hy, 2, 3, HAIR); r(12, hy, 2, 3, HAIR); }
  // หน้า
  const ey = hy + 3;
  r(6, ey, 1, 1, INK); if (face === 4) r(9, ey, 2, 1, INK); else r(9, ey, 1, 1, INK);
  if (face === 2) { for (const gx of [5, 8]) { r(gx, ey - 1, 3, 1, INK); r(gx, ey + 1, 3, 1, INK); } r(5, ey, 1, 1, INK); r(10, ey, 1, 1, INK); }
  if (face === 3) r(6, ey + 2, 4, 1, HAIR);
  if (pose === 'sad') { r(7, ey + 2, 2, 1, INK); r(6, ey + 3, 1, 1, INK); r(9, ey + 3, 1, 1, INK); }
  else if (face === 1 || pose === 'happy') { r(6, ey + 2, 4, 1, '#fff'); r(7, ey + 3, 2, 1, '#b8434f'); }
  else r(7, ey + (face === 3 ? 3 : 2), 2, 1, '#b8434f');
  // ของถือ (มือขวาของภาพ)
  const hx = x + w + 1;
  if (item === 1) { r(hx, ty + 3, 1, 2, INK); r(hx - 1, ty + 5, 3, 3, '#e5383b'); r(hx, ty + 8, 1, 3, '#e5383b'); } // ร่มหุบ
  if (item === 2) { r(hx - 1, ty + 5, 4, 3, '#8a5a2b'); r(hx, ty + 4, 2, 1, INK); }
  if (item === 3 || item === 4) {
    const blade = item === 4 ? '#ffd23f' : '#d7dde8';
    r(hx, ty - 8, 1, 11, blade); r(hx - 1, ty + 3, 3, 1, '#7a5c00'); r(hx, ty + 4, 1, 2, INK);
  }
  const el = document.createElement('span');
  el.className = 'av8';
  el.innerHTML = `<svg viewBox="0 -3 18 27" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`;
  return el;
};
