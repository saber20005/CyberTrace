import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, collection, setDoc, deleteDoc, runTransaction } from "firebase/firestore";
import { assertCloudMergeSafe, mergeCloudProgress } from "../src/utils/cloudProgressModel.js";
import { sha256 } from "../scripts/audit-deployed-firestore-rules.mjs";

// Test-only additive candidate: preserve the dated production progress match
// verbatim while retaining the current reference's staged owner-only matches.
// This does not create a deployable rules file or authorize an activation.
const progressStart = "    match /cybertraceUsers/{uid}/state/progress {";
const oldEnd = "    match /{document=**}";
const referenceEnd = "    // Separate self-reported SOC training snapshots";
function additiveCandidate(observed, reference) {
  const a = observed.indexOf(progressStart), b = observed.indexOf(oldEnd, a);
  const c = reference.indexOf(progressStart), d = reference.indexOf(referenceEnd, c);
  assert.ok(a >= 0 && b > a && c >= 0 && d > c, "review rules layout before composing candidate");
  assert.equal(observed.indexOf(progressStart, a + 1), -1);
  assert.equal(reference.indexOf(progressStart, c + 1), -1);
  const progress = observed.slice(a, b);
  const candidate = reference.slice(0, c) + progress + reference.slice(d);
  assert.equal(candidate.slice(c, c + progress.length), progress);
  assert.equal(candidate.slice(c + progress.length), reference.slice(d));
  return candidate;
}
const row = { attempts: 1, lastScore: 45, bestScore: 45, lastCompletedAt: "2026-11-19T09:00:00.000Z" };
function record(id, result = row, xp = 100) {
  return { schemaVersion: 1, results: { [id]: result }, completed: [id], xp };
}
const legacy = [
  ["retired-id", record("INC-9999")],
  ["above-attempt-limit", record("INC-0417", { ...row, attempts: 1000001 })],
  ["above-xp-limit", record("INC-0417", row, 2000001)],
];
const recent = record("INC-0512", { ...row, lastScore: 60, bestScore: 60 }, 200);
const uid = name => "compatibility-synthetic-" + name;
const path = name => "cybertraceUsers/" + uid(name) + "/state/progress";
const open = rules => initializeTestEnvironment({ projectId: "demo-cybertrace-progress", firestore: { rules } });

test("dated baseline to strict reference to additive candidate preserves representative historical owner progress", async () => {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, "Run only in isolated demo emulator");
  const observed = await readFile(new URL("./fixtures/cybertrace-production-observed-2026-12-20.rules", import.meta.url), "utf8");
  const reference = await readFile(new URL("../security/firestore.cybertrace-progress.rules", import.meta.url), "utf8");
  assert.equal(sha256(observed), "23c70dc79b103da9bc6a099f35de88c6f17fdc3d068b17809f6970882e5f4c37");
  const candidate = additiveCandidate(observed, reference);
  console.log("TEST-ONLY additive candidate normalized SHA-256:", sha256(candidate));
  let env;
  try {
    env = await open(observed);
    for (const [name, data] of legacy) {
      const target = doc(env.authenticatedContext(uid(name)).firestore(), path(name));
      await assertSucceeds(setDoc(target, data));
      assert.deepEqual((await assertSucceeds(getDoc(target))).data(), data);
    }
    // The dated rules permit fields/IDs that the client cannot represent.
    // Prove a guarded read/merge/write transaction leaves the exact stored
    // synthetic record untouched, even though the legacy rules allow a write.
    const historyOwner = env.authenticatedContext(uid("lossy-history")).firestore();
    const historyRef = doc(historyOwner, path("lossy-history"));
    const history = record("old-format-case", { ...row, retiredField: "preserve" });
    await assertSucceeds(setDoc(historyRef, history));
    const { schemaVersion: _schemaVersion, ...local } = recent;
    assert.equal(_schemaVersion, 1);
    await assert.rejects(runTransaction(historyOwner, async transaction => {
      const snap = await transaction.get(historyRef);
      assertCloudMergeSafe(snap.exists(), snap.data(), local);
      transaction.set(historyRef, mergeCloudProgress(snap.data(), local));
    }), /أوقفت الكتابة لحماية بياناتك/);
    assert.deepEqual((await assertSucceeds(getDoc(historyRef))).data(), history);
    console.log("guarded transaction preserves unrepresentable historical record under dated rules");
    await env.cleanup();
    env = await open(reference);
    for (const [name, data] of legacy) {
      const target = doc(env.authenticatedContext(uid(name)).firestore(), path(name));
      assert.deepEqual((await assertSucceeds(getDoc(target))).data(), data);
      await assertFails(setDoc(target, mergeCloudProgress(data, recent)));
      assert.deepEqual((await assertSucceeds(getDoc(target))).data(), data, "rejected update must not overwrite the stored record");
      console.log("strict reference rejects representative legacy merge:", name);
    }
    await env.cleanup();
    env = await open(candidate);
    const other = env.authenticatedContext("compatibility-other").firestore();
    const guest = env.unauthenticatedContext().firestore();
    for (const [name, data] of legacy) {
      const owner = env.authenticatedContext(uid(name)).firestore();
      const target = doc(owner, path(name));
      const restored = (await assertSucceeds(getDoc(target))).data();
      assert.deepEqual(restored, data);
      const merged = mergeCloudProgress(restored, recent);
      await assertSucceeds(setDoc(target, merged));
      assert.deepEqual((await assertSucceeds(getDoc(target))).data(), merged);
      assert.deepEqual(merged.results[Object.keys(data.results)[0]], Object.values(data.results)[0]);
      assert.ok(merged.completed.includes("INC-0512"));
      await assertFails(getDoc(doc(other, path(name))));
      await assertFails(setDoc(doc(other, path(name)), merged));
      await assertFails(getDoc(doc(guest, path(name))));
      await assertFails(setDoc(doc(guest, path(name)), merged));
      await assertFails(getDocs(collection(owner, "cybertraceUsers", uid(name), "state")));
      await assertFails(deleteDoc(target));
      console.log("additive candidate accepts representative legacy merge:", name);
    }
    // The staged portion is copied unchanged from the reference. Confirm a
    // bounded new owner path works and invalid revision/other identities fail.
    const ownerId = uid("staged"), owner = env.authenticatedContext(ownerId).firestore();
    const staged = "cybertraceUsers/" + ownerId + "/socSessions/SOC-SHIFT-01";
    const session = { schemaVersion: 1, revision: 1, session: { version: 1, responses: {}, correlationId: null } };
    await assertSucceeds(setDoc(doc(owner, staged), session));
    await assertFails(setDoc(doc(owner, staged), { ...session, revision: 3 }));
    await assertFails(getDoc(doc(other, staged)));
    await assertFails(getDoc(doc(guest, staged)));
    await assertFails(setDoc(doc(other, staged), { ...session, revision: 2 }));
    for (const privileged of ["adminSettings/global", "billing/" + ownerId, "cybertraceUsers/" + ownerId + "/certificateAwards/demo"]) {
      await assertFails(getDoc(doc(owner, privileged)));
      await assertFails(setDoc(doc(owner, privileged), { status: "synthetic" }));
    }
  } finally {
    await env?.cleanup();
  }
});
