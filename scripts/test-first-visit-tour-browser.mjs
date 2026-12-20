import assert from "node:assert/strict";
import process from "node:process";
import {createServer} from "vite";
const {chromium}=await import(process.env.CYBERTRACE_PLAYWRIGHT_MODULE||"playwright");
const vite=await createServer({server:{host:"127.0.0.1",port:0,strictPort:false},logLevel:"silent"});
let browser;
try{
 await vite.listen();
 const origin="http://127.0.0.1:"+vite.httpServer.address().port;
 browser=await chromium.launch({executablePath:process.env.CYBERTRACE_CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox"]});
 for(const viewport of [{width:320,height:740},{width:390,height:844},{width:1440,height:1000}]){
  const context=await browser.newContext({viewport});
  const page=await context.newPage(),errors=[],leaks=[];
  page.on("pageerror",error=>errors.push(error.message));
  await context.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.origin===origin)return route.continue();
    if(!["fonts.googleapis.com","fonts.gstatic.com"].includes(url.hostname))leaks.push(url.href);
    return route.abort("blockedbyclient");
  });
  try{
   await page.goto(origin+"/tests/fixtures/first-visit-tour.html",{waitUntil:"domcontentloaded"});
   const heading=page.locator("#ct-tour-heading");
   await heading.waitFor({state:"visible"});
   assert.match(await heading.innerText(),/غرفة التحقيق/);
   assert.equal(await page.locator(".ct-tour-progress button").count(),5);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"initial welcome fits "+viewport.width+"px");
   await page.getByRole("button",{name:/التالي/}).click();
   assert.match(await heading.innerText(),/افحص الدليل/);
   assert.equal(await heading.evaluate(el=>document.activeElement===el),true,"new section focus moves to heading");
   assert.equal(await page.locator(".ct-tour-choice").count(),0,"no multiple-choice onboarding");
   await page.locator('[data-ct-log="EV-01"]').click();
   await page.locator('[data-ct-log="EV-02"]').click();
   assert.equal(await page.locator('[data-ct-log="EV-01"]').getAttribute("aria-expanded"),"true");
   await page.locator("#ct-case-zero-finding").fill("تتابع محاولات فاشلة ثم دخول ناجح من المصدر نفسه؛ سأراجع ملكية الحساب وسجلات الجهاز.");
   await page.locator("[data-ct-report-submit]").click();
   assert.match(await page.locator(".ct-case-zero-feedback").innerText(),/تم حفظ التقرير/);
   assert.match(await page.locator(".ct-case-zero-stats").innerText(),/مكتمل/);
   await page.getByRole("button",{name:/التالي/}).click();
   await page.locator('[data-ct-alert="SOC-102"]').click();
   await page.locator('[data-ct-triage="escalate"]').click();
   assert.match(await page.locator(".ct-case-zero-feedback").innerText(),/غير مدعوم/,"wrong-priority escalation is challenged");
   await page.locator('[data-ct-alert="SOC-101"]').click();
   await page.locator('[data-ct-triage="escalate"]').click();
   assert.match(await page.locator(".ct-case-zero-feedback").innerText(),/تصعيد مبرر/);
   assert.match(await page.locator(".ct-case-zero-live").innerText(),/SOC-101/);
   await page.getByRole("button",{name:/التالي/}).click();
   assert.match(await heading.innerText(),/تقدّمك/);
   assert.match(await page.locator(".ct-tour-clarity").innerText(),/ليست شهادة|ليست شهادات|ليست شهادة خادمية/);
   await page.getByRole("button",{name:/التالي/}).click();
   assert.match(await page.locator(".ct-case-zero-debrief-head").innerText(),/3 \/ 3/,"evidence summary complete");
   assert.match(await page.locator(".ct-case-zero-debrief").innerText(),/SOC-101/);
   assert.equal(await page.locator(".ct-tour-destinations button").count(),5);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"last tour step fits "+viewport.width+"px");
   await page.getByRole("button",{name:/ابدأ أول تحقيق/}).click();
   assert.equal(await page.locator("[data-test-view]").getAttribute("data-test-view"),"library");
   assert.equal(await page.evaluate(()=>localStorage.getItem("cybertrace.first-visit-tour.v1")),"done");
   await page.reload({waitUntil:"domcontentloaded"});
   await page.locator("[data-test-view=home]").waitFor();
   assert.equal(await page.locator(".ct-tour").count(),0,"no forced repeat for returning browser");
   await page.locator("[data-replay-tour]").click();
   await heading.waitFor();
   assert.match(await heading.innerText(),/غرفة التحقيق/);
   await page.getByRole("button",{name:/تخطي الجولة/}).click();
   assert.equal(await page.locator("[data-test-view=home]").count(),1);
   await page.goto(origin+"/tests/fixtures/first-visit-tour.html?view=welcome",{waitUntil:"domcontentloaded"});
   await heading.waitFor();
   assert.match(await heading.innerText(),/غرفة التحقيق/,"explicit replay link bypasses visited flag");
   await page.getByRole("button",{name:/تخطي الجولة/}).click();
   await page.goto(origin+"/tests/fixtures/first-visit-tour.html?view=auth",{waitUntil:"domcontentloaded"});
   await page.locator("[data-test-view=auth]").waitFor();
   assert.equal(await page.locator(".ct-tour").count(),0,"login deep link never intercepted");
   // New spotlight demo guides actual navigation controls and never submits SOC decisions.
   await page.goto(origin+"/tests/fixtures/spotlight-preview.html?view=library&spotlight-preview=1",{waitUntil:"domcontentloaded"});
   await page.locator("[data-ct-spotlight-preview]").waitFor({state:"visible"});
   assert.match(await page.locator("#ct-sp-title").innerText(),/مكتبة التحقيقات/);
   await page.locator(".ct-sp-lamp").waitFor({state:"visible"});
   await page.locator(".ct-sp-beam").waitFor({state:"visible"});
   const torch=await page.locator(".ct-sp-lamp").evaluate(el=>({
    head:Boolean(el.querySelector(".ct-sp-lamp-head")),width:el.getBoundingClientRect().width,
    cone:getComputedStyle(document.querySelector(".ct-sp-beam")).clipPath
   }));
   assert.equal(torch.head,true,"moving light has a physical lamp head");
   assert.ok(torch.width>18,"lamp actually renders on phone and desktop");
   assert.match(torch.cone,/polygon/,"visible conical beam");
   const spotlight=page.locator("[data-ct-spotlight-preview]");
   assert.equal(await page.locator(".ct-sp-replay").isVisible(),false,"replay hidden while guide active");
   assert.equal(await spotlight.locator(".ct-sp-meta span:last-child").evaluate(el=>getComputedStyle(el).direction),"ltr","counter order stays correct in RTL");
   if(viewport.width<720)assert.ok((await spotlight.locator(".ct-sp-panel").boundingBox()).height<=viewport.height*.4+2,"compact mobile card");
   const realTarget=page.locator(".ct-home-navbar .ct-primary-route");
   await spotlight.getByRole("button",{name:"انتقل إلى العنصر"}).click();
   assert.equal(await realTarget.evaluate(el=>document.activeElement===el),true,"guide focuses real target");
   await realTarget.evaluate(el=>{el.style.display="none";window.dispatchEvent(new Event("resize"));});
   await spotlight.getByRole("button",{name:"إعادة البحث"}).waitFor({state:"visible"});
   assert.equal(await page.locator(".ct-sp-lamp").count(),0,"missing target removes stale beam");
   await realTarget.evaluate(el=>el.style.removeProperty("display"));
   await spotlight.getByRole("button",{name:"إعادة البحث"}).click();
   await page.locator(".ct-sp-lamp").waitFor({state:"visible"});
   await page.keyboard.press("Escape");
   await spotlight.waitFor({state:"hidden"});
   await page.waitForFunction(()=>document.activeElement===document.querySelector(".ct-sp-replay"));
   await page.locator(".ct-sp-replay").click();
   await page.locator(".ct-sp-lamp").waitFor({state:"visible"});
   await page.locator(".ct-home-navbar .ct-primary-route").click();
   await page.getByText("ابحث في ملفات الحوادث").waitFor();
   await page.locator('.library-filters input[type="search"]').click();
   await page.getByText("افتح قائمة العمليات").waitFor();
   await page.locator(".ct-more > summary").click();
   await page.getByText("انتقل إلى مركز SOC").waitFor();
   // The SOC dropdown is wide on phones: the user's requested lamp sits LEFT
   // of the highlighted action, with a narrower beam and correct aim.
   if(viewport.width<=720){
    await page.waitForFunction(()=>{
     const lamp=document.querySelector(".ct-sp-lamp");
     const target=document.querySelector('[data-ct-spotlight="soc"]');
     if(!lamp||!target)return false;
     const x=parseFloat(lamp.style.left),box=target.getBoundingClientRect();
     return Number.isFinite(x)&&x<box.left+box.width/2-30;
    });
    const pos=await page.locator(".ct-sp-lamp").evaluate(el=>{
     const rect=document.querySelector('[data-ct-spotlight="soc"]').getBoundingClientRect();
     const cone=document.querySelector(".ct-sp-beam");
     return {lampX:parseFloat(el.style.left),buttonMidX:rect.left+rect.width/2,beamHeight:parseFloat(cone.style.height),angle:Number(el.style.transform.split("rotate(")[1]?.split("deg)")[0])};
    });
    assert.ok(pos.lampX<pos.buttonMidX-30,"SOC flashlight must appear on LEFT on mobile");
    assert.ok(pos.beamHeight<=110,"SOC light cone must not cover the expanded menu");
    assert.ok(pos.angle<0,"left-side flashlight aims up and RIGHT toward SOC");
   }
   await page.locator('[data-ct-spotlight="soc"]').click();
   await page.getByText("اكتشفت طريقك في مركز التحقيق").waitFor();
   assert.equal(await page.locator("[data-fixture-view]").getAttribute("data-fixture-view"),"soc");
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"spotlight fits "+viewport.width+"px");
   await page.getByRole("button",{name:"إغلاق الجولة"}).click();
   assert.equal(await page.locator("[data-ct-spotlight-preview]").count(),0);
   await page.getByRole("button",{name:/إعادة الجولة الضوئية/}).click();
   await page.locator("[data-ct-spotlight-preview]").waitFor();
   await page.getByRole("button",{name:"تخطي الجولة"}).click();
   assert.equal(await page.locator("[data-ct-spotlight-preview]").count(),0);
   await page.goto(origin+"/tests/fixtures/spotlight-preview.html?view=library",{waitUntil:"domcontentloaded"});
   assert.equal(await page.locator("[data-ct-spotlight-preview]").count(),0,"non-preview links have no overlay");
   assert.deepEqual(errors,[],"no unexpected errors");
   assert.deepEqual(leaks,[],"onboarding never requests external data/APIs");
   console.log("PASS CyberTrace welcome tour "+viewport.width+"px: first visit, decisions, replay, skip, focus, direct routes");
  }finally{await context.close();}
 }
}finally{
 if(browser)await browser.close();
 await vite.close();
}
