import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assertCloudMergeSafe, mergeCloudProgress } from "../src/utils/cloudProgressModel.js";

const row = { attempts: 1, lastScore: 45, bestScore: 45, lastCompletedAt: "2026-11-19T09:00:00.000Z" };
const local = (overrides = {}) => ({ results: { "INC-0512": row }, completed: ["INC-0512"], xp: 45, ...overrides });
const remote = (overrides = {}) => ({ schemaVersion: 1, results: { "INC-0417": row }, completed: ["INC-0417"], xp: 70, ...overrides });
const rejects = fn => assert.throws(fn, /أوقفت الكتابة لحماية بياناتك/);

test("synthetic baseline-compatible legacy row would be dropped by old merge; guard refuses before overwrite", () => {
  const original = remote({ results: { "INC-0417": row, "retired-case": row }, completed: ["INC-0417", "retired-case"] });
  const before = structuredClone(original);
  assert.equal(mergeCloudProgress(original, local()).results["retired-case"], undefined);
  rejects(() => assertCloudMergeSafe(true, original, local()));
  assert.deepEqual(original, before);
});

test("future schema and additional per-row fields fail closed rather than discarding information", () => {
  rejects(() => assertCloudMergeSafe(true, remote({ schemaVersion: 2 }), local()));
  rejects(() => assertCloudMergeSafe(true, remote({ results: { "INC-0417": { ...row, evidence: "legacy" } } }), local()));
  rejects(() => assertCloudMergeSafe(true, remote({ extra: "new-field" }), local()));
  rejects(() => assertCloudMergeSafe(true, remote({ xp: Number.MAX_SAFE_INTEGER + 1 }), local()));
});

test("malformed or fractional historical scores and non-string IDs do not disappear silently", () => {
  rejects(() => assertCloudMergeSafe(true, remote({ results: { "INC-0417": { ...row, lastScore: 20.5 } } }), local()));
  rejects(() => assertCloudMergeSafe(true, remote({ completed: [["INC-0417"]] }), local()));
  rejects(() => assertCloudMergeSafe(false, null, local({ completed: ["legacy-case"] })));
});

test("100-entry bound includes both devices and result keys; exactly 100 remains accepted", () => {
  const ids = Array.from({ length: 100 }, (_, i) => "INC-" + String(i).padStart(4, "0"));
  const full = remote({ results: {}, completed: ids });
  const fitting = local({ results: {}, completed: [ids[0]] });
  assert.doesNotThrow(() => assertCloudMergeSafe(true, full, fitting));
  assert.equal(mergeCloudProgress(full, fitting).completed.length, 100);
  rejects(() => assertCloudMergeSafe(true, full, local({ results: {}, completed: ["INC-9999"] })));
  rejects(() => assertCloudMergeSafe(true, full, local({ results: { "INC-9999": row }, completed: [] })));
  rejects(() => assertCloudMergeSafe(false, null, local({ results: {}, completed: [...ids, ids[0]] })));
});

test("valid older IDs and oversized strict-reference XP/attempt counts are preserved in dated baseline", () => {
  const old = remote({ results: { "INC-9999": { ...row, attempts: 1000001 } }, completed: ["INC-9999"], xp: 2000001 });
  assert.doesNotThrow(() => assertCloudMergeSafe(true, old, local()));
  const merged = mergeCloudProgress(old, local());
  assert.equal(merged.xp, 2000001);
  assert.equal(merged.results["INC-9999"].attempts, 1000001);
  assert.ok(merged.completed.includes("INC-0512"));
});

test("ordinary owner sync and initial bootstrap remain available", () => {
  assert.doesNotThrow(() => assertCloudMergeSafe(false, null, local()));
  assert.doesNotThrow(() => assertCloudMergeSafe(true, remote(), local()));
  const merged = mergeCloudProgress(remote(), local());
  assert.equal(merged.xp, 70);
  assert.deepEqual(merged.completed, ["INC-0417", "INC-0512"]);
});

test("both local persistence and fresh transaction have a guard before mutation", () => {
  const source = readFileSync(new URL("../src/utils/cloudProgress.js", import.meta.url), "utf8");
  assert.match(source, /assertCloudMergeSafe\(true, data, current\);\s+const merged = mergeCloudProgress/);
  assert.match(source, /const snap = await tx.get\(ref\);[\s\S]*assertCloudMergeSafe\(snap.exists\(\), remote, latestLocal\);[\s\S]*tx.set\(ref, merged\)/);
  assert.match(source, /catch \(error\) \{ remoteReady = false; onStatus\(error.message, \{ failed: true \}\); \}/);
});
