// ไอคอนพิกเซล 12x12: ตัวอักษรหนึ่งตัวคือหนึ่งสี วาดเป็น SVG คมทุกขนาด
const C = { k: '#1b1a26', w: '#f6ecd9', c: '#d9c6a3', b: '#8a5a3c', B: '#5e3a28', r: '#c94a4a', g: '#e6bd5c', G: '#a87a2c', s: '#5b6f94', l: '#9fb4d4', p: '#f0b98f', n: '#3f8f6b', y: '#fff2c4' };
const M = {
  crown: ['            ', '     kk     ', '    kyyk    ', ' kk kggk kk ', 'kygkkggkkgyk', 'kggkgggggkgk', ' kgggggggggk', ' kgrggsggrgk', ' kgggggggggk', ' kGGGGGGGGGk', '  kkkkkkkkk ', '            '],
  bowl: ['    kkkk    ', '   krwwrk   ', '   kwrrwk   ', '   krwwrk   ', '    kkkk    ', '            ', ' kkkkkkkkkk ', 'kcBBBBBBBBck', 'kbccccccccbk', ' kbbbbbbbBk ', '  kbbbbBBk  ', '   kkkkkk   '],
  cup: [' kkkkkkkkkk ', 'kkyggggggGkk', 'k kyggggGk k', 'k kyggggGk k', ' kkyggggGkk ', '   kyggGk   ', '    kgGk    ', '     kk     ', '    kgGk    ', '   kbbbbk   ', '   kBBBBk   ', '   kkkkkk   '],
  book: ['            ', ' kkkkkkkkkk ', ' krrrrrrrwk ', ' krggggrrwk ', ' krrrrrrrwk ', ' krggggrrwk ', ' krrrrrrrwk ', ' krrrrrrrwk ', ' krrrrrrrwk ', ' kwwwwwwwck ', ' kkkkkkkkkk ', '            '],
  log: ['  kkkkkkkk  ', ' kcwwwwwwck ', ' kkkwwwwkkk ', '   kwwwwk   ', '  kwssswwk  ', '  kwwwwwwk  ', '  kwsssswk  ', '  kwwwwwwk  ', '  kwssswwk  ', ' kkkwwwwkkk ', ' kcwwwwwwck ', '  kkkkkkkk  '],
  sound: ['            ', '     kk   k ', '    klk k  k', ' kkkllk  k k', ' klllkk  k k', ' klllkk  k k', ' klllkk  k k', ' kkkllk  k k', '    klk k  k', '     kk   k ', '            ', '            '],
  mute: ['            ', '     kk     ', '    klk     ', ' kkkllk r r ', ' klllkk r r ', ' klllkk  r  ', ' klllkk  r  ', ' kkkllk r r ', '    klk r r ', '     kk     ', '            ', '            '],
  me: ['   kkkkkk   ', '  kbbbbbbk  ', '  kbbbbbbk  ', '  kbppppbk  ', '  kpkppkpk  ', '  kppppppk  ', '   kpppp k  ', '  kkrrrrkk  ', ' krrrrrrrrk ', ' krrrrrrrrk ', ' krkrrrrkrk ', ' kkkkkkkkkk '],
  close: ['            ', ' kk      kk ', ' krk    krk ', '  krk  krk  ', '   krkkrk   ', '    krrk    ', '    krrk    ', '   krkkrk   ', '  krk  krk  ', ' krk    krk ', ' kk      kk ', '            '],
  coin: ['   kkkkkk   ', '  krrwwrrk  ', ' krrrwwrrrk ', 'krrwwwwwwrrk', 'krrwrrrrwrrk', 'kwwwrrrrwwwk', 'kwwwrrrrwwwk', 'krrwrrrrwrrk', 'krrwwwwwwrrk', ' krrrwwrrrk ', '  krrwwrrk  ', '   kkkkkk   '], // ชิปขาวแดง
  full: ['wwww    wwww', 'wwww    wwww', 'ww        ww', 'ww        ww', '            ', '            ', '            ', '            ', 'ww        ww', 'ww        ww', 'wwww    wwww', 'wwww    wwww'],
  unfull: ['   ww  ww   ', '   ww  ww   ', '   ww  ww   ', 'wwwww  wwwww', 'wwww    wwww', '            ', '            ', 'wwww    wwww', 'wwwww  wwwww', '   ww  ww   ', '   ww  ww   ', '   ww  ww   '],
  plus: ['  kkkkkkkk  ', ' kbbbbbbbbk ', 'kbnnnnnnnnbk', 'kbnnnwwnnnbk', 'kbnnnwwnnnbk', 'kbnwwwwwwnbk', 'kbnwwwwwwnbk', 'kbnnnwwnnnbk', 'kbnnnwwnnnbk', 'kbnnnnnnnnbk', ' kbbbbbbbbk ', '  kkkkkkkk  '],
  door: ['  kkkkkkkk  ', '  kBBBBBBk  ', '  kBbbbbBk  ', '  kBbbbbBk  ', '  kBbbbbBk  ', '  kBbbbbBk  ', '  kBbbbgBk  ', '  kBbbbgBk  ', '  kBbbbbBk  ', '  kBbbbbBk  ', '  kBbbbbBk  ', ' kkkkkkkkkk '],
  bot: ['     kk     ', '     rr     ', '     kk     ', ' kkkkkkkkkk ', ' kllllllllk ', 'kklwwllwwlkk', 'sklwkllwklks', 'kkllllllllkk', ' klkkkkkklk ', ' klkwkwkklk ', ' kllllllllk ', ' kkkkkkkkkk '],
  back: ['            ', '     kk     ', '    kwk     ', '   kwwkkkkk ', '  kwwwwwwwk ', ' kwwwwwwwwk ', '  kwwwwwwwk ', '   kwwkkkkk ', '    kwk     ', '     kk     ', '            ', '            '],
};
module.exports = function icon(name) {
  let o = '';
  M[name].forEach((row, y) => { for (let x = 0; x < 12;) { const c = row[x]; let n = 1; while (row[x + n] === c) n++; if (C[c]) o += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${C[c]}"/>`; x += n; } });
  const el = document.createElement('i');
  el.className = `ico ico-${name}`; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="0 0 12 12" shape-rendering="crispEdges">${o}</svg>`;
  return el;
};
