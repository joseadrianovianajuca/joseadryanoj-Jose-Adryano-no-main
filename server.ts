import express from "express";
import path from "path";
import "dotenv/config";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { initializeDatabase } from "./src/db/init";
import { importProductsToSQLite } from "./src/db/sqlite";
import { importProductsToMySQL } from "./src/db/mysql";

const OLLAMA_API_URL = process.env.OLLAMA_API_URL || "http://127.0.0.1:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "gemma2:2b";

async function callOllama(prompt: string): Promise<string> {
  const response = await fetch(`${OLLAMA_API_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages: [{ role: "user", content: prompt }],
      stream: false,
    }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`[Ollama] ${response.status}: ${text}`);
  }
  const data = await response.json();
  return data.message?.content || "";
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;
  const NODE_ENV = process.env.NODE_ENV || "development";
  const dbType = process.env.DB_TYPE || "sqlite";

  app.use(express.json({ limit: "50mb" }));

  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err) {
      console.error("Express Middleware Error:", err);
      res.status(err.status || 500).json({ error: err.message || "Server Error" });
      return;
    }
    next();
  });

  try {
    await initializeDatabase();
    console.log(`[DB] ${dbType === "mysql" ? "MySQL" : "SQLite"} conectado com sucesso`);
  } catch (error) {
    console.error("[DB] Falha na conexão banco de dados:", error);
    process.exit(1);
  }

  // Import products endpoint - supports CSV, Excel, XML
  app.post("/api/products/import", async (req, res) => {
    try {
      const products = req.body.products;
      if (!Array.isArray(products)) {
        return res.status(400).json({ error: "products array required" });
      }

      let result;
      if (dbType === "mysql") {
        result = await importProductsToMySQL(products);
      } else {
        result = importProductsToSQLite(products);
      }

      res.json({ success: true, imported: result.imported, skipped: result.skipped });
    } catch (error: any) {
      console.error("[API Import] Error:", error);
      res.status(500).json({ error: error.message || "Failed to import products" });
    }
  });

  // Gemini via API Key
  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (geminiApiKey) {
    const ai = new GoogleGenAI({ apiKey: geminiApiKey });
    const FETCH_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS || 90000);

    const fetchWithTimeout = async (body: any, signal: AbortSignal, attempt = 1): Promise<any> => {
      try {
        const timeoutMs = FETCH_TIMEOUT_MS + (attempt - 1) * 30000;
        const timer = setTimeout(() => signal.abort(), timeoutMs);
        try {
          return await ai.models.generateContent(body, { timeout: timeoutMs });
        } finally {
          clearTimeout(timer);
        }
      } catch (err: any) {
        const retriable = err?.status === 'UNAVAILABLE' || err?.status === 503 || err?.status === 504 || err?.message?.includes('timeout');
        if (retriable && attempt < 3) {
          const delay = 1500 * attempt;
          await new Promise(r => setTimeout(r, delay));
          return fetchWithTimeout(body, signal, attempt + 1);
        }
        throw err;
      }
    };

    app.post("/api/gemini/generateContent", async (req, res) => {
      try {
        const controller = new AbortController();
        const data = await fetchWithTimeout(req.body, controller.signal);
        res.json({ text: data.text });
      } catch (error: any) {
        console.error("[Gemini API] Falha, tentando Ollama...");
        try {
          const prompt = req.body?.contents?.[0]?.parts?.[0]?.text || "";
          const ollamaResponse = await callOllama(prompt);
          res.json({ text: ollamaResponse });
        } catch (ollamaError: any) {
          res.status(503).json({ error: "IA indisponível: " + (ollamaError.message || "Ollama offline") });
        }
      }
    });
  } else {
    console.warn("[Warning] GEMINI_API_KEY ausente. Usando Ollama local (", OLLAMA_MODEL, ")");

    app.post("/api/gemini/generateContent", async (req, res) => {
      try {
        const prompt = req.body?.contents?.[0]?.parts?.[0]?.text || "";
        const ollamaResponse = await callOllama(prompt);
        res.json({ text: ollamaResponse });
      } catch (error: any) {
        res.status(503).json({ error: "Ollama offline: " + (error.message || "verifique se o Ollama está rodando") });
      }
    });
  }

  // Catch all unhandled API routes before SPA fallback
  app.use("/api", (req, res) => {
    if (!res.headersSent) {
      res.status(404).json({ error: "API Route not found" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.use((req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
