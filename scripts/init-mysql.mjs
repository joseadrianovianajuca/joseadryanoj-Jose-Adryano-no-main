import mysql from "mysql2/promise";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const HOST = "127.0.0.1";
const PORT = 1010;
const USER = "root";
const PASSWORD = "502320";
const DATABASE = "ferragistajuca_db";

async function main() {
  const pool = mysql.createPool({
    host: HOST,
    port: PORT,
    user: USER,
    password: PASSWORD,
    database: DATABASE,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });

  try {
    const conn = await pool.getConnection();
    try {
      await conn.query(
        "CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
        [DATABASE]
      );
      await conn.query("USE ??", [DATABASE]);

      const schemaPath = path.join(__dirname, "..", "src", "db", "schema-mysql.sql");
      const schema = fs.readFileSync(schemaPath, "utf-8");
      const statements = schema
        .split(";")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      for (const stmt of statements) {
        await conn.query(stmt);
      }
      console.log("[MySQL] Banco '" + DATABASE + "' migrado com sucesso.");
      console.log("[MySQL] Tabelas: products, sales, sale_items, expenses, clients, settings");
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error("[MySQL] Falha:", err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
