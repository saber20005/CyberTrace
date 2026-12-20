import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, collection, getDoc, getDocs, setDoc, deleteDoc } from "firebase/firestore";
import { sha256 } from "../scripts/audit-deployed-firestore-rules.mjs";

// Dated console export. This is a regression fixture and rollback evidence,
// never a deployable configuration or an assertion of current production parity.
const observedHash = "23c70dc79b103da9bc6a099f35de88c6f17fdc3d068b17809f6970882e5f4c37";
const record = { schemaVersion: 1, results: {}, completed: ["INC-0417"], xp: 0 };
const uid = "observed-baseline-owner";
let env;

before(async () => {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, "Run only with the Firestore emulator");
  const rules = await readFile(new URL("./fixtures/cybertrace-production-observed-2026-12-20.rules", import.meta.url), "utf8");
  assert.equal(sha256(rules), observedHash, "preserve the normalized console export");
  env = await initializeTestEnvironment({
    projectId: "demo-cybertrace-progress",
    firestore: { rules },
  });
});
after(async () => { await env?.cleanup(); });

test("observed rules permit basic owner progress and deny other users, guests, list and delete", async () => {
  const owner = env.authenticatedContext(uid).firestore();
  const other = env.authenticatedContext("observed-baseline-other").firestore();
  const guest = env.unauthenticatedContext().firestore();
  const progress = db => doc(db, "cybertraceUsers", uid, "state", "progress");
  await assertSucceeds(setDoc(progress(owner), record));
  await assertSucceeds(setDoc(progress(owner), { ...record, xp: 10 }));
  assert.equal((await assertSucceeds(getDoc(progress(owner)))).data().xp, 10);
  await assertFails(getDoc(progress(other)));
  await assertFails(setDoc(progress(other), record));
  await assertFails(getDoc(progress(guest)));
  await assertFails(setDoc(progress(guest), record));
  await assertFails(getDocs(collection(owner, "cybertraceUsers", uid, "state")));
  await assertFails(deleteDoc(progress(owner)));
});

test("dated production baseline denies staged owner reads and synthetic writes", async () => {
  const owner = env.authenticatedContext(uid).firestore();
  // The current reference suite independently tests valid owner access to
  // these collections. This fixture explains why the staged clients cannot
  // be activated until a reviewed production rules rollout.
  const records = [
    ["socSessions/SOC-SHIFT-01", { schemaVersion: 1, revision: 1, session: { version: 1, responses: {}, correlationId: null } }],
    ["socArchives/SOC-SHIFT-01-1", { schemaVersion: 1, revision: 1, session: { version: 1, responses: {}, correlationId: null } }],
    ["notebooks/INC-0417", { schemaVersion: 1, revision: 1, notes: [] }],
    ["pendingAttempts/INC-0417", { schemaVersion: 1, revision: 1 }],
  ];
  for (const [path, row] of records) {
    const target = doc(owner, "cybertraceUsers", uid, ...path.split("/"));
    await assertFails(getDoc(target));
    await assertFails(setDoc(target, row));
  }
});

test("observed baseline keeps privileged and undeclared paths default-denied", async () => {
  const owner = env.authenticatedContext(uid).firestore();
  for (const path of ["adminSettings/global", "billing/" + uid, "cybertraceUsers/" + uid + "/certificateAwards/demo"]) {
    const target = doc(owner, path);
    await assertFails(getDoc(target));
    await assertFails(setDoc(target, { status: "synthetic-only" }));
  }
});
