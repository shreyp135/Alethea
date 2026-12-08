import jwt from "jsonwebtoken";

const JWT_EXPIRES_IN = "365d"; // 1 year

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value) throw new Error("JWT_SECRET is not set");
  return value;
}

export function signAccessToken(payload: object) {
  return jwt.sign(payload, secret(), { expiresIn: JWT_EXPIRES_IN });
}

// Accepts a bare token or "Bearer <token>". Returns null if it is invalid or expired.
export function getUserIdFromToken(header: string): string | null {
  const token = header.replace(/^Bearer\s+/i, "");
  try {
    const payload = jwt.verify(token, secret());
    return typeof payload === "object" && payload.sub ? String(payload.sub) : null;
  } catch {
    return null;
  }
}
