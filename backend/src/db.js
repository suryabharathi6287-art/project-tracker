// Database setup: creates the SQLite file and tables if they don't exist.
// Uses Node's built-in SQLite module (node:sqlite), so no native packages need to be installed.
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

function createDb(file) {
  const dbFile = file || process.env.DB_FILE || path.join(__dirname, '..', 'data.sqlite');
  const db = new DatabaseSync(dbFile);
  db.exec('PRAGMA foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS developers (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL UNIQUE,
      email      TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      title        TEXT NOT NULL,
      description  TEXT NOT NULL DEFAULT '',
      project_id   INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      developer_id INTEGER REFERENCES developers(id) ON DELETE RESTRICT,
      status       TEXT NOT NULL CHECK (status IN ('Pending','In Progress','Completed')),
      priority     TEXT NOT NULL CHECK (priority IN ('Low','Medium','High')),
      due_date     TEXT NOT NULL,
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  return db;
}

// True when an error was caused by a UNIQUE constraint (e.g. duplicate project name)
const isUniqueError = (err) => /UNIQUE constraint failed/.test(err.message);

module.exports = { createDb, isUniqueError };
