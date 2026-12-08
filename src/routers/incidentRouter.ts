import express from "express";
import { getMemoryCollection } from "../utils/mongodb.js";
import { requireAdmin } from "../utils/middlewares.js";

const router = express.Router();

router.get("/", requireAdmin, async (_req, res) => {
  const memory = await getMemoryCollection();
  res.json(await memory.find({ type: "incident" }).sort({ createdAt: -1 }).limit(200).toArray());
});

export default router;
