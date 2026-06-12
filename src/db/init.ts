import fs from "fs";
import path from "path";
import { readFileSync } from "fs";

import { DB_TYPE, MYSQL_CONFIG } from "../config/database";
import { getMySQLPool, closeMySQLPool } from "./mysql";
import { sqliteDb, closeSQLite } from "./sqlite";

export async function initializeDatabase(): Promise<void> {
  if (DB_TYPE === "mysql") {
    await initializeMySQL();
  } else {
    initializeSQLite();
  }
}

async function initializeMySQL(): Promise<void> {
  const pool = await getMySQLPool();
  try {
    const schemaPath = path.join(process.cwd(), "src", "db", "schema-mysql.sql");
    const schema = readFileSync(schemaPath, "utf-8");

    const statements = schema
      .split(";")
      .map(s => s.trim())
      .filter(s => s.length > 0);

    const conn = await pool.getConnection();
    try {
      await conn.query("CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci", [MYSQL_CONFIG.database]);
      await conn.query("USE ??", [MYSQL_CONFIG.database]);
      for (const stmt of statements) {
        await conn.query(stmt);
      }
    } finally {
      conn.release();
    }
  } finally {
    await closeMySQLPool();
  }
}

function initializeSQLite(): void {
  const schemaPath = path.join(process.cwd(), "src", "db", "schema-sqlite.sql");
  const schema = readFileSync(schemaPath, "utf-8");

  try {
    sqliteDb.exec(schema);
  } catch (error) {
    console.error("[DB] Error on SQLite initialization:", error);
    throw error;
  }
}

export async function closeDatabase(): Promise<void> {
  if (DB_TYPE === "mysql") {
    await closeMySQLPool();
  } else {
    closeSQLite();
  }
}
