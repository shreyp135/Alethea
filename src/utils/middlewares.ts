import { timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { getUserIdFromToken } from "../auth/jwt.js";

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Requires a signed-in user; sets req.userId.
export function requireUser(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: "Missing token" });
  const userId = getUserIdFromToken(auth);
  if (!userId) return res.status(401).json({ error: "Invalid token" });
  req.userId = userId;
  next();
}

// Guards routes that expose data across all users. Closed unless ADMIN_API_KEY is set.
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const expected = Buffer.from(process.env.ADMIN_API_KEY ?? "");
  const given = Buffer.from(req.get("x-admin-key") ?? "");
  if (!expected.length || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  next();
}
