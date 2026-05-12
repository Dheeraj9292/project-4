import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import ViteExpress from "vite-express";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Example API route for backend processing if needed
  // Note: Gemini API will be called from the frontend as per instructions.
  app.post("/api/optimize-test", (req, res) => {
    // This could handle complex non-AI logic if needed
    res.json({ message: "Optimization endpoint ready" });
  });

  // vite-express handles the dev server and middleware automatically
  // No need for manual createViteServer call here

  ViteExpress.listen(app, PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
