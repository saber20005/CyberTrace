import test from "node:test";
import assert from "node:assert/strict";
import {assessmentSummary} from "../src/utils/assessmentSummary.js";
test("historical and scored completions are disjoint; unknown verified outcome is not zero",()=>{
 const cases=[{id:"A"},{id:"B"},{id:"C"}];
 const results={A:{bestScore:0},X:{bestScore:70}};
 const completed=["A","B","B","X"];
 assert.deepEqual(assessmentSummary(cases,results,completed),{total:3,completed:2,scored:1,historical:1,verified:null});
 assert.deepEqual(assessmentSummary(cases,{},[]),{total:3,completed:0,scored:0,historical:0,verified:null});
 assert.deepEqual(completed,["A","B","B","X"]);
 assert.equal(results.A.bestScore,0);
});
