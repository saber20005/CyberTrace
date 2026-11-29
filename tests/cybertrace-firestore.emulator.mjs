import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, collection, setDoc, deleteDoc, writeBatch } from "firebase/firestore";
import { mergeCloudProgress } from "../src/utils/cloudProgressModel.js";

let env;
const ref = (db, uid) => doc(db, "cybertraceUsers", uid, "state", "progress");
const record = (changes = {}) => ({
  schemaVersion: 1,
  results: { "INC-0417": { attempts: 2, lastScore: 50, bestScore: 70, lastCompletedAt: "2026-11-19T08:00:00.000Z" } },
  completed: ["INC-0417"],
  xp: 150,
  ...changes,
});
before(async () => {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, "Run with Firestore emulator");
  env = await initializeTestEnvironment({
    projectId: "demo-cybertrace-progress",
    firestore: { rules: await readFile(new URL("../security/firestore.cybertrace-progress.rules", import.meta.url), "utf8") },
  });
});
after(async () => { await env?.cleanup(); });

test("account owner can save, update and read valid progress", async () => {
  const db = env.authenticatedContext("owner").firestore();
  await assertSucceeds(setDoc(ref(db, "owner"), record()));
  await assertSucceeds(setDoc(ref(db, "owner"), record({ xp: 200 })));
  const snap = await assertSucceeds(getDoc(ref(db, "owner")));
  assert.equal(snap.data().xp, 200);
});
test("another user and an unsigned guest cannot read or write an account", async () => {
  const other = env.authenticatedContext("attacker").firestore();
  const guest = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(ref(other, "owner")));
  await assertFails(setDoc(ref(other, "owner"), record({ xp: 9999 })));
  await assertFails(getDoc(ref(guest, "owner")));
  await assertFails(setDoc(ref(guest, "owner"), record()));
});
test("owner cannot list or delete progress", async () => {
  const db = env.authenticatedContext("owner").firestore();
  await assertFails(getDocs(collection(db, "cybertraceUsers/owner/state")));
  await assertFails(deleteDoc(ref(db, "owner")));
});
test("deny forged schema, unknown cases and unsafe XP", async () => {
  const db = env.authenticatedContext("restricted").firestore();
  await assertFails(setDoc(ref(db, "restricted"), record({ admin: true })));
  await assertFails(setDoc(ref(db, "restricted"), record({ results: { "INC-9999": record().results["INC-0417"] } })));
  await assertFails(setDoc(ref(db, "restricted"), record({ completed: ["INC-9999"] })));
  await assertFails(setDoc(ref(db, "restricted"), record({ xp: 2000001 })));
  await assertFails(setDoc(ref(db, "restricted"), record({ results: { "INC-0417": { attempts: 1, bestScore: 900, lastScore: 50, lastCompletedAt: "2026-11-19T08:00:00.000Z" } } })));
  await assertFails(setDoc(ref(db, "restricted"), record({ results: { "INC-0417": { ...record().results["INC-0417"], isAdmin: true } } })));
});
test("owner can save a previously completed investigation without an invented score", async () => {
  const db = env.authenticatedContext("legacy").firestore();
  await assertSucceeds(setDoc(ref(db, "legacy"), record({ results: {}, completed: ["INC-0417"], xp: 0 })));
});

test("two devices restore and merge one owner's progress; same email cannot bypass UID isolation",async()=>{
  // Two distinct client contexts with the SAME auth UID emulate a new device.
  const first=env.authenticatedContext("suite-two-device-owner",{email:"suite@example.test"}).firestore();
  const second=env.authenticatedContext("suite-two-device-owner",{email:"suite@example.test"}).firestore();
  const stranger=env.authenticatedContext("suite-other-owner",{email:"suite@example.test"}).firestore();
  const guest=env.unauthenticatedContext().firestore();
  const firstRef=ref(first,"suite-two-device-owner");
  const secondRef=ref(second,"suite-two-device-owner");
  const initial=record({xp:160});
  await assertSucceeds(setDoc(firstRef,initial));
  const restored=(await assertSucceeds(getDoc(secondRef))).data();
  assert.equal(restored.results["INC-0417"].bestScore,70);
  assert.deepEqual(restored.completed,["INC-0417"]);
  // Device B trains locally, then merges rather than replacing Device A's result.
  const extraCase={attempts:1,lastScore:45,bestScore:45,lastCompletedAt:"2026-11-20T09:00:00.000Z"};
  const merged=mergeCloudProgress(restored,{
    results:{"INC-0512":extraCase},completed:["INC-0512"],xp:180
  });
  await assertSucceeds(setDoc(secondRef,merged));
  const after=(await assertSucceeds(getDoc(firstRef))).data();
  assert.deepEqual(new Set(after.completed),new Set(["INC-0417","INC-0512"]));
  assert.equal(after.results["INC-0417"].bestScore,70);
  assert.equal(after.results["INC-0512"].bestScore,45);
  assert.equal(after.xp,180);
  await assertFails(getDoc(ref(stranger,"suite-two-device-owner")));
  await assertFails(setDoc(ref(stranger,"suite-two-device-owner"),record({xp:9999})));
  await assertFails(getDoc(ref(guest,"suite-two-device-owner")));
  await assertFails(setDoc(ref(guest,"suite-two-device-owner"),record()));
  const final=(await assertSucceeds(getDoc(firstRef))).data();
  assert.equal(final.xp,180,"unauthorized attempts must not alter the owner state");
});

