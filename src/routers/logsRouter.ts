import crypto from "node:crypto";
import express from "express";
import { parseLogFiles } from "../log_engine/parser.js";
import { detectAnomalies } from "../log_engine/anomaly.js";
import { generateStory } from "../log_engine/storyteller.js";
import { getMemoryCollection } from "../utils/mongodb.js";
import { cacheGet, cacheSet } from "../utils/redis.js";
import { requireAdmin, requireUser } from "../utils/middlewares.js";

const router = express.Router();

router.post("/ingest", requireUser, async (req, res) => {
  const { logs } = req.body ?? {};
  if (!logs || typeof logs !== "string") {
    return res.status(400).json({ error: "logs is required" });
  }

  const cacheKey = `logs:${crypto.createHash("sha256").update(logs).digest("hex")}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return res.json(cached);

  const events = parseLogFiles(logs);
  const anomalies = detectAnomalies(events);
  const story = await generateStory(events, anomalies);

  const response = { events, anomalies, story };
  await cacheSet(cacheKey, response, 600);
  res.json(response);
});

router.get("/", requireAdmin, async (_req, res) => {
  const memory = await getMemoryCollection();
  res.json(await memory.find({ type: "log" }).sort({ createdAt: -1 }).limit(200).toArray());
});

export default router;
