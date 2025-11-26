require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { primaryDb, historyDb, initializeDatabases } = require('./db');
const {
  hashPassword,
  verifyPassword,
  createToken,
  authMiddleware,
  signupValidators,
  loginValidators,
  handleValidationErrors,
} = require('./auth');

const JWT_SECRET = process.env.JWT_SECRET || 'development-secret';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'changemeadmin';

initializeDatabases();

const app = express();
app.use(cors());
app.use(helmet());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static('public'));

function seedAdmin() {
  primaryDb.get('SELECT * FROM users WHERE username = ?', [ADMIN_USERNAME], (err, row) => {
    if (err) {
      console.error('Failed to query admin user', err);
      return;
    }
    if (!row) {
      const hashed = hashPassword(ADMIN_PASSWORD);
      primaryDb.run(
        'INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, ?, ?)',
        [ADMIN_USERNAME, hashed, 'admin', new Date().toISOString()],
        (insertErr) => {
          if (insertErr) {
            console.error('Failed to seed admin user', insertErr);
          } else {
            console.log('Admin user created.');
          }
        }
      );
    }
  });
}

function seedDemoEntries() {
  primaryDb.get('SELECT COUNT(*) as count FROM entries', (err, row) => {
    if (err) return;
    if (row.count === 0) {
      const demoEntries = [
        {
          project: 'Toki Pona Community',
          creator: 'Sonja Lang',
          family: 'Isolate',
          conlang_name: 'Toki Pona',
          script_sample: '𐑑𐑪𐑒𐑰 𐑐𐑩𐑯𐑩',
          romanization: 'toki pona',
          ipa: 'ˈtoki ˈpona',
        },
        {
          project: 'Avatar',
          creator: 'Paul Frommer',
          family: 'Constructed',
          conlang_name: 'Naʼvi',
          script_sample: 'Naʼvi',
          romanization: 'Naʼvi',
          ipa: 'ˈnaʔvi',
        },
      ];
      const stmt = primaryDb.prepare(
        'INSERT INTO entries (project, creator, family, conlang_name, script_sample, romanization, ipa, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      );
      demoEntries.forEach((entry) =>
        stmt.run(
          entry.project,
          entry.creator,
          entry.family,
          entry.conlang_name,
          entry.script_sample,
          entry.romanization,
          entry.ipa,
          new Date().toISOString()
        )
      );
      stmt.finalize();
    }
  });
}

seedAdmin();
seedDemoEntries();

function pickDailyEntry(cb) {
  const today = new Date().toISOString().split('T')[0];
  historyDb.get('SELECT entry_id FROM daily_history WHERE play_date = ?', [today], (err, row) => {
    if (err) return cb(err);
    if (row) {
      primaryDb.get('SELECT * FROM entries WHERE id = ?', [row.entry_id], cb);
    } else {
      primaryDb.all('SELECT id FROM entries', (listErr, rows) => {
        if (listErr) return cb(listErr);
        const ids = rows.map((r) => r.id);
        const randomId = ids[Math.floor(Math.random() * ids.length)];
        primaryDb.get('SELECT * FROM entries WHERE id = ?', [randomId], (pickErr, entry) => {
          if (pickErr) return cb(pickErr);
          historyDb.run(
            'INSERT OR IGNORE INTO daily_history (entry_id, play_date, created_at) VALUES (?, ?, ?)',
            [entry.id, today, new Date().toISOString()]
          );
          cb(null, entry);
        });
      });
    }
  });
}

app.get('/api/daily', (req, res) => {
  pickDailyEntry((err, entry) => {
    if (err || !entry) return res.status(500).json({ error: 'Failed to load daily entry' });
    res.json({
      script_sample: entry.script_sample,
      romanization: entry.romanization,
      ipa: entry.ipa,
    });
  });
});

app.post('/api/auth/signup', signupValidators, (req, res) => {
  if (handleValidationErrors(req, res)) return;
  const { username, password } = req.body;
  primaryDb.get('SELECT id FROM users WHERE username = ?', [username], (err, row) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (row) return res.status(409).json({ error: 'Username already in use' });

    const hashed = hashPassword(password);
    primaryDb.run(
      'INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, ?, ?)',
      [username, hashed, 'player', new Date().toISOString()],
      function (insertErr) {
        if (insertErr) return res.status(500).json({ error: 'Failed to create user' });
        const token = createToken({ id: this.lastID, username, role: 'player' }, JWT_SECRET);
        return res.status(201).json({ token, username, role: 'player' });
      }
    );
  });
});

app.post('/api/auth/login', loginValidators, (req, res) => {
  if (handleValidationErrors(req, res)) return;
  const { username, password } = req.body;
  primaryDb.get('SELECT * FROM users WHERE username = ?', [username], (err, row) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!row || !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    const token = createToken({ id: row.id, username: row.username, role: row.role }, JWT_SECRET);
    return res.json({ token, username: row.username, role: row.role });
  });
});

app.post('/api/guess', authMiddleware(JWT_SECRET), (req, res) => {
  const { project, creator, family, conlang } = req.body;
  if ([project, creator, family, conlang].some((field) => typeof field !== 'string' || !field.trim())) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  pickDailyEntry((err, entry) => {
    if (err || !entry) return res.status(500).json({ error: 'Failed to evaluate guess' });
    const normalize = (value) => value.trim().toLowerCase();
    const result = {
      project: normalize(project) === normalize(entry.project),
      creator: normalize(creator) === normalize(entry.creator),
      family: normalize(family) === normalize(entry.family),
      conlang: normalize(conlang) === normalize(entry.conlang_name),
    };
    res.json(result);
  });
});

app.post('/api/admin/entries', authMiddleware(JWT_SECRET, ['admin']), (req, res) => {
  const { project, creator, family, conlang_name, script_sample, romanization, ipa } = req.body;
  const fields = { project, creator, family, conlang_name, script_sample, romanization, ipa };
  const missing = Object.entries(fields).filter(([, value]) => typeof value !== 'string' || !value.trim());
  if (missing.length) {
    return res.status(400).json({ error: `Missing fields: ${missing.map(([key]) => key).join(', ')}` });
  }

  primaryDb.run(
    'INSERT INTO entries (project, creator, family, conlang_name, script_sample, romanization, ipa, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [project.trim(), creator.trim(), family.trim(), conlang_name.trim(), script_sample.trim(), romanization.trim(), ipa.trim(), new Date().toISOString()],
    function (err) {
      if (err) return res.status(500).json({ error: 'Failed to save entry' });
      res.status(201).json({ id: this.lastID });
    }
  );
});

app.get('/api/admin/entries', authMiddleware(JWT_SECRET, ['admin']), (req, res) => {
  primaryDb.all('SELECT * FROM entries ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch entries' });
    res.json(rows);
  });
});

app.get('/api/history', authMiddleware(JWT_SECRET, ['admin']), (req, res) => {
  historyDb.all('SELECT * FROM daily_history ORDER BY play_date DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch history' });
    res.json(rows);
  });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

module.exports = app;
