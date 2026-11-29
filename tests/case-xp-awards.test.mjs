import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import { completeCaseWithXP, getCaseResults } from "../src/utils/caseProgress.js";
import { getXP } from "../src/utils/xp.js";
import { progressKey, setProgressOwner } from "../src/utils/progressScope.js";
import { mergeCloudProgress } from "../src/utils/cloudProgressModel.js";

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
let seq = 0;
function setup(initial = {}) {
  setProgressOwner("xp-test-" + ++seq);
  const map = new Map(Object.entries(initial).map(([key, value]) => [progressKey(key), String(value)]));
  Object.defineProperty(globalThis, "localStorage", { configurable:true, value: {
    getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key,String(value))
  }});
  return map;
}
afterEach(() => {
  if (originalStorage) Object.defineProperty(globalThis,"localStorage",originalStorage);
  else delete globalThis.localStorage;
  if (originalWindow) Object.defineProperty(globalThis,"window",originalWindow);
  else delete globalThis.window;
  setProgressOwner(null);
});
test("first score, improvements, equal and lower scores award only the difference while preserving attempts", () => {
  setup();
  const events = [];
  Object.defineProperty(globalThis,"window",{configurable:true,value:{dispatchEvent(event){
    events.push({type:event.type,xp:getXP(),best:getCaseResults()["INC-0512"]?.bestScore});
  }}});
  for (const [index,score,earned,total,best] of [[1,40,40,40,40],[2,60,20,60,60],[3,70,10,70,70],[4,70,0,70,70],[5,50,0,70,70]]) {
    const completion = completeCaseWithXP("INC-0512",score);
    assert.equal(completion.result.attempts,index);
    assert.equal(completion.result.lastScore,score);
    assert.equal(completion.result.bestScore,best);
    assert.equal(completion.award.earnedXP,earned);
    assert.equal(completion.award.newXP,total);
    assert.deepEqual(events.at(-1),{type:"cybertrace-progress-changed",xp:total,best});
  }
  assert.equal(events.length,5,"one coherent change event per attempt");
  assert.equal(completeCaseWithXP("INC-0417",70).award.newXP,140);
  assert.equal(completeCaseWithXP("INC-0512",NaN),null);
});
test("old XP balance is not deducted; imported best result controls the next award", () => {
  setup({cybertrace_xp:500,cybertrace_case_results:JSON.stringify({"INC-0512":{attempts:2,lastScore:50,bestScore:60,lastCompletedAt:"2026-11-28T10:00:00.000Z"}})});
  assert.equal(completeCaseWithXP("INC-0512",50).award.newXP,500);
  assert.equal(completeCaseWithXP("INC-0512",70).award.newXP,510);
  assert.equal(completeCaseWithXP("INC-0512",70).award.earnedXP,0);
});
test("synced best score prevents credit on a second device; identical concurrent snapshots use existing max merge",()=>{
  setup();
  const first = completeCaseWithXP("INC-0512",70);
  const snapshot = {results:getCaseResults(),completed:["INC-0512"],xp:first.award.newXP};
  const remote = mergeCloudProgress(snapshot,snapshot);
  assert.equal(remote.xp,70);
  setup({cybertrace_xp:remote.xp,cybertrace_case_results:JSON.stringify(remote.results),cybertrace_completed_cases:JSON.stringify(remote.completed)});
  assert.equal(completeCaseWithXP("INC-0512",70).award.earnedXP,0);
  assert.equal(getXP(),70);
});
test("failed browser storage stays scoped to each owner",()=>{
  setup();
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem(){throw Error("blocked");},setItem(){throw Error("blocked");}}});
  assert.equal(completeCaseWithXP("INC-0512",70).award.newXP,70);
  assert.equal(completeCaseWithXP("INC-0512",70).award.earnedXP,0);
  setProgressOwner("separate-owner-"+seq);
  assert.equal(getXP(),0);
  assert.equal(completeCaseWithXP("INC-0512",40).award.newXP,40);
  setProgressOwner("xp-test-"+seq);
  assert.equal(getXP(),70);
});
