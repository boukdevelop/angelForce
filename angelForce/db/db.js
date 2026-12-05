/* =====================================================================
 * db/db.js - Ouverture de la base SQLite
 * Labo de formation securite : donnees 100% fictives.
 * ===================================================================== */

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'portal.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

// Auto-seed : si la table users n'existe pas, on cree le schema et les donnees fictives.
const seeded = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'")
  .get();

if (!seeded) {
  require('./seed')(db);
}

module.exports = { db, DB_PATH };

