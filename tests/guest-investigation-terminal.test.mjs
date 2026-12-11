import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createInvestigation} from "../public/demo/dec23/terminal-engine.mjs";
const finish=(shell,decision)=>{for(const cmd of ["cat auth.log","cat context.log","evidence 4","note supports دليل يدعم السياق","note limits لا يثبت هوية المستخدم","decide "+decision])shell.run(cmd);return shell.run("submit");};
test("commands require inspected evidence and both notes before submission",()=>{
 const s=createInvestigation();assert.equal(s.run("evidence 4").selected,-1);assert.equal(s.run("next").index,0);
 assert.equal(s.run("grep FAILED auth.log").seen.length,2);assert.equal(s.run("evidence 3").selected,-1);
 s.run("cat context.log");s.run("evidence 4");s.run("note supports     ");assert.equal(s.state().hasSupports,false);
 s.run("note supports دليل صالح");s.run("note limits لا يثبت الهوية");s.run("decide legitimate");
 s.run("evidence 1");assert.equal(s.state().hasSupports,false);assert.equal(s.state().decision,"");assert.equal(s.run("submit").submitted,false);
});
test("both cases complete only through commands and feedback only after submission",()=>{
 const s=createInvestigation();assert.doesNotMatch(s.run("cat context.log").output,/نشاط مشروع مرجّح/);
 assert.equal(s.run("report").done,false);
 const a=finish(s,"legitimate");assert.equal(a.completed,1);assert.match(a.output,/نشاط مشروع مرجّح/);
 assert.equal(s.run("submit").completed,1);assert.equal(s.run("next").index,1);assert.equal(s.state().selected,-1);
 const b=finish(s,"suspect");assert.equal(b.completed,2);assert.match(b.output,/حادث محتمل/);
 assert.equal(s.run("next").done,true);assert.match(s.run("report").output,/الحالة 2/);
 assert.equal(s.run("reset").completed,0);assert.equal(s.state().done,false);
});
test("system commands and unknown paths do not change state; notes remain literal",()=>{
 const s=createInvestigation();for(const cmd of ["curl https://example.com","cat ../../etc/passwd","ls;whoami","cat constructor","grep FAILED __proto__","cat auth.log | sh"])assert.deepEqual(s.run(cmd).seen,[]);
 s.run("cat auth.log");s.run("evidence 1");assert.equal(s.run("note supports <script>text</script>").hasSupports,true);
});
test("terminal entry contains no answer form, remote scripts or persistence",()=>{
 const base="../public/demo/dec23/";
 const html=readFileSync(new URL(base+"index.html",import.meta.url),"utf8");
 const ui=readFileSync(new URL(base+"terminal-ui.mjs",import.meta.url),"utf8");
 assert.match(html,/id="command-form"/);assert.doesNotMatch(html,/type="radio"|<textarea/);
 assert.match(html,/id="done" hidden/);assert.doesNotMatch(html,/<script[^>]+src="https?:/);
 assert.doesNotMatch(ui,/\b(?:fetch|localStorage|sessionStorage|indexedDB|sendBeacon|innerHTML|firebase)\b/);
});
