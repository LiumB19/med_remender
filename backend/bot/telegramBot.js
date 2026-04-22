const TelegramBot = require('node-telegram-bot-api');
const db = require('../config/db');
console.log("BOT RUNNING...");
require('dotenv').config();

const bot = new TelegramBot(process.env.TELEGRAM_TOKEN, {
  polling: true
});


// ========================================
// ✅ 1. START TANPA TOKEN (MODE MANUAL)
// ========================================
bot.onText(/\/start$/, (msg) => {
  const chatId = msg.chat.id;

  console.log("User start tanpa token:", chatId);

  bot.sendMessage(chatId, `
Halo 👋

ID Telegram kamu adalah:
${chatId}

Silakan kirim ID ini ke admin untuk aktivasi sistem.
  `);
});


// ========================================
// ✅ 2. START DENGAN TOKEN (AUTO CONNECT)
// ========================================
bot.onText(/\/start (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const token = match[1];

  console.log("Chat ID:", chatId);
  console.log("Token:", token);

  try {
    // 🔍 cari pasien berdasarkan token
    const [rows] = await db.query(
      "SELECT * FROM patients WHERE token = ?",
      [token]
    );

    if (rows.length > 0) {
      const patient = rows[0];

      // 💾 simpan telegram_id
      await db.query(
        "UPDATE patients SET telegram_id = ? WHERE id = ?",
        [chatId, patient.id]
      );

      bot.sendMessage(chatId, `
Halo ${patient.nama} 👋

Akun kamu berhasil terhubung ke sistem ✅

Kamu akan menerima pengingat minum obat sesuai jadwal 💊
      `);

    } else {
      bot.sendMessage(chatId, "Token tidak valid ❌");
    }

  } catch (err) {
    console.error("Error DB:", err);
    bot.sendMessage(chatId, "Terjadi error server ❌");
  }
});


// ========================================
// ✅ 3. HANDLE RESPON PASIEN (SUDAH/BELUM)
// ========================================
bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text.toLowerCase();

  // hindari bentrok dengan /start
  if (text.startsWith('/start')) return;

  let status = null;

  if (text.includes("sudah") || text.includes("udah")) status = "sudah";
  if (text.includes("belum") || text.includes("blm")) status = "belum";

  if (status) {
    try {
      const [rows] = await db.query(
        "SELECT * FROM patients WHERE telegram_id = ?",
        [chatId]
      );

      if (rows.length > 0) {
        const patient = rows[0];

        await db.query(
          "INSERT INTO medication_logs (patient_id, tanggal, waktu, status) VALUES (?, CURDATE(), CURTIME(), ?)",
          [patient.id, status]
        );

        await db.query(
          "UPDATE patients SET status = ? WHERE id = ?",
          [
            status === "sudah" ? "ok" : "pending",
            patient.id
          ]
        );

        bot.sendMessage(chatId, "Terima kasih, data sudah dicatat 👍");
      }

    } catch (err) {
      console.error(err);
    }
  }
});

bot.on('callback_query', async (query) => {
  const chatId = query.message.chat.id;
  const status = query.data;

  try {
    const [rows] = await db.query(
      "SELECT * FROM patients WHERE telegram_id = ?",
      [chatId]
    );

    if (rows.length > 0) {
      const patient = rows[0];

      await db.query(
        "INSERT INTO medication_logs (patient_id, tanggal, waktu, status) VALUES (?, CURDATE(), CURTIME(), ?)",
        [patient.id, status]
      );

      await db.query(
        "UPDATE patients SET status = ? WHERE id = ?",
        [
          status === "sudah" ? "ok" : "pending",
          patient.id
        ]
      );

      bot.sendMessage(chatId, "✅ Data berhasil dicatat");

      global.io.emit('patient:update');
    }

  } catch (err) {
    console.error(err);
  }
});

// ========================================
// ✅ 4. EXPORT BOT
// ========================================
module.exports = bot;