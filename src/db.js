import Database from 'better-sqlite3';
import fs from 'fs';

const db = new Database('data.sqlite');
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  identifier TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  avatar_url TEXT,
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
`);

export default db;

export const userByIdentifier = db.prepare(`SELECT * FROM users WHERE identifier = ?`);
export const userById = db.prepare(`SELECT * FROM users WHERE id = ?`);
export const insertUser = db.prepare(`
  INSERT INTO users (identifier, password_hash, avatar_url, token_version, created_at)
  VALUES (@identifier, @password_hash, NULL, 0, @created_at)
`);
export const updateAvatar = db.prepare(`UPDATE users SET avatar_url = ? WHERE id = ?`);
export const bumpTokenVersion = db.prepare(`UPDATE users SET token_version = token_version + 1 WHERE id = ?`);
export const deleteUserStmt = db.prepare(`DELETE FROM users WHERE id = ?`);

export function safeUnlink(path) {
  try { if (path && fs.existsSync(path)) fs.unlinkSync(path); } catch {}
}
