import "dotenv/config";
import fs from "fs";
import { parseLogFiles } from "../src/log_engine/parser.js";
import { detectAnomalies } from "../src/log_engine/anomaly.js";
import { buildTimeline } from "../src/log_engine/timeline.js";
import { generateStory } from "../src/log_engine/storyteller.js";

async function runDemo() {
  const raw = fs.readFileSync(new URL("../docs/example_logs/sample1.log", import.meta.url), "utf-8");

  const events = parseLogFiles(raw);
  const anomalies = detectAnomalies(events);
  const timeline = buildTimeline(events, anomalies);

  console.log("\n==== Parsed Events ====");
  console.log(events);

  console.log("\n==== Detected Anomalies ====");
  console.log(anomalies);

  console.log("\n==== Timeline ===="); 
  console.log(timeline);

  console.log("\n==== Generating Story ====\n");
  const story = await generateStory(events, anomalies);

  console.log(story);
}

runDemo();
