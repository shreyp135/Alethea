import { createClient } from "redis";

// Redis is only a cache: if it is missing or down, requests still work, just uncached.
function buildClient() {
  const client = createClient({
    username: "default",
    password: process.env.REDIS_PASSWORD,
    disableOfflineQueue: true,
    socket: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT ? parseInt(process.env.REDIS_PORT) : 15455,
      connectTimeout: 2000,
      reconnectStrategy: (retries) => (retries >= 2 ? new Error("Redis unavailable") : 200),
    },
  });
  client.on("error", (err) => console.log("Redis Client Error", err.message));
  return client;
}

let client: ReturnType<typeof buildClient> | undefined;
let connecting: Promise<unknown> | undefined;

async function getRedis() {
  if (!process.env.REDIS_HOST) return null;
  client ??= buildClient();
  if (!client.isReady) {
    connecting ??= (client.isOpen ? Promise.resolve() : client.connect()).finally(() => {
      connecting = undefined;
    });
    await connecting;
  }
  return client.isReady ? client : null;
}

export async function cacheGet<T = any>(key: string): Promise<T | null> {
  try {
    const value = await (await getRedis())?.get(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number) {
  try {
    await (await getRedis())?.set(key, JSON.stringify(value), { EX: ttlSeconds });
  } catch {
    // cache write failures are ignored
  }
}

export async function cacheDelete(key: string) {
  try {
    await (await getRedis())?.del(key);
  } catch {
    // ignored
  }
}

export async function pingRedis() {
  const redis = await getRedis();
  if (!redis) throw new Error("Redis unavailable");
  await redis.ping();
}

export async function closeRedis() {
  if (client?.isOpen) await client.quit();
  client = undefined;
}
