import { LogEvent } from "./parser.js";
import { Anomaly } from "./anomaly.js";
import { generateAiResponse, truncate } from "../utils/ai_model.js";

export async function generateStory(
  events: LogEvent[],
  anomalies: Anomaly[]
): Promise<string> {
  const prompt = `
You are Alethea, an incident forensics AI.

Given the following log events and detected anomalies, generate a clear and technical incident report.
but dont include points or numbered lists, just write in paragraphs and for timestamp write in simple format for user.

Events:
${truncate(events
  .map(
    e => `${e.timestamp ? e.timestamp.toISOString() : "N/A"} ${e.level} [${e.service}] ${e.message}`
  )
  .join("\n"))}

Anomalies:
${truncate(anomalies
  .map(a => `${a.type} @ ${a.timestamp ? a.timestamp.toISOString() : "N/A"} → ${a.message}`)
  .join("\n"), 4000)}

Explain:
1. What likely happened?
2. What triggered the failure?
3. What was the escalation chain?
4. What is the root cause?
5. How to fix or mitigate it?
`;
    const story = await generateAiResponse(prompt);
    return story;
}
