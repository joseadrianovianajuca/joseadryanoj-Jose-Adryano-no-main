import { DB_TYPE, MYSQL_CONFIG, SQLITE_PATH } from "../config/database";
import { getMySQLPool, closeMySQLPool } from "./mysql";
import { sqliteDb, closeSQLite } from "./sqlite";

export type DbType = "mysql" | "sqlite";

export function getDbType(): DbType {
  if (DB_TYPE === "mysql") {
    return "mysql";
  }
  return "sqlite";
}

export async function getConnection() {
  const type = getDbType();
  if (type === "mysql") {
    const pool = await getMySQLPool();
    return { type: "mysql" as const, pool, connection: await pool.getConnection() };
  }
  return { type: "sqlite" as const, db: sqliteDb, connection: sqliteDb };
}

export async function closeAll(): Promise<void> {
  await closeMySQLPool();
  closeSQLite();
}

export function getConfig() {
  return {
    type: getDbType(),
    mysql: MYSQL_CONFIG,
    sqlite: SQLITE_PATH,
  };
}
