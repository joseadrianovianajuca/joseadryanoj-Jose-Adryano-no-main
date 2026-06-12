import Database from "better-sqlite3";
import { SQLITE_PATH } from "../config/database";
import fs from "fs";
import path from "path";
import { Product } from "../../types";

const dbDir = path.dirname(SQLITE_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const sqliteDb = new Database(SQLITE_PATH, {
  verbose: undefined,
});

sqliteDb.pragma("journal_mode = WAL");
sqliteDb.pragma("foreign_keys = ON");
sqliteDb.pragma("synchronous = NORMAL");

export function closeSQLite(): void {
  sqliteDb.close();
}

export function getProductsFromSQLite(): Product[] {
  const stmt = sqliteDb.prepare("SELECT id, name, price, cost_price as cost, stock, category, barcode, image_url as imageUrl FROM products");
  return stmt.all() as Product[];
}

export function importProductsToSQLite(products: Array<{
  name: string;
  price: number;
  cost: number;
  stock: number;
  category: string;
  barcode: string;
  imageUrl?: string;
}>): { imported: number; skipped: number } {
  const insertStmt = sqliteDb.prepare(`
    INSERT OR IGNORE INTO products (name, price, cost_price, stock, category, barcode, image_url)
    VALUES (@name, @price, @cost, @stock, @category, @barcode, @imageUrl)
  `);

  let imported = 0;
  let skipped = 0;

  const insertMany = sqliteDb.transaction((products: typeof products) => {
    for (const p of products) {
      try {
        const result = insertStmt.run({
          name: p.name,
          price: p.price,
          cost: p.cost,
          stock: p.stock,
          category: p.category,
          barcode: p.barcode,
          imageUrl: p.imageUrl || null,
        });
        if (result.changes > 0) {
          imported++;
        } else {
          skipped++;
        }
      } catch (err) {
        skipped++;
      }
    }
  });

  insertMany(products);
  return { imported, skipped };
}