test("security finding: owner can self-report a maximum score and XP, which are not trusted proof", async () => {
  // This is an isolated emulator proof, NOT a production exploit.
  // Firestore checks document ownership + schema, not whether training occurred.
  const owner=env.authenticatedContext("self-report-audit").firestore();
  const me=ref(owner,"self-report-audit");
  const alleged=record({
    results:{"INC-0417":{attempts:1,lastScore:70,bestScore:70,lastCompletedAt:"2026-11-23T00:00:00Z"}},
    completed:["INC-0417"],xp:2000000,
  });
  await assertSucceeds(setDoc(me,alleged));
  const stored=(await assertSucceeds(getDoc(me))).data();
  assert.equal(stored.xp,2000000);
  assert.equal(stored.results["INC-0417"].bestScore,70);
  // Unauthorized users still cannot read or modify somebody else's record.
  const other=env.authenticatedContext("another-auditor").firestore();
  await assertFails(getDoc(ref(other,"self-report-audit")));
  await assertFails(setDoc(ref(other,"self-report-audit"),alleged));
});

test("security boundary: CyberTrace undeclared documents are default-denied",async()=>{
  // This verifies only the CyberTrace *reference* rules, not BLACKBOX production.
  const owner=env.authenticatedContext("self-report-audit").firestore();
  const attempt={uid:"self-report-audit",bestScore:70,source:"server-grading",status:"active"};
  for(const path of [
    "adminSettings/global",
    "cybertraceUsers/self-report-audit/certificateAwards/fake-award",
    "cybertraceUsers/self-report-audit/admin/claims",
    "billing/self-report-audit",
  ]){
    await assertFails(setDoc(doc(owner,path),attempt));
  }
});

test("SOC snapshots are owner-only and revision checked, independent from XP", async () => {
  const uid="soc-owner", first=env.authenticatedContext(uid).firestore(), second=env.authenticatedContext(uid).firestore();
  const stranger=env.authenticatedContext("soc-other").firestore(), guest=env.unauthenticatedContext().firestore();
  const soc=(db,id="SOC-SHIFT-01")=>doc(db,"cybertraceUsers",uid,"socSessions",id);
  const session={version:1,responses:{"SOC-A14":{priorityId:"p1",actionId:"test-action",note:"training only"}},correlationId:null};
  const row={schemaVersion:1,revision:1,session};
  await assertSucceeds(setDoc(soc(first),row));
  assert.deepEqual((await assertSucceeds(getDoc(soc(second)))).data(),row);
  await assertFails(getDoc(soc(stranger)));
  await assertFails(setDoc(soc(stranger),{...row,revision:2}));
  await assertFails(getDoc(soc(guest)));
  await assertFails(setDoc(soc(guest),{...row,revision:2}));
  await assertFails(getDocs(collection(first,"cybertraceUsers",uid,"socSessions")));
  await assertFails(deleteDoc(soc(first)));
  await assertFails(setDoc(soc(first),row));
  await assertFails(setDoc(soc(first),{...row,revision:3}));
  await assertFails(setDoc(soc(first),{...row,revision:2,xp:70}));
  await assertFails(setDoc(soc(first),{...row,revision:2,session:{...session,correlationId:"premature"}}));
  await assertFails(setDoc(soc(first,"SOC-SHIFT-02"),row));
  await assertFails(setDoc(soc(first,"SOC-SHIFT-99"),row));
  await assertFails(setDoc(soc(first),{...row,revision:2,session:{...session,responses:{"SOC-A14":{priorityId:"p9",actionId:"test",note:""}}}}));
  await assertFails(setDoc(soc(first),{...row,revision:2,session:{...session,responses:{"SOC-A14":{priorityId:"p1",actionId:"test",note:"x".repeat(351)}}}}));
  await assertSucceeds(setDoc(soc(second),{...row,revision:2}));
  assert.equal((await assertSucceeds(getDoc(soc(first)))).data().revision,2);
  assert.equal((await assertSucceeds(getDoc(ref(first,uid)))).exists(),false);
});

