import mysql from "mysql2/promise";
import fs from "fs";

const OLD_DB = "meuprimeiroprojetozetavercelapp";
const NEW_DB = "ferragistajuca_db";
const CONFIG = {
  host: "127.0.0.1",
  port: 1010,
  user: "root",
  password: "502320",
};

async function migrate() {
  const pool = mysql.createPool({ ...CONFIG, connectionLimit: 10 });

  try {
    const [oldTables] = await pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = ?",
      [OLD_DB]
    );

    if (oldTables.length === 0) {
      console.log("[Migra] Banco antigo não tem tabelas. Migrando schema vazio.");
      await runSchema(pool);
      return;
    }

    console.log("[Migra] Encontradas", oldTables.length, "tabelas no banco antigo");

    await pool.query(`CREATE DATABASE IF NOT EXISTS \`${NEW_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    
    const tables = ["users", "customers", "products", "sales", "expenses", "suppliers", "purchase_orders", "notifications"];

    for (const table of tables) {
      try {
        await pool.query(`CREATE TABLE IF NOT EXISTS \`${NEW_DB}\`.\`${table}\` SELECT * FROM \`${OLD_DB}\`.\`${table}\``);
        console.log("[Migra] Migrado:", table);
      } catch (err) {
        console.log("[Migra] Erro em", table, err.message);
      }
    }

    console.log("[Migra] Concluído!");
  } finally {
    await pool.end();
  }
}

async function runSchema(pool) {
  await pool.query(`CREATE DATABASE IF NOT EXISTS \`${NEW_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  const schema = fs.readFileSync(process.cwd() + "/src/db/schema-mysql.sql", "utf-8");
  const stmts = schema.split(";").filter(s => s.trim());
  for (const stmt of stmts) {
    try {
      await pool.query(stmt);
    } catch (err) {
      console.log("[Schema] Erro:", err.message);
    }
  }
}

migrate().catch(console.error);