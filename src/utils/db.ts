import { get, set } from "idb-keyval";
import { Product } from "../types";

export const getProductsDb = async (): Promise<Product[]> => {
  try {
    const ls = localStorage.getItem("db_products");
    if (ls) {
      const parsed = JSON.parse(ls);
      await set("db_products_idb", parsed);
      localStorage.removeItem("db_products");
      return parsed;
    }
  } catch (err) {
    console.error("Migration error", err);
  }

  const data = await get("db_products_idb");
  return data || [];
};

export const saveProductsDb = async (products: Product[]): Promise<void> => {
  await set("db_products_idb", products);
};
