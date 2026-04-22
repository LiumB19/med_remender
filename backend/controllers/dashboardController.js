const db = require('../config/db');
exports.getWeeklyReport = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.id, p.nama,
      DATE(l.tanggal) as date,
      l.status
      FROM patients p
      LEFT JOIN medication_logs l ON p.id = l.patient_id
      WHERE l.tanggal >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
    `);

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

exports.getStats = async (req, res) => {
  try {
    const [[total]] = await db.query("SELECT COUNT(*) as total FROM patients");

    const [[todayLogs]] = await db.query(`
      SELECT 
        SUM(status='sudah') as sudah,
        SUM(status='belum') as belum
      FROM medication_logs
      WHERE tanggal = CURDATE()
    `);

    res.json({
      total: total.total,
      sudah: todayLogs.sudah || 0,
      belum: todayLogs.belum || 0
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getWeeklyReport = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.id, p.nama,
      DATE(l.tanggal) as date,
      l.status
      FROM patients p
      LEFT JOIN medication_logs l 
      ON p.id = l.patient_id 
      AND l.tanggal >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
    `);

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

exports.getReport = async (req, res) => {
  try {
    // total pasien
    const [totalPatients] = await db.query(
      "SELECT COUNT(*) as total FROM patients"
    );

    // pasien sudah minum
    const [done] = await db.query(
      "SELECT COUNT(*) as total FROM patients WHERE status = 'ok'"
    );

    // pasien belum
    const [pending] = await db.query(
      "SELECT COUNT(*) as total FROM patients WHERE status = 'pending'"
    );

    res.json({
      total: totalPatients[0].total,
      done: done[0].total,
      pending: pending[0].total
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};