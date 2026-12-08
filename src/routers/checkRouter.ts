import express from "express";
import { pingRedis } from "../utils/redis.js";

const router = express.Router();

router.get("/", (_, res) => {
  res.json({ status: "ok", timestamp: Date.now() });
});

router.get("/redis", async (_, res) => {
  try {
    await pingRedis();
    res.send("OK");
  } catch {
    res.status(500).json({ status: "error" });
  }
});

export default router;
