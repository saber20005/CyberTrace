import assert from "node:assert/strict";
import process from "node:process";
import { createServer } from "vite";
import { buildCatalogOverview } from "../api/_lib/adminCatalog.mjs";
const {chromium}=await import(process.env.CYBERTRACE_PLAYWRIGHT_MODULE||"playwright");
const vite=await createServer({server:{host:"127.0.0.1",port:0,strictPort:false},logLevel:"silent"});
let browser;
const data={status:"ready",metrics:{totalAccounts:42,loginEventsToday:null},catalog:buildCatalogOverview()};
try{
 await vite.listen();const origin="http://127.0.0.1:"+vite.httpServer.address().port;
 browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 for(const viewport of [{width:320,height:740},{width:1440,height:1000}]){
  const context=await browser.newContext({viewport});const errors=[];let calls=0;
  let requested,release;const late=new Promise(resolve=>{requested=resolve;});const hold=new Promise(resolve=>{release=resolve;});
  await context.route("**/*",async route=>{
   const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
   if(url.pathname!=="/api/admin/auth-metrics")return route.continue();
   calls++;const token=route.request().headers().authorization;
   if(token==="Bearer fixture-slow"){requested();await hold;try{return await route.fulfill({json:data});}catch{return;}}
   if(token==="Bearer fixture-manager")return route.fulfill({json:data});
   if(token==="Bearer fixture-disabled")return route.fulfill({json:{status:"data_source_not_configured",metrics:null}});
   return route.fulfill({status:403,json:{error:"forbidden"}});
  });
  const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));
  const owner=uid=>page.evaluate(v=>window.__adminTest.setIdentity(v),uid);
  try{
   await page.goto(origin+"/tests/fixtures/admin-operations.html");
   await page.getByRole("alert").filter({hasText:"يجب تسجيل الدخول"}).waitFor();
   assert.equal(calls,0);
   await owner("ordinary");await page.getByRole("status").filter({hasText:"وصول مرفوض"}).waitFor();assert.equal(await page.locator(".admin-grid").count(),0);
   await owner("manager");await page.locator(".admin-tabs").waitFor();
   assert.equal(await page.locator(".admin-grid article").count(),9);
   assert.match(await page.locator(".admin-grid").innerText(),/غير متاح/);
   await page.getByRole("button",{name:"محتوى التدريب"}).click();
   await page.getByRole("combobox",{name:"المجال"}).selectOption("web");
   assert.equal(await page.locator(".admin-grid").nth(1).locator("article").count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await owner("disabled");await page.getByRole("status").filter({hasText:"غير مفعّل"}).waitFor();assert.equal(await page.locator(".admin-grid").count(),0);
   await owner("slow");await late;await owner("ordinary");await page.getByRole("status").filter({hasText:"وصول مرفوض"}).waitFor();release();
   await owner(null);await page.getByRole("alert").waitFor();assert.equal(await page.locator(".admin-tabs").count(),0);assert.deepEqual(errors,[]);
   console.log("PASS unified admin browser "+viewport.width+"px: guest, server denial, catalog, disabled source, account switch");
  }finally{release();await context.close();}
 }
}finally{if(browser)await browser.close();await vite.close();}
