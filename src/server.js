const http = require('http');
const fs = require('fs');
const { createBook } = require('./profile');
const { execFileSync, spawn } = require('child_process');
const os = require('os');
const { WebSocketServer } = require('ws');
const { createHub } = require('./hub');
const PAGE = require('./page'); // สร้างโดย build.js

const PORT = Number(process.env.PORT) || 3000;
// สมุดตัวละครเก็บเป็นไฟล์ข้างโปรแกรม
const SAVE = process.env.SAVE || require('path').join(__dirname, 'lomwong-save.json');
const hub = createHub(createBook(() => (fs.existsSync(SAVE) ? fs.readFileSync(SAVE, 'utf8') : null), (text) => fs.writeFile(SAVE, text, () => {})));
let publicUrl = null; // ลิงก์ออนไลน์ เมื่อสั่ง node lomwong.js online

function lanAddresses() {
  const out = [];
  const forced = process.argv.find((a) => a.startsWith('ip='));
  if (forced) return [forced.slice(3)];
  let all = {};
  try { all = os.networkInterfaces(); } catch {} // Android บางรุ่นห้ามอ่านรายการนี้
  for (const [name, list] of Object.entries(all)) {
    if (/^(docker|br-|veth|utun|vmnet|vEthernet)/i.test(name)) continue;
    for (const a of list) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) out.push(a.address);
  }
  if (!out.length) {
    try {
      const text = execFileSync('ifconfig', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000 });
      for (const m of text.matchAll(/inet (?:addr:)?((?:192\.168|10|172\.(?:1[6-9]|2\d|3[01]))\.[\d.]+)/g)) out.push(m[1]);
    } catch {}
  }
  const rank = (a) => (a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : 2);
  return out.sort((a, b) => rank(a) - rank(b));
}

// เปิดผ่าน IP ในบ้าน = โหมด Wi-Fi จึงโชว์รายชื่อห้องได้ ถ้าเปิดผ่านโดเมนต้องรู้รหัสห้อง
const isLan = (host = '') => /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);

const server = http.createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/info') {
    const lan = isLan(req.headers.host);
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(JSON.stringify({
      lan,
      url: publicUrl || (lan && lanAddresses()[0] ? `http://${lanAddresses()[0]}:${PORT}` : null),
      rooms: lan ? hub.list() : [],
      board: lan ? hub.board() : null,
    }));
  }
  if (path === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
    return res.end(PAGE);
  }
  res.writeHead(404).end();
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });
wss.on('connection', (ws) => {
  const conn = hub.connect((m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); });
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', (raw) => conn.message(raw));
  ws.on('close', () => conn.close());
});

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
}, 10000);

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `พอร์ต ${PORT} ถูกใช้อยู่ ปิดเกมที่เปิดค้างไว้ก่อน หรือสั่ง PORT=3001 node lomwong.js` : e.message);
  process.exit(1);
});
server.listen(PORT, () => {
  console.log('\n  ล้อมวง เปิดแล้ว\n');
  console.log(`  เครื่องนี้:      http://localhost:${PORT}`);
  for (const a of lanAddresses()) console.log(`  เพื่อนในวง Wi-Fi: http://${a}:${PORT}`);
  console.log('\n  ปิดเกม: กด Ctrl+C\n');
  // บนมือถือ (Termux) เปิดหน้าเกมในเบราว์เซอร์ให้เลย
  run('termux-wake-lock', []);
  run('termux-open-url', [`http://localhost:${PORT}`]);
  if (process.argv.includes('online')) goOnline();
});

function run(cmd, args) { spawn(cmd, args, { stdio: 'ignore' }).on('error', () => {}); }

// เปิดอุโมงค์ Cloudflare แบบไม่ต้องสมัคร ให้เพื่อนเข้าจากอินเทอร์เน็ตได้
function goOnline() {
  console.log('  กำลังเปิดลิงก์ออนไลน์...');
  const tunnel = spawn('cloudflared', ['tunnel', '--url', `http://127.0.0.1:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  const read = (chunk) => {
    const m = String(chunk).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (m && !publicUrl) { publicUrl = m[0]; console.log(`\n  ลิงก์ออนไลน์: ${publicUrl}\n`); }
  };
  tunnel.stdout.on('data', read);
  tunnel.stderr.on('data', read);
  tunnel.on('error', () => console.log('  ยังไม่มี cloudflared ให้สั่ง: pkg install cloudflared'));
  tunnel.on('exit', () => { publicUrl = null; console.log('  ลิงก์ออนไลน์ปิดแล้ว'); });
  process.on('exit', () => tunnel.kill());
}
