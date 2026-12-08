import crypto from "node:crypto";
import express from "express";
import { chatWithAlethea } from "../chatbot/handler.js";
import { cacheGet, cacheSet } from "../utils/redis.js";
import { requireUser } from "../utils/middlewares.js";

const MAX_QUESTION_LENGTH = 4000;

const router = express.Router();

router.post("/", requireUser, async (req, res) => {
  const { question } = req.body ?? {};

  if (!question || typeof question !== "string") {
    return res.status(400).json({ error: "question is required" });
  }
  if (question.length > MAX_QUESTION_LENGTH) {
    return res.status(413).json({ error: "question is too long" });
  }

  const cacheKey = `chat:${crypto.createHash("sha256").update(question.trim().toLowerCase()).digest("hex")}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return res.json(cached);

  const result = await chatWithAlethea(question);
  await cacheSet(cacheKey, result, 3600);
  res.json(result);
});

export default router;
