import mysql from "mysql2/promise";
import { MYSQL_CONFIG } from "../config/database";

let pool: mysql.Pool | null = null;

export async function getMySQLPool(): Promise<mysql.Pool> {
  if (!pool) {
    pool = mysql.createPool({
      ...MYSQL_CONFIG,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });
  }
  return pool;
}

export async function closeMySQLPool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export async function importProductsToMySQL(products: Array<{
  name: string;
  price: number;
  cost: number;
  stock: number;
  category: string;
  barcode: string;
  imageUrl?: string;
}>): Promise<{ imported: number; skipped: number }> {
  const dbPool = await getMySQLPool();
  let imported = 0;
  let skipped = 0;

  const conn = await dbPool.getConnection();
  try {
    await conn.query("USE ??", [MYSQL_CONFIG.database]);

    for (const product of products) {
      try {
        const [result] = await conn.query(
          "INSERT INTO products (name, price, cost_price, stock, category, barcode, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)",
          [
            product.name,
            product.price,
            product.cost,
            product.stock,
            product.category,
            product.barcode,
            product.imageUrl || null,
          ]
        );
        imported++;
      } catch (err: any) {
        if (err.code === "ER_DUP_ENTRY") {
          skipped++;
        } else {
          console.error("[MySQL Import] Error:", err.message);
          skipped++;
        }
      }
    }

    return { imported, skipped };
  } finally {
    conn.release();
  }
}
