// จัดการหลายโต๊ะและข้อความเข้าออก ใช้ร่วมกันทั้งเซิร์ฟเวอร์ Node และแอป Android
const { Room } = require('./room');
const { createBook } = require('./profile');
const MAX_ROOMS = 200, EMPTY_ROOM_MS = 10 * 60 * 1000;

function createHub(book = createBook()) {
  const rooms = new Map();
  const newRoom = () => {
    if (rooms.size >= MAX_ROOMS) return null;
    let code;
    do code = String(Math.floor(1000 + Math.random() * 9000)); while (rooms.has(code));
    const r = new Room(code, book);
    rooms.set(code, r);
    return r;
  };
  const sweep = setInterval(() => {
    for (const [code, r] of rooms) {
      if (r.emptySince && Date.now() - r.emptySince > EMPTY_ROOM_MS) { r.destroy(); rooms.delete(code); }
    }
  }, 10000);

  return {
    board: () => book.board(),
    list: () => [...rooms.values()].filter((r) => r.humans().length).map((r) => ({
      code: r.code, host: r.get(r.hostId)?.name, count: r.humans().length, game: r.gameId, rate: r.settings.rate, need: r.need(),
    })),
    // send รับ object คืนตัวรับข้อความของการเชื่อมต่อนั้น
    connect(send) {
      let room = null, player = null, budget = 200;
      const refill = setInterval(() => { budget = 200; }, 1000);
      return {
        message(raw) {
          if (--budget < 0) return;
          let m;
          try { m = JSON.parse(raw); } catch { return; }
          if (!m || typeof m !== 'object') return;
          if (!player) {
            if (m.t !== 'join' || typeof m.key !== 'string' || m.key.length < 16) return;
            const r = m.room ? rooms.get(String(m.room)) : newRoom();
            if (r && !m.room && Object.hasOwn(Room.GAMES, m.game)) r.gameId = m.game;
            if (!r) return send({ t: 'nojoin', text: m.room ? `ไม่พบโต๊ะ ${String(m.room).slice(0, 8)} เช็กรหัสอีกที` : 'โต๊ะเต็มแล้ว ลองใหม่ภายหลัง' });
            const got = r.join(m.key, m.name, send, m.av, m.chips, { code: m.save, pin: m.pin });
            if (got.error && !m.room) { r.destroy(); rooms.delete(r.code); }
            if (got.error) return send({ t: 'nojoin', text: got.error });
            room = r; player = got.player;
          } else if (player.send === send) room.handle(player, m);
        },
        close() { clearInterval(refill); if (player) room.leave(player, send); },
      };
    },
    destroy() { clearInterval(sweep); rooms.forEach((r) => r.destroy()); rooms.clear(); },
  };
}
module.exports = { createHub };
