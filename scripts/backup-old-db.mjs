import mysql from "mysql2/promise";
import fs from "fs";
import path from "path";

const OLD_DB = "meuprimeiroprojetozetavercelapp";
const CONFIG = {
  host: "127.0.0.1",
  port: 1010,
  user: "root",
  password: "502320",
};

const OUTPUT_DIR = "C:/Users/FERRAGISTA JUCA/Desktop";

async function backup() {
  const pool = mysql.createPool({ ...CONFIG, multipleStatements: true });

  try {
    const tables = ["users", "customers", "products", "sales", "expenses", "suppliers", "purchase_orders", "notifications"];

    for (const table of tables) {
      try {
        const [rows] = await pool.query(`SELECT * FROM \`${OLD_DB}\`.\`${table}\``);
        
        if (rows.length > 0) {
          const header = Object.keys(rows[0]).join(",");
          const csv = [
            header,
            ...rows.map(row => Object.values(row).map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
          ].join("\n");
          
          fs.writeFileSync(path.join(OUTPUT_DIR, `${table}.csv`), csv);
          console.log(`[Backup] Exportado: ${table}.csv (${rows.length} registros)`);
        } else {
          console.log(`[Backup] Tabela vazia: ${table}`);
        }
      } catch (err) {
        console.log(`[Erro] ${table}:`, err.message);
      }
    }

    console.log("\n[Backup] CSVs criados na área de trabalho!");
    await pool.end();
  } catch (err) {
    console.error("[Erro]", err);
    await pool.end();
  }
}

backup();