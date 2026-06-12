const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

function initSQLite() {
  const schemaPath = path.join(process.cwd(), "src", "db", "schema-sqlite.sql");
  const schema = fs.readFileSync(schemaPath, "utf-8");

  const dbPath = path.join(process.cwd(), "data", "ferragista_juca.db");
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("synchronous = NORMAL");

  try {
    db.exec(schema);
    console.log("[SQLite] Banco inicializado em:", dbPath);
  } catch (err) {
    console.error("[SQLite] Erro:", err);
    process.exitCode = 1;
  } finally {
    db.close();
  }
}

initSQLite();
