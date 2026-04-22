const cron = require('node-cron');
const db = require('../config/db');
const bot = require('../bot/telegramBot');
let sentCache = {};

cron.schedule('* * * * *', async () => {
  const now = new Date();
  const timeNow = now.toTimeString().slice(0,5);

  console.log("CEK JAM:", timeNow);

  const [patients] = await db.query(`
    SELECT * FROM patients 
    WHERE telegram_id IS NOT NULL
  `);

  patients.forEach(async (p) => {
  if (!p.jadwal) return;

  const times = p.jadwal.split(',').map(t => t.trim());

  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  times.forEach(async (t) => {
    const [h, m] = t.split(':').map(Number);
    const tMinutes = h * 60 + m;

    const key = `${p.id}-${t}-${timeNow}`;

    if (Math.abs(nowMinutes - tMinutes) <= 1 && !sentCache[key]) {

      sentCache[key] = true; // 🔥 cegah spam

      console.log("KIRIM KE:", p.nama);

      await bot.sendMessage(p.telegram_id, `
      Halo ${p.nama} 👋
      Waktunya minum obat (${t}) 💊
      `, {
        reply_markup: {
          inline_keyboard: [
            [
              { text: "✅ Sudah", callback_data: "sudah" },
              { text: "❌ Belum", callback_data: "belum" }
            ]
          ]
        }
      });
      global.io.emit('reminder:sent', {
        nama: p.nama,
        jam: t
      });
    }
  });
});
});