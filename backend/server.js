const express = require('express');
const cors    = require('cors');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const path    = require('path');
const db      = require('./db');
require('dotenv').config();

const app  = express();
const PORT = process.env.PORT || 5000;

// ── MIDDLEWARE ──────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..')));

// ── HELPER: verify JWT token ────────────────────────────────
function verifyToken(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid token' });
  }
}

// ── INIT: ensure gym_settings table & default status exist ──
db.query(
  'CREATE TABLE IF NOT EXISTS gym_settings (`key` VARCHAR(50) PRIMARY KEY, `value` VARCHAR(255) NOT NULL)',
  () => {
    db.query("INSERT IGNORE INTO gym_settings (`key`, `value`) VALUES ('gym_status', 'open')", () => {});
  }
);

// ── HEALTH CHECK ────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ message: '✅ FitBook server is running!' });
});

// ── GYM STATUS (public read, admin write) ───────────────────
app.get('/api/gym-status', (req, res) => {
  db.query("SELECT `value` FROM gym_settings WHERE `key` = 'gym_status'", (err, results) => {
    if (err || results.length === 0) return res.json({ status: 'open' });
    res.json({ status: results[0].value });
  });
});

app.put('/api/gym-status', verifyToken, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access only' });
  const { status } = req.body;
  if (status !== 'open' && status !== 'closed') {
    return res.status(400).json({ message: 'Status must be "open" or "closed"' });
  }
  db.query("UPDATE gym_settings SET `value` = ? WHERE `key` = 'gym_status'", [status], (err) => {
    if (err) return res.status(500).json({ message: 'Could not update gym status' });
    res.json({ message: `Gym is now ${status}`, status });
  });
});

// ══════════════════════════════════════════════════════════
// AUTH ROUTES
// ══════════════════════════════════════════════════════════

// REGISTER
app.post('/api/register', async (req, res) => {
  const { name, email, password, phone, role } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Please fill all required fields' });
  }

  try {
    // Check if email already exists
    db.query('SELECT id FROM users WHERE email = ?', [email], async (err, results) => {
      if (err) return res.status(500).json({ message: 'Server error' });
      if (results.length > 0) return res.status(400).json({ message: 'Email already registered' });

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Insert user
      const sql = 'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)';
      db.query(sql, [name, email, hashedPassword, role || 'member'], (err, result) => {
        if (err) return res.status(500).json({ message: 'Could not register user' });
        res.status(201).json({ message: '✅ Registration successful!' });
      });
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// LOGIN
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Please enter email and password' });
  }

  db.query('SELECT * FROM users WHERE email = ?', [email], async (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.length === 0) return res.status(401).json({ message: 'Invalid email or password' });

    const user = results[0];

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid email or password' });

    // Create JWT token
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: '✅ Login successful!',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  });
});

// ══════════════════════════════════════════════════════════
// CLASSES ROUTES
// ══════════════════════════════════════════════════════════

// GET all classes
app.get('/api/classes', (req, res) => {
  const sql = `
    SELECT c.*, t.name as trainer_name, t.specialty
    FROM classes c
    LEFT JOIN trainers t ON c.trainer_id = t.id
    ORDER BY c.schedule ASC
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ message: 'Could not fetch classes' });
    res.json(results);
  });
});

// ADD new class (admin only)
app.post('/api/classes', verifyToken, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access only' });

  const { name, trainer_id, schedule, capacity } = req.body;
  if (!name || !schedule || !capacity) {
    return res.status(400).json({ message: 'Please fill all fields' });
  }

  db.query(
    'INSERT INTO classes (name, trainer_id, schedule, capacity) VALUES (?, ?, ?, ?)',
    [name, trainer_id, schedule, capacity],
    (err, result) => {
      if (err) return res.status(500).json({ message: 'Could not add class' });
      res.status(201).json({ message: '✅ Class added successfully!', id: result.insertId });
    }
  );
});

// DELETE class (admin only)
app.delete('/api/classes/:id', verifyToken, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access only' });

  db.query('DELETE FROM classes WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ message: 'Could not delete class' });
    res.json({ message: '✅ Class deleted successfully!' });
  });
});

// ══════════════════════════════════════════════════════════
// TRAINERS ROUTES
// ══════════════════════════════════════════════════════════

// GET all trainers
app.get('/api/trainers', (req, res) => {
  db.query('SELECT * FROM trainers', (err, results) => {
    if (err) return res.status(500).json({ message: 'Could not fetch trainers' });
    res.json(results);
  });
});

// ADD trainer (admin only)
app.post('/api/trainers', verifyToken, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access only' });

  const { name, specialty, phone } = req.body;
  if (!name || !specialty) return res.status(400).json({ message: 'Please fill all fields' });

  db.query(
    'INSERT INTO trainers (name, specialty, phone) VALUES (?, ?, ?)',
    [name, specialty, phone],
    (err, result) => {
      if (err) return res.status(500).json({ message: 'Could not add trainer' });
      res.status(201).json({ message: '✅ Trainer added!', id: result.insertId });
    }
  );
});

// DELETE trainer (admin only)
app.delete('/api/trainers/:id', verifyToken, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access only' });

  db.query('DELETE FROM trainers WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ message: 'Could not delete trainer' });
    res.json({ message: '✅ Trainer deleted!' });
  });
});

// ══════════════════════════════════════════════════════════
// BOOKINGS ROUTES
// ══════════════════════════════════════════════════════════

// GET my bookings (member)
app.get('/api/bookings/my', verifyToken, (req, res) => {
  const sql = `
    SELECT b.*, c.name as class_name, c.schedule, t.name as trainer_name
    FROM bookings b
    JOIN classes c ON b.class_id = c.id
    LEFT JOIN trainers t ON c.trainer_id = t.id
    WHERE b.user_id = ?
    ORDER BY b.booked_at DESC
  `;
  db.query(sql, [req.user.id], (err, results) => {
    if (err) return res.status(500).json({ message: 'Could not fetch bookings' });
    res.json(results);
  });
});

// GET all bookings (admin only)
app.get('/api/bookings', verifyToken, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access only' });

  const sql = `
    SELECT b.*, u.name as member_name, c.name as class_name, c.schedule, t.name as trainer_name
    FROM bookings b
    JOIN users u ON b.user_id = u.id
    JOIN classes c ON b.class_id = c.id
    LEFT JOIN trainers t ON c.trainer_id = t.id
    ORDER BY b.booked_at DESC
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ message: 'Could not fetch bookings' });
    res.json(results);
  });
});

// BOOK a class
app.post('/api/bookings', verifyToken, (req, res) => {
  const { class_id } = req.body;
  if (!class_id) return res.status(400).json({ message: 'Class ID is required' });

  // Check if already booked
  db.query(
    'SELECT id FROM bookings WHERE user_id = ? AND class_id = ? AND status = "booked"',
    [req.user.id, class_id],
    (err, results) => {
      if (err) return res.status(500).json({ message: 'Server error' });
      if (results.length > 0) return res.status(400).json({ message: 'You already booked this class' });

      // Check class capacity
      db.query('SELECT capacity FROM classes WHERE id = ?', [class_id], (err, classResults) => {
        if (err || classResults.length === 0) return res.status(404).json({ message: 'Class not found' });

        db.query(
          'SELECT COUNT(*) as count FROM bookings WHERE class_id = ? AND status = "booked"',
          [class_id],
          (err, countResults) => {
            if (err) return res.status(500).json({ message: 'Server error' });

            const booked   = countResults[0].count;
            const capacity = classResults[0].capacity;

            if (booked >= capacity) return res.status(400).json({ message: 'Class is full!' });

            // Book the class
            db.query(
              'INSERT INTO bookings (user_id, class_id, status) VALUES (?, ?, "booked")',
              [req.user.id, class_id],
              (err, result) => {
                if (err) return res.status(500).json({ message: 'Could not book class' });
                res.status(201).json({ message: '✅ Class booked successfully!' });
              }
            );
          }
        );
      });
    }
  );
});

// CANCEL booking
app.put('/api/bookings/:id/cancel', verifyToken, (req, res) => {
  db.query(
    'UPDATE bookings SET status = "cancelled" WHERE id = ? AND user_id = ?',
    [req.params.id, req.user.id],
    (err, result) => {
      if (err) return res.status(500).json({ message: 'Could not cancel booking' });
      if (result.affectedRows === 0) return res.status(404).json({ message: 'Booking not found' });
      res.json({ message: '✅ Booking cancelled successfully!' });
    }
  );
});

// ══════════════════════════════════════════════════════════
// MEMBERS ROUTES (admin only)
// ══════════════════════════════════════════════════════════

// GET all members
app.get('/api/members', verifyToken, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access only' });

  db.query(
    'SELECT id, name, email, role, created_at FROM users WHERE role = "member"',
    (err, results) => {
      if (err) return res.status(500).json({ message: 'Could not fetch members' });
      res.json(results);
    }
  );
});

// ══════════════════════════════════════════════════════════
// STATS ROUTE (admin only)
// ══════════════════════════════════════════════════════════

app.get('/api/stats', verifyToken, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access only' });

  const run = (sql) => new Promise((resolve, reject) => {
    db.query(sql, (err, results) => err ? reject(err) : resolve(results[0].count));
  });

  Promise.all([
    run('SELECT COUNT(*) as count FROM users WHERE role = "member"'),
    run('SELECT COUNT(*) as count FROM classes'),
    run('SELECT COUNT(*) as count FROM trainers'),
    run('SELECT COUNT(*) as count FROM bookings WHERE DATE(booked_at) = CURDATE() AND status = "booked"'),
    run('SELECT COUNT(*) as count FROM bookings WHERE status = "booked"'),
  ]).then(([members, classes, trainers, todayBookings, totalBookings]) => {
    res.json({ members, classes, trainers, todayBookings, totalBookings });
  }).catch(() => res.status(500).json({ message: 'Could not load stats' }));
});

// ADMIN: Cancel any booking
app.put('/api/bookings/:id/cancel-admin', verifyToken, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access only' });

  db.query(
    'UPDATE bookings SET status = "cancelled" WHERE id = ?',
    [req.params.id],
    (err, result) => {
      if (err) return res.status(500).json({ message: 'Could not cancel booking' });
      if (result.affectedRows === 0) return res.status(404).json({ message: 'Booking not found' });
      res.json({ message: '✅ Booking cancelled!' });
    }
  );
});

// ── START SERVER ────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ FitBook server running on http://localhost:${PORT}`);
  console.log(`   Open: http://localhost:${PORT}`);
});