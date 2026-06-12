export const DB_TYPE = (process.env.DB_TYPE || "sqlite") as "mysql" | "sqlite";

export const MYSQL_CONFIG = {
  host: process.env.MYSQL_HOST || "localhost",
  port: parseInt(process.env.MYSQL_PORT || "3306", 10),
  user: process.env.MYSQL_USER || "root",
  password: process.env.MYSQL_PASSWORD || "",
  database: process.env.MYSQL_DATABASE || "ferragista_juca",
};

export const SQLITE_PATH = process.env.SQLITE_PATH || "./data/ferragista_juca.db";
