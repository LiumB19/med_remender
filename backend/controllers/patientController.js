const db = require('../config/db');
const bot = require('../bot/telegramBot');

// ===============================
// ➕ TAMBAH PASIEN
// ===============================
exports.createPatient = async (req, res) => {
  try {
    const {
      nama,
      telegram_id,
      obat,
      jadwal,
      diagnosa,
      tanggal_lahir,
      jenis_kelamin,
      dokter,
      catatan,
      user_id
    } = req.body;

    console.log("DATA MASUK:", req.body);

    // 🔥 VALIDASI
    if (!nama || !obat || !jadwal) {
      return res.status(400).json({ error: "Data tidak lengkap" });
    }

    // 🔥 QUERY SUDAH FIX (JUMLAH ? = 10)
    const sql = `
      INSERT INTO patients 
      (nama, telegram_id, obat, jadwal, status, diagnosa, tanggal_lahir, jenis_kelamin, dokter, catatan, user_id)
      VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)
    `;

    // 🔥 EXECUTE QUERY
    await db.query(sql, [
      nama,
      telegram_id || null,
      obat,
      jadwal,
      diagnosa || '-',
      tanggal_lahir || null,
      jenis_kelamin || '-',
      dokter || '-',
      catatan || '-',
      user_id || 1
    ]);

    // 🔥 REALTIME (optional)
    if (global.io) {
      global.io.emit('patient:new', {
        message: 'Pasien baru ditambahkan'
      });
    }

    res.json({
      success: true,
      message: "Pasien berhasil ditambahkan"
    });

  } catch (err) {
    console.error("ERROR CREATE PATIENT:", err);
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
};

// ===============================
// ✏️ UPDATE JADWAL
// ===============================
exports.updatePatient = (req, res) => {
  try {
    const { id } = req.params;
    const { jadwal } = req.body;

    console.log("UPDATE ID:", id);
    console.log("JADWAL BARU:", jadwal);

    db.query(
      "UPDATE patients SET jadwal = ? WHERE id = ?",
      [jadwal, id],
      (err, result) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ error: err });
        }

        // 🔥 realtime
        if (global.io) {
          global.io.emit('patient:update', {
            message: 'Jadwal diupdate'
          });
        }

        res.json({ message: "Update berhasil" });
      }
    );

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};


// ===============================
// ⏰ GET REMINDER
// ===============================
exports.getReminders = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT nama, obat, jadwal AS jam
      FROM patients
      WHERE jadwal IS NOT NULL
    `);

    res.json(rows);

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ===============================
// 📋 GET SEMUA PASIEN
// ===============================
exports.getPatients = async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM patients");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ===============================
// 📩 KIRIM MANUAL TELEGRAM
// ===============================
exports.sendManualReminder = (req, res) => {
  const { id } = req.params;

  db.query(
    "SELECT * FROM patients WHERE id = ?",
    [id],
    async (err, rows) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: err });
      }

      if (rows.length === 0) {
        return res.status(404).json({ error: "Pasien tidak ditemukan" });
      }

      const p = rows[0];

      if (!p.telegram_id) {
        return res.json({ message: "Telegram ID kosong" });
      }

      try {
        await bot.sendMessage(
          p.telegram_id,
          `⏰ Reminder obat:\n${p.obat}`
        );

        res.json({ message: "Pesan terkirim" });

      } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Gagal kirim pesan" });
      }
    }
  );
};