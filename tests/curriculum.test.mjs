import test from "node:test";
import assert from "node:assert/strict";
import {CASES} from "../src/data/cases.js";
import {curriculumLevels} from "../src/utils/curriculum.js";
test("existing levels cover the catalogue and only count known completions",()=>{
 const levels=curriculumLevels(CASES,["INC-0417","INC-0417","unknown"]);
 assert.equal(levels.reduce((sum,row)=>sum+row.total,0),CASES.length);
 assert.equal(levels.reduce((sum,row)=>sum+row.done,0),1);
 assert.equal(levels[0].done,1);
 assert.notEqual(levels[0].next.id,"INC-0417");
 const all=curriculumLevels(CASES,CASES.map(row=>row.id));
 assert(all.every(row=>row.done===row.total&&row.next===null));
});
