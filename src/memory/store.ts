import { getMemoryCollection } from "../utils/mongodb.js";
import { getEmbedding } from "./embedder.js";
import { v4 as uuid } from "uuid";
import { generateSummary } from "../utils/summarize_text.js";

export async function storeMemory(
  type: string,
  text: string,
  // userId?: string,
  // projectId?: string,
  metadata = {}
): Promise<string> {
  const summary = await generateSummary(text);
  const embedding = await getEmbedding(summary);

  const memory = await getMemoryCollection();
  await memory.insertOne({
    _id: uuid(),
    type: type,
    text,
    // userId: userId ?? null,
    // projectId: projectId ?? null,
    summary,
    embedding,
    metadata,
    createdAt: new Date(),
  });

  return "Memory stored successfully";
}

export const storeLog = (log: any, meta = {}) => storeMemory("log", log, meta);
export const storePR = (diff: any, meta = {}) => storeMemory("pr", diff, meta);
export const storeIncident = (story: any, meta = {}) =>
  storeMemory("incident", story, meta);
