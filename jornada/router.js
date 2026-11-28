// Upa Grana — guarda o progresso do jogo no servidor para sincronizar celular e computador.
// Sem DATA_DIR o arquivo fica em ./dados (some a cada deploy na Railway; o app também guarda no navegador).
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATA_DIR = process.env.DATA_DIR || fileURLToPath(new URL("../dados", import.meta.url));
const ARQUIVO = path.join(DATA_DIR, "upa-grana.json");

export function validarEstado(e) {
  if (!e || typeof e !== "object" || Array.isArray(e)) return "estado inválido";
  if (!e.perfil || typeof e.perfil !== "object") return "perfil ausente";
  if (!Array.isArray(e.movs) || !Array.isArray(e.time)) return "movs/time ausentes";
  if (e.movs.length > 50000) return "histórico grande demais";
  for (const m of e.movs) {
    if (!m || typeof m.valor !== "number" || !Number.isFinite(m.valor)) return "movimento com valor inválido";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(m.data))) return "movimento com data inválida";
    if (!["aporte", "resgate", "rendimento", "ajuste"].includes(m.tipo)) return "tipo de movimento inválido";
  }
  return null;
}

export function criarRouterJornada({ arquivo = ARQUIVO, senha = process.env.JORNADA_SENHA } = {}) {
  const router = express.Router();

  router.use((req, res, next) => {
    if (senha && req.get("x-jornada-senha") !== senha) return res.status(401).json({ erro: "senha" });
    next();
  });

  router.get("/estado", async (req, res) => {
    try {
      const txt = await fs.readFile(arquivo, "utf8");
      res.json({ estado: JSON.parse(txt), persistente: Boolean(process.env.DATA_DIR) });
    } catch (err) {
      if (err.code === "ENOENT") return res.json({ estado: null, persistente: Boolean(process.env.DATA_DIR) });
      console.error("upa-grana leitura:", err);
      res.status(500).json({ erro: "falha ao ler" });
    }
  });

  router.put("/estado", async (req, res) => {
    const estado = req.body?.estado;
    const erro = validarEstado(estado);
    if (erro) return res.status(400).json({ erro });
    try {
      await fs.mkdir(path.dirname(arquivo), { recursive: true });
      const tmp = arquivo + ".tmp";
      await fs.writeFile(tmp, JSON.stringify(estado));
      await fs.rename(tmp, arquivo);
      res.json({ ok: true, atualizadoEm: estado.atualizadoEm });
    } catch (err) {
      console.error("upa-grana escrita:", err);
      res.status(500).json({ erro: "falha ao salvar" });
    }
  });

  return router;
}
