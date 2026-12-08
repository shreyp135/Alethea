import { getMemoryCollection } from "../utils/mongodb.js";
import { getEmbedding } from "./embedder.js";

export async function findSimilar(text: string, limit = 5): Promise<any[]> {
  const embedding = await getEmbedding(text);

  const memory = await getMemoryCollection();
  const response = memory.aggregate([
    {
      $vectorSearch: {
        index: "default",
        path: "embedding",
        queryVector: embedding,
        numCandidates: 50,
        limit,
      },
    },
  ]);

  return response.toArray();
}
