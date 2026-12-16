const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(__dirname));

// إنشاء أو فتح ملف قاعدة البيانات داخل الفولدر
const db = new sqlite3.Database(path.join(__dirname, 'workshop.db'));

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      brand TEXT,
      model TEXT,
      service TEXT,
      details TEXT,
      booking_date TEXT NOT NULL,
      booking_time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(booking_date, booking_time)
    )
  `);
});

// معرفة المواعيد المحجوزة وعدد حجوزات يوم معين
app.get('/api/availability', (req, res) => {
  const { date } = req.query;
  if (!date) return res.status(400).json({ error: 'التاريخ مطلوب' });

  db.all(
    `SELECT booking_time FROM bookings WHERE booking_date = ? AND status = 'confirmed'`,
    [date],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'خطأ في قراءة قاعدة البيانات' });
      const bookedTimes = rows.map((r) => r.booking_time);
      res.json({
        date,
        count: rows.length,
        remaining: Math.max(0, 3 - rows.length),
        isFull: rows.length >= 3,
        bookedTimes
      });
    }
  );
});

// تسجيل حجز جديد مع منع التكرار والحد الأقصى 3 في اليوم
app.post('/api/book', (req, res) => {
  const { name, phone, brand, model, service, details, date, time } = req.body;

  if (!name || !phone || !date || !time) {
    return res.status(400).json({ error: 'برجاء إدخال الاسم ورقم التليفون والتاريخ والميعاد' });
  }

  db.serialize(() => {
    db.run('BEGIN IMMEDIATE TRANSACTION');

    db.get(
      `SELECT COUNT(*) AS total FROM bookings WHERE booking_date = ? AND status = 'confirmed'`,
      [date],
      (err, row) => {
        if (err) {
          db.run('ROLLBACK');
          return res.status(500).json({ error: 'خطأ في التحقق من عدد حجوزات اليوم' });
        }

        if (row.total >= 3) {
          db.run('ROLLBACK');
          return res.status(400).json({ error: 'عذراً، مواعيد هذا اليوم مكتملة (الحد الأقصى 3 حجوزات يومياً)' });
        }

        db.run(
          `INSERT INTO bookings (customer_name, phone, brand, model, service, details, booking_date, booking_time, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')`,
          [name, phone, brand || '', model || '', service || '', details || '', date, time],
          function (insertErr) {
            if (insertErr) {
              db.run('ROLLBACK');
              if (insertErr.message && insertErr.message.includes('UNIQUE')) {
                return res.status(409).json({ error: 'عذراً، هذا الميعاد تم حجزه بالفعل' });
              }
              return res.status(500).json({ error: 'تعذر حفظ الحجز في قاعدة البيانات' });
            }

            db.run('COMMIT');
            return res.status(201).json({ message: 'تم تسجيل الحجز بنجاح', id: this.lastID });
          }
        );
      }
    );
  });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});