const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const primaryDbPath = path.join(__dirname, '..', 'data', 'app.db');
const historyDbPath = path.join(__dirname, '..', 'data', 'history.db');

const primaryDb = new sqlite3.Database(primaryDbPath);
const historyDb = new sqlite3.Database(historyDbPath);

function initializeDatabases() {
  primaryDb.serialize(() => {
    primaryDb.run(
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('admin', 'player')),
        created_at TEXT NOT NULL
      )`
    );

    primaryDb.run(
      `CREATE TABLE IF NOT EXISTS entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project TEXT NOT NULL,
        creator TEXT NOT NULL,
        family TEXT NOT NULL,
        conlang_name TEXT NOT NULL,
        script_sample TEXT NOT NULL,
        romanization TEXT NOT NULL,
        ipa TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`
    );
  });

  historyDb.serialize(() => {
    historyDb.run(
      `CREATE TABLE IF NOT EXISTS daily_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entry_id INTEGER NOT NULL,
        play_date TEXT UNIQUE NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY(entry_id) REFERENCES entries(id)
      )`
    );
  });
}

module.exports = {
  primaryDb,
  historyDb,
  initializeDatabases,
};
