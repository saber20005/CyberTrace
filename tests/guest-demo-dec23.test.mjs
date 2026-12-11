import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cases,validResponse,decisionText} from "../public/demo/dec23/cases.mjs";
test("two synthetic cases with opposite preliminary outcomes",()=>{
  assert.equal(cases.length,2);
  assert.deepEqual(cases.map(c=>c.expected),["legitimate","suspect"]);
  for(const c of cases) {assert.equal(c.lines.length,4);assert.ok(c.hint);assert.ok(c.explanation);}
});
test("submission requires a valid case, evidence, both explanations and decision",()=>{
  assert.equal(validResponse(0,0,"دليل صالح","لا يثبت الهوية","uncertain"),true);
  for(const args of [[0,-1,"دليل صالح","لا يثبت الهوية","uncertain"],[1,4,"دليل صالح","لا يثبت الهوية","suspect"],[2,0,"دليل صالح","لا يثبت الهوية","suspect"],[0,0,"      ","لا يثبت الهوية","suspect"],[0,0,"دليل صالح","","suspect"],[0,0,"دليل صالح","لا يثبت الهوية","wrong"],[0,0,"x".repeat(501),"لا يثبت الهوية","suspect"]]) assert.equal(validResponse(...args),false);
});
test("feedback is educational, not a score",()=>{
  assert.match(decisionText(0,"legitimate"),/ليس حكمًا نهائيًا/);
  assert.match(decisionText(1,"legitimate"),/قارن قرارك/);
});
test("isolated guest page has hidden feedback, no remote script or persistence",()=>{
  const html=readFileSync(new URL("../public/demo/dec23/index.html",import.meta.url),"utf8");
  const js=readFileSync(new URL("../public/demo/dec23/exercise.mjs",import.meta.url),"utf8");
  assert.match(html,/id="feedback"[^>]*hidden/);
  assert.match(html,/id="done"[^>]*hidden/);
  assert.doesNotMatch(html,/<script[^>]+src="https?:/);
  assert.doesNotMatch(js,/\b(?:fetch|localStorage|sessionStorage|indexedDB|sendBeacon|innerHTML|firebase)\b/);
});
