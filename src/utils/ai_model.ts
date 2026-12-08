import { OpenAI } from "openai";

const DEFAULT_MODEL = "openai/gpt-oss-120b";

// Rough cap on user-supplied text per prompt, to stay within model and rate limits.
export const MAX_PROMPT_INPUT_CHARS = 16_000;

export function truncate(text: string, max = MAX_PROMPT_INPUT_CHARS) {
  return text.length > max ? `${text.slice(0, max)}\n...[truncated]` : text;
}

let groq: OpenAI | undefined;

export async function generateAiResponse(prompt: string): Promise<string> {
  groq ??= new OpenAI({
    baseURL: "https://api.groq.com/openai/v1",
    apiKey: process.env.GROQ_API_KEY,
  });

  const response = await groq.chat.completions.create({
    model: process.env.GROQ_MODEL || DEFAULT_MODEL,
    messages: [{ role: "user", content: prompt }],
  });

  return response.choices[0]?.message?.content ?? "";
}
