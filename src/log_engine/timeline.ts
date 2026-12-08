import { LogEvent } from "./parser.js";
import { Anomaly } from "./anomaly.js";

export type TimelineEntry = LogEvent | Anomaly;

export function buildTimeline(
  events: LogEvent[],
  anomalies: Anomaly[]
): TimelineEntry[] {
  return [...events, ...anomalies].sort(
    (a, b) =>
      (a.timestamp?.getTime() ?? 0) - (b.timestamp?.getTime() ?? 0)
  );
}
