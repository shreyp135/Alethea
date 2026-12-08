// Offline tests: no database, Redis or AI calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { parseLogFiles } from "../src/log_engine/parser.js";
import { detectAnomalies } from "../src/log_engine/anomaly.js";
import { isValidSignature, parseRepoString } from "../src/routers/prRouter.js";

test("lines without a timestamp parse to a null timestamp", () => {
  const [a, b] = parseLogFiles("ERROR DB connection failed\nsomething odd happened");
  assert.equal(a.timestamp, null);
  assert.equal(a.level, "ERROR");
  assert.equal(a.message, "DB connection failed");
  assert.equal(b.timestamp, null);
});

test("a long gap before an error is reported", () => {
  const events = parseLogFiles(
    "2025-01-01T10:00:00Z INFO [api] ok\n2025-01-01T10:05:00Z ERROR [api] failed",
  );
  assert.ok(detectAnomalies(events).some((a) => a.type === "TIMESTAMP_GAP"));
});

test("healthy services are not reported as a cascade", () => {
  const events = parseLogFiles(
    "2025-01-01T10:00:00Z INFO [api] ok\n2025-01-01T10:00:01Z INFO [db] ok",
  );
  assert.deepEqual(detectAnomalies(events), []);
});

test("repo strings are validated", () => {
  assert.equal(parseRepoString("https://github.com/a/b/")?.fullName, "a/b");
  assert.equal(parseRepoString("a"), null);
  assert.equal(parseRepoString("a/.."), null);
});

test("webhook signatures are verified", () => {
  const body = Buffer.from("{}");
  const good = `sha256=${createHmac("sha256", "s").update(body).digest("hex")}`;
  assert.ok(isValidSignature(body, good, "s"));
  assert.ok(!isValidSignature(body, good, "other"));
  assert.ok(!isValidSignature(body, "", "s"));
});
