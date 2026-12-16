import test from "node:test";
import assert from "node:assert/strict";
import {acceptInstitutionalAttempt,joinInstitutionalReports} from "../src/blackbox/institutionalContract.js";
import {createInvestigation} from "../public/demo/dec23/terminal-engine.mjs";
const base={schemaVersion:1,role:"student",scenario:"linux",state:"blackbox_submitted",deadlineMs:1797310000000,provenance:"student-authored-unverified-execution",blackbox:{executionVerified:false}};
test("only assigned student receipt with matching unverified provenance can open pilot",()=>{
 assert.equal(acceptInstitutionalAttempt(base).terminalScenario,"forensics");
 for(const bad of [{...base,role:"reviewer"},{...base,state:"started"},{...base,scenario:"other"},{...base,provenance:"verified"},{...base,blackbox:{executionVerified:true}},{...base,state:"submitted"}])assert.throws(()=>acceptInstitutionalAttempt(bad));
 assert.equal(acceptInstitutionalAttempt({...base,state:"submitted",cybertrace:{executionVerified:false}}).state,"submitted");
});
test("multi-case report is bounded and preserves original text",()=>{
 const a="a".repeat(1900),b="b".repeat(1900);
 const text=joinInstitutionalReports([a,b]);assert.ok(text.length<=4000);assert.ok(text.includes(a));assert.ok(text.includes(b));
 for(const bad of [null,[],["short"],["x".repeat(1901)],[a,b,a]])assert.throws(()=>joinInstitutionalReports(bad));
});
test("unfinished terminal cannot export institutional report; completed exam exports only learner text",()=>{
 const s=createInvestigation({exam:true,scenario:"forensics"}),report="Evidence review and limits with a justified next step. [1] [3] [5] [7]";
 assert.equal(s.submittedReports(),null);
 for(const f of ["metadata.log","audit.log","hashes.log","custody.log"])s.run("cat "+f);
 assert.equal(s.submitFindings(report).completed,1);
 assert.equal(s.submittedReports(),null);
 assert.equal(s.run("next").done,true);
 assert.deepEqual(s.submittedReports(),[report]);
 assert.ok(joinInstitutionalReports(s.submittedReports()).includes(report));
 s.run("reset");assert.equal(s.submittedReports(),null);
});