test("SOC archive is immutable and only created with the replaced revision",async()=>{
 const uid="soc-archive-owner",db=env.authenticatedContext(uid).firestore();
 const current=doc(db,"cybertraceUsers",uid,"socSessions","SOC-SHIFT-01");
 const archive=doc(db,"cybertraceUsers",uid,"socArchives","SOC-SHIFT-01-1");
 const original={schemaVersion:1,revision:1,session:{version:1,responses:{"SOC-A14":{priorityId:"p1",actionId:"test-action",note:"old"}},correlationId:null}};
 const replacement={...original,revision:2,session:{version:1,responses:{},correlationId:null}};
 await assertSucceeds(setDoc(current,original));
 await assertFails(setDoc(archive,original));
 const batch=writeBatch(db);
 batch.set(archive,original);batch.set(current,replacement);
 await assertSucceeds(batch.commit());
 assert.deepEqual((await assertSucceeds(getDoc(archive))).data(),original);
 await assertFails(setDoc(archive,original));
 await assertFails(deleteDoc(archive));
 const other=env.authenticatedContext("not-archive-owner").firestore();
 await assertFails(getDoc(doc(other,archive.path)));
});
test("notebooks remain private, bounded and revision checked",async()=>{
 const uid="notebook-owner",db=env.authenticatedContext(uid).firestore(),other=env.authenticatedContext("notebook-other").firestore();
 const address="cybertraceUsers/"+uid+"/notebooks/INC-0417",target=doc(db,address);
 const original={schemaVersion:1,revision:1,notebook:{hypothesis:"لم أحدد بعد",notes:"training only",pinned:[]}};
 await assertSucceeds(setDoc(target,original));
 assert.deepEqual((await assertSucceeds(getDoc(target))).data(),original);
 await assertFails(getDoc(doc(other,address)));
 await assertFails(setDoc(doc(other,address),{...original,revision:2}));
 await assertFails(setDoc(target,{...original,revision:2,notebook:{...original.notebook,notes:"x".repeat(1201)}}));
 await assertFails(setDoc(target,{...original,revision:2,notebook:{...original.notebook,pinned:[1]}}));
 await assertFails(setDoc(target,{...original,revision:2,xp:70}));
 await assertFails(setDoc(target,original));
 await assertSucceeds(setDoc(target,{...original,revision:2}));
 await assertFails(deleteDoc(target));
 await assertFails(getDocs(collection(db,"cybertraceUsers",uid,"notebooks")));
});

test("pending drafts are owner-scoped and cannot contain results, finished steps or unbounded choices",async()=>{
 const uid="pending-owner",db=env.authenticatedContext(uid).firestore(),other=env.authenticatedContext("pending-other").firestore();
 const path="cybertraceUsers/"+uid+"/pendingAttempts/INC-0417",target=doc(db,path);
 const row={schemaVersion:1,revision:1,pending:{schemaVersion:1,caseId:"INC-0417",signature:"abc123",completionStamp:null,updatedAt:1764417600000,attempt:{step:1,selectedEvidenceId:null,evidenceChecked:false,selectedDecisionId:null,wrongEvidenceIds:[],evidenceOrder:["a","b"],decisionOrder:["c","d"]}}};
 await assertSucceeds(setDoc(target,row));
 assert.deepEqual((await assertSucceeds(getDoc(target))).data(),row);
 await assertFails(getDoc(doc(other,path)));
 await assertFails(setDoc(doc(other,path),{...row,revision:2}));
 await assertFails(setDoc(target,{...row,revision:2,xp:70}));
 await assertFails(setDoc(target,{...row,revision:2,pending:{...row.pending,attempt:{...row.pending.attempt,step:3}}}));
 await assertFails(setDoc(target,{...row,revision:2,pending:{...row.pending,attempt:{...row.pending.attempt,evidenceOrder:Array(13).fill("a")}}}));
 await assertFails(setDoc(target,{...row,revision:2,pending:{...row.pending,caseId:"INC-0512"}}));
 await assertFails(setDoc(target,row));
 await assertSucceeds(setDoc(target,{...row,revision:2}));
 await assertFails(deleteDoc(target));
 await assertFails(getDocs(collection(db,"cybertraceUsers",uid,"pendingAttempts")));
});
