import assert from "node:assert/strict";
import process from "node:process";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
const {chromium}=await import(process.env.CYBERTRACE_PLAYWRIGHT_MODULE||"playwright");
const root=resolve("public");
const mime={".html":"text/html; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml"};
const server=createServer(async(req,res)=>{
 const file=resolve(root,"."+new URL(req.url,"http://localhost").pathname);
 if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
 try{res.setHeader("Content-Type",mime[extname(file)]||"application/octet-stream");res.end(await readFile(file));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CYBERTRACE_CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox"]});
 for(const width of [320,390,1440]){
  const context=await browser.newContext({viewport:{width,height:844}});
  try{
   const external=[],errors=[],mutations=[];
   await context.route("**/*",route=>{
    const request=route.request();
    if(!["GET","HEAD"].includes(request.method())){mutations.push(request.method()+" "+request.url());return route.abort();}
    if(new URL(request.url()).origin===origin)return route.continue();
    external.push(request.url());return route.abort();
   });
   const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));
   await page.goto(origin+"/demo/dec23/index.html?scenario=forensics&exam=1");
   const command=page.locator("#command"),execute=page.locator("#command-form button"),findings=page.locator("#findings");
   await execute.waitFor({state:"visible"});
   assert.equal(await execute.isEnabled(),true);
   const run=async value=>{await command.fill(value);await execute.click();};
   const report="Synthetic evidence review and limitations; further verification required. [1] [3] [5] [7]";
   for(const name of ["metadata.log","audit.log","hashes.log","custody.log"])await run("cat "+name);
   await findings.fill(report);
   let dialogs=0;
   page.once("dialog",async d=>{dialogs++;await d.dismiss();});
   await run("reset");
   assert.equal(dialogs,1);
   assert.equal(await findings.inputValue(),report);
   await page.locator("#findings-form [type=submit]").click();
   assert.match(await page.locator("#findings-status").innerText(),/تم استلام تقريرك/);
   assert.equal(await page.locator("#progress").evaluate(n=>n.value),1);
   page.once("dialog",async d=>{dialogs++;await d.dismiss();});
   await page.locator("#reset").click();
   assert.equal(dialogs,2);
   assert.equal(await page.locator("#progress").evaluate(n=>n.value),1);
   page.once("dialog",async d=>{dialogs++;await d.accept();});
   await run("reset");
   assert.equal(dialogs,3);
   assert.equal(await findings.inputValue(),"");
   assert.equal(await page.locator("#progress").evaluate(n=>n.value),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log("PASS guest reset "+width+"px: cancel preserves draft/evidence/progress, confirm resets");
   await page.goto(origin+"/demo/dec23/index.html");
   await execute.waitFor({state:"visible"});
   assert.match(await page.locator("#mission-questions").innerText(),/كم محاولة دخول فشلت/);
   assert.equal(await page.locator("#mission-questions li").count(),4);
   assert.match(await page.locator("#mission-context").innerText(),/أنت محلّل SOC/);
   assert.match(await page.locator("#mission-sources").innerText(),/auth\.log.*context\.log/);
   assert.equal(await page.locator("#inspection-status").getAttribute("data-ready"),"false");
   assert.deepEqual(await page.locator("#findings-form input, #findings").evaluateAll(n=>n.map(x=>x.id)),["fact-count","fact-time","fact-context","findings"]);
   assert.equal(await page.locator("#fact-fields").isVisible(),true);
   await run("cat auth.log");assert.equal(await page.locator("#inspection-status").getAttribute("data-ready"),"false");await run("cat context.log");assert.equal(await page.locator("#inspection-status").getAttribute("data-ready"),"true");
   await findings.fill("The login sequence requires independent context and verification before deciding.");
   await page.locator("#findings-form [type=submit]").click();
   assert.match(await page.locator("#findings-status").innerText(),/أجب عن الحقائق الثلاث/);
   await page.locator("#fact-count").fill("٢");await page.locator("#fact-time").fill("٠٩:٠٣");await page.locator("#fact-context").fill("CHG-104");
   await page.locator("#findings-form [type=submit]").click();
   assert.match(await page.locator("#findings-status").innerText(),/تم استلام تقريرك/);
   assert.doesNotMatch(await page.locator("#output").innerText(),/مطابق للسجل/);
   assert.equal(await page.locator("#instruction").innerText(),"يمكنك متابعة الحالة التالية.");
   await page.locator("#next-case").click();
   assert.equal(await page.locator("#fact-context").inputValue(),"");
   assert.match(await page.locator("#fact-context-label").innerText(),/معرف الجلسة/);
   assert.match(await page.locator("#mission-questions").innerText(),/معرف الجلسة/);
   assert.equal(await page.locator("#inspection-status").getAttribute("data-ready"),"false");
   await run("cat auth.log");await run("cat context.log");
   await findings.fill("The sensitive change needs verification and the login does not prove compromise.");
   await page.locator("#fact-count").fill("12");await page.locator("#fact-time").fill("09:03");await page.locator("#fact-context").fill("login-0903");
   await page.locator("#findings-form [type=submit]").click();
   assert.equal(await page.locator("#instruction").innerText(),"اكتمل تسليم الحالات. اعرض التقرير والمراجعة.");
   assert.equal(await page.locator("#next-case").innerText(),"عرض التقرير والمراجعة");
   await page.locator("#next-case").click();
   const review=await page.locator("#output").innerText();
   assert.match(review,/عدد المحاولات الفاشلة: مطابق للسجل/);assert.match(review,/عدد المحاولات الفاشلة: راجع السجل/);
   assert.match(review,/معرف الجلسة في سجل التدقيق: مطابق للسجل/);assert.match(review,/ليس تقييمًا للاستنتاج/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log("PASS both authentication cases and local fact review "+width+"px");
   // Independent contingency route must not depend on the primary terminal engine.
   await page.route("**/demo/dec23/terminal-engine.mjs",route=>route.abort());
   await page.goto(origin+"/demo/dec23/fallback.html");
   await execute.waitFor({state:"visible"});assert.equal(await execute.isEnabled(),true);
   assert.equal(await page.locator("input[type=radio], input[type=checkbox], select").count(),0);
   assert.match(await page.locator(".mission-start").innerText(),/auth\.log.*audit\.log/);
   assert.equal(await page.locator("#question li").count(),3);
   assert.doesNotMatch(await page.locator("#question").innerText(),/09:03|CHG-104/);
   const fallbackReport="Synthetic evidence correlation: verify session ownership and authorization before containment. [4] [6]";
   await findings.fill(fallbackReport);
   await page.locator("#findings-form [type=submit]").click();
   assert.match(await page.locator("#findings-status").innerText(),/افحص جميع/);
   assert.equal(await page.locator("#review").isVisible(),false);
   await run("cat auth.log");await run("cat audit.log");
   await findings.fill(fallbackReport.replace("[6]","[5]"));
   await page.locator("#findings-form [type=submit]").click();
   assert.match(await page.locator("#findings-status").innerText(),/كل سجل/);
   await findings.fill(fallbackReport);
   await page.locator("#findings-form [type=submit]").click();
   assert.equal(await page.locator("#review").isVisible(),true);
   assert.match(await page.locator("#reference").innerText(),/لا يثبت/);
   assert.equal(await page.locator("#findings").inputValue(),fallbackReport);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
   assert.deepEqual(await context.cookies(),[]);
   page.once("dialog",async d=>d.dismiss());await page.locator("#reset").click();
   assert.equal(await page.locator("#review").isVisible(),true);
   page.once("dialog",async d=>d.accept());await page.locator("#reset").click();
   assert.equal(await page.locator("#review").isVisible(),false);
   assert.equal(await findings.inputValue(),"");
   // Reload a real, nonempty unsent draft (not an already-cleared form).
   await run("cat auth.log");
   await findings.fill("Unsaved fallback draft: this text must not survive reload.");
   assert.notEqual(await findings.inputValue(),"");
   assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
   await page.reload();await execute.waitFor({state:"visible"});
   assert.equal(await findings.inputValue(),"");
   assert.match(await page.locator("#progress").innerText(),/0 من 8/);
   assert.equal(await page.locator("#review").isVisible(),false);
   assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
   assert.deepEqual(await context.cookies(),[]);
   assert.deepEqual(mutations,[], "read-only guest flow must not send write requests, even to the same origin");
   await page.unroute("**/demo/dec23/terminal-engine.mjs");
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log("PASS independent fallback "+width+"px: evidence gate, citations, report, reset, no external requests/storage");
   // All assigned independent and exam routes show a question above the terminal.
   for(const [scenario,expected] of [["network",/أي اتصال يتطلب متابعة/],["forensics",/مقارنة التجزئة وسلسلة الحيازة/],["web",/صلاحية الوصول/],["auth",/تسلسل المصادقة/]]){
    for(const exam of [false,true]){
     if(scenario==="auth"&&!exam)continue;
     await page.goto(origin+"/demo/dec23/index.html?scenario="+scenario+(exam?"&exam=1":""));
     await execute.waitFor({state:"visible"});assert.equal(await execute.isEnabled(),true);
     const question=page.locator("#investigation-question");
     const text=await question.innerText();
     assert.match(text,expected);assert.match(text,/؟/);assert.doesNotMatch(text,/09:03|CHG-104|R102|0666|198\.51\.100\.21/);
     assert.equal(await question.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector("#output").getBoundingClientRect().top),true);
     assert.equal(await findings.getAttribute("aria-describedby"),"report-prompts report-instructions");
     assert.equal(await page.locator("#mission-method").isVisible(),!exam);
     assert.equal(await page.locator("#inspection-status").getAttribute("data-ready"),"false");
     assert.match(await page.locator("#mission-context").innerText(),/أنت محلّل/);
     assert.deepEqual(await page.locator("#mission-questions li").allTextContents(),await page.locator("#report-prompts li").allTextContents());
     assert.equal(await page.locator("#fact-fields").isVisible(),false);
     assert.equal(await page.locator("#steps").isVisible(),false);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
     await run("brief");const briefOutput=await page.locator("#output").innerText();for(const prompt of await page.locator("#mission-questions li").allTextContents())assert(briefOutput.includes(prompt));
     if(exam)assert.match(await page.locator("#report-note").innerText(),/لا يظهر الحل النموذجي/);
    }
   }
   // Authentication exam must update its question when moving to the second case.
   await page.goto(origin+"/demo/dec23/index.html?exam=1");
   await execute.waitFor({state:"visible"});await run("cat auth.log");await run("cat context.log");
   await findings.fill("Independent synthetic authentication analysis with limits and follow-up. [1] [4]");
   await page.locator("#findings-form [type=submit]").click();
   await page.locator("#next-case").click();
   assert.match(await page.locator("#investigation-question").innerText(),/نشاط الحساب اللاحق/);
   assert.equal(await findings.inputValue(),"");
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(mutations,[]);
   console.log("PASS scenario-specific question and practical exam case transition "+width+"px");

  }finally{await context.close();}
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}

