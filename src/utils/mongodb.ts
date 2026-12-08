import { MongoClient, type Collection, type Db } from "mongodb";
import { attachDatabasePool } from "@vercel/functions";

let dbPromise: Promise<Db> | undefined;
let client: MongoClient | undefined;

// Connects on first use and reuses the connection while the function instance is alive.
export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const url = process.env.MONGO_URL || process.env.MONGO_URI;
      if (!url) throw new Error("MONGO_URL is not set");
      client = new MongoClient(url, { maxIdleTimeMS: 5000, serverSelectionTimeoutMS: 10000 });
      attachDatabasePool(client);
      await client.connect();
      console.log("Connected to MongoDB");
      return client.db("Alethea");
    })().catch((error) => {
      dbPromise = undefined; // retry on the next request
      throw error;
    });
  }
  return dbPromise;
}

// Collections use string (uuid) ids.
export type Doc = { _id: string; [key: string]: any };

export async function getMemoryCollection(): Promise<Collection<Doc>> {
  return (await getDb()).collection<Doc>("memory");
}

export async function closeMongo() {
  await client?.close();
  client = undefined;
  dbPromise = undefined;
}
