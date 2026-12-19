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
test("terminal entry contains no multiple choice answers, remote scripts or persistence",()=>{
 const base="../public/demo/dec23/";
 const html=readFileSync(new URL(base+"index.html",import.meta.url),"utf8");
 const ui=readFileSync(new URL(base+"terminal-ui.mjs",import.meta.url),"utf8");
 assert.match(html,/id="command-form"/);assert.doesNotMatch(html,/type="radio"/);assert.match(html,/<textarea id="findings"/);assert.match(html,/<div class="shortcuts" hidden/);
 assert.match(html,/id="done" hidden/);assert.doesNotMatch(html,/<script[^>]+src="https?:/);
 assert.doesNotMatch(ui,/\b(?:fetch|localStorage|sessionStorage|indexedDB|sendBeacon|innerHTML|firebase)\b/);
});

test("independent investigation requires inspected evidence and original free text, without guided decisions",()=>{
 const s=createInvestigation({independent:true}),text="My analysis cites the observed event sequence and its limitations without claiming a confirmed compromise.";
 assert.doesNotMatch(s.run("help").output,/legitimate|suspect|hint|evidence 1/);
 assert.equal(s.submitFindings(text).submitted,false);
 s.run("grep FAILED auth.log");s.run("cat context.log");
 assert.equal(s.submitFindings(text).submitted,false);
 s.run("grep SUCCESS auth.log");
 assert.equal(s.run("decide suspect").decision,"");
 assert.doesNotMatch(s.run("hint").output,/تطابق|السياق المستقل/);
 const first={count:"٢",time:"٠٩:٠٣",context:"CHG-104"};
 assert.equal(s.submitFindings("short",first).submitted,false);
 assert.equal(s.submitFindings(text).submitted,false);
 assert.equal(s.submitFindings(text,first).completed,1);
 assert.equal(s.submitFindings(text,first).completed,1);
 assert.doesNotMatch(s.run("report").output,/مطابق للسجل/);
 s.run("next");assert.equal(s.submitFindings(text).submitted,false);
 s.run("cat auth.log");s.run("cat context.log");
 assert.equal(s.submitFindings(text,{count:"12",time:"09:03",context:"login-0903"}).completed,2);
 assert.equal(s.run("next").done,true);
 const review=s.run("report").output;
 assert.match(review,/My analysis/);
 assert.match(review,/عدد المحاولات الفاشلة: مطابق للسجل/);
 assert.match(review,/عدد المحاولات الفاشلة: راجع السجل/);
 assert.match(review,/معرف الجلسة في سجل التدقيق: مطابق للسجل/);
 assert.match(review,/ليس تقييمًا للاستنتاج/);
 assert.equal(s.run("reset").completed,0);
});

test("network investigation requires four independent evidence sources and supports bounded reads",()=>{
 const s=createInvestigation({independent:true,scenario:"network"}),report="The observed connection is suspicious but transfer size alone cannot establish exfiltration. Further endpoint verification is required.";
 assert.equal(s.state().total,1);assert.match(s.run("ls").output,/endpoint\.log/);
 assert.equal(s.run("wc -l flow.log").output,"3");assert.deepEqual(s.state().seen,[]);
 assert.match(s.run("head -n 1 dns.log").output,/updates\.example/);
 assert.match(s.run("tail -n 1 flow.log").output,/bytes_in/);
 assert.match(s.run("grep approved change.log").output,/CHG-205/);
 assert.equal(s.submitFindings(report).submitted,false);
 assert.equal(s.run("cat ../../etc/passwd").seen.length,3);
 assert.match(s.run("cat endpoint.log").output,/telemetry=partial/);
 assert.equal(s.submitFindings(report).completed,1);
 assert.equal(s.run("next").done,true);
 assert.match(s.run("report").output,/ارتفاع bytes_out لا يثبت تسريبًا/);
 assert.equal(s.run("reset").seen.length,0);
});

test("new investigations require actual inspected citations across sources, not just a long report",()=>{
 for(const [scenario,files,refs] of [
 ["forensics",["metadata.log","audit.log","hashes.log","custody.log"],"[1] [3] [5] [7]"],
 ["web",["access.log","authorization.log","application.log","change.log"],"[1] [4] [7] [8]"]
 ]){
 const s=createInvestigation({independent:true,scenario}),text="The evidence supports a provisional finding, but further corroboration is needed. ";
 assert.equal(s.submitFindings(text+refs).submitted,false);
 for(const file of files)s.run("cat "+file);
 assert.equal(s.submitFindings(text).submitted,false);
 assert.equal(s.submitFindings(text+"[99] "+refs).submitted,false);
 assert.equal(s.submitFindings(text+refs).completed,1);
 assert.equal(s.run("next").done,true);
 assert.match(s.run("report").output,/لا يُقيّم ذلك صحة الاستنتاج/);
 assert.equal(s.run("reset").completed,0);
 }
});

test("exam rehearsal requires full evidence and citations and does not disclose model answer",()=>{
 const s=createInvestigation({exam:true,scenario:"forensics"}),report="I record the observed evidence and limitations and propose a follow-up review. [1] [3] [5] [7]";
 for(const file of ["metadata.log","audit.log","hashes.log","custody.log"])s.run("head -n 1 "+file);
 assert.equal(s.submitFindings(report).submitted,false);
 for(const file of ["metadata.log","audit.log","hashes.log","custody.log"])s.run("cat "+file);
 assert.equal(s.submitFindings("Analysis without cited evidence and enough characters.").submitted,false);
 assert.equal(s.submitFindings(report).completed,1);
 assert.equal(s.run("next").done,true);
 const output=s.run("report").output;
 assert.match(output,/مراجعة بشرية مطلوبة/);
 assert.match(output,/I record the observed evidence/);
 assert.doesNotMatch(output,/مرجع للمراجعة الذاتية|تطابق قيم التجزئة/);
 assert.equal(s.run("reset").completed,0);
});
