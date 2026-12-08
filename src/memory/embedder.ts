import { generateAiResponse } from "../utils/ai_model.js";

export async function getEmbedding(text: string): Promise<number[]> {
  const prompt = `
You are an embedding generator.
Convert the text below into exactly 32 floating point numbers between -1 and 1.
Output ONLY a JSON array of 32 numbers. No explanation.

Text:
${text}
`;
  const response: any = await generateAiResponse(prompt);
  const raw = response;

  try {
    const vector = JSON.parse(raw);
    if (Array.isArray(vector) && vector.length === 32) {
      return vector;
    }
  } catch (err) {
    console.error("Error parsing embedding response:", err);
  }

  // generate random vector fallback
  console.warn("Using fallback random vector for embedding.");
  return Array.from({ length: 32 }, () => Math.random() * 2 - 1);
}
