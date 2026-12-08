import { generateAiResponse } from "../utils/ai_model.js";
import { buildRAGPrompt } from "./prompt.js";

export async function generateRAGAnswer(question: string, context: any[]) {
  const prompt = buildRAGPrompt(question, context);

  const response: any = await generateAiResponse(prompt);
  return response;
}
