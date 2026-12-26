// รวมทุกอย่าง (หน้าเว็บ ฟอนต์ เซิร์ฟเวอร์) เป็นไฟล์เดียว: dist/lomwong.js
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const src = (f) => path.join(__dirname, 'src', f);

const face = (set, w, range) => `@font-face{font-family:Mitr;font-weight:${w};font-display:block;unicode-range:${range};src:url(data:font/woff2;base64,${fs.readFileSync(src(`mitr-${set}-${w}-normal.woff2`), 'base64')}) format("woff2")}`;
const TH = 'U+0E01-0E5B,U+200C-200D,U+25CC', LA = 'U+0000-00FF,U+2000-206F';
const fonts = [400, 600].map((w) => face('thai', w, TH) + face('latin', w, LA)).join('');

const js = esbuild.buildSync({ entryPoints: [src('client.js')], bundle: true, minify: true, write: false, target: 'es2019' }).outputFiles[0].text;
const html = fs.readFileSync(src('index.html'), 'utf8')
  .replace('/*FONTS*/', () => fonts)
  .replace('/*CSS*/', () => fs.readFileSync(src('style.css'), 'utf8') + fs.readFileSync(src('skin.css'), 'utf8'))
  .replace('/*JS*/', () => js.replace(/<\/script/g, '<\\/script'));

fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/lomwong.html'), html);
// หน้าเว็บสำหรับ GitHub Pages (เล่นออนไลน์): ใส่ที่อยู่ฐานข้อมูลจาก online.json
const conf = path.join(__dirname, 'online.json');
if (fs.existsSync(conf)) {
  const { db, google } = JSON.parse(fs.readFileSync(conf, 'utf8'));
  fs.mkdirSync(path.join(__dirname, 'docs'), { recursive: true });
  fs.copyFileSync(src('sw.js'), path.join(__dirname, 'docs/sw.js'));
  fs.writeFileSync(path.join(__dirname, 'docs/index.html'), html.replace('<meta charset="utf-8">', (m) => `${m}<script>window.LW_DB=${JSON.stringify(db)}${google ? `;window.LW_GOOGLE=${JSON.stringify(google)}` : ''}</script>`));
}
fs.writeFileSync(src('page.js'), `module.exports=${JSON.stringify(html)}`);
esbuild.buildSync({
  entryPoints: [src('server.js')], bundle: true, platform: 'node', target: 'node18',
  outfile: path.join(__dirname, 'dist/lomwong.js'), external: ['bufferutil', 'utf-8-validate'],
});
console.log('ok', fs.statSync(path.join(__dirname, 'dist/lomwong.js')).size);
