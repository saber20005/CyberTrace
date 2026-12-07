// Repeatable local synthetic-font comparison. Not a live PageSpeed test.
import assert from 'node:assert/strict';
import process from 'node:process';
import {readFile,writeFile} from 'node:fs/promises';
import {createPresentationServer} from './test-support/presentation-fixture.mjs';
const {chromium}=await import(process.env.CYBERTRACE_PLAYWRIGHT_MODULE||'playwright');
const server=await createPresentationServer({preserveFonts:true,root:process.cwd()});
const font=await readFile('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf');
let browser;const samples=[];
try{
 await server.listen();const origin='http://127.0.0.1:'+server.httpServer.address().port;
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 for(const width of [390,1440])for(let repeat=0;repeat<3;repeat++){
  const context=await browser.newContext({viewport:{width,height:width===390?844:1000},reducedMotion:'reduce',serviceWorkers:'block'});
  let cssHits=0,fontHits=0,policy='';const errors=[], failed=[],badResponses=[];
  await context.addInitScript(()=>{
   localStorage.setItem('cybertrace.first-visit-tour.v1','done');
   window.__fontMetrics={shifts:[],lcp:0};
   new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__fontMetrics.shifts.push({time:e.startTime,value:e.value});}).observe({type:'layout-shift',buffered:true});
   new PerformanceObserver(list=>{for(const e of list.getEntries())window.__fontMetrics.lcp=e.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
  });
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===origin)return route.continue();
   if(u.hostname==='fonts.googleapis.com'&&u.searchParams.get('family')?.includes('Cairo')){
    cssHits++;policy=u.searchParams.get('display')||'auto';
    return route.fulfill({contentType:'text/css',headers:{'access-control-allow-origin':'*'},body:'@font-face{font-family:Cairo;src:url(https://fonts.gstatic.com/ct-test-font.ttf) format("truetype");font-display:'+policy+';font-weight:100 900;}'});
   }
   if(u.hostname==='fonts.gstatic.com'&&u.pathname==='/ct-test-font.ttf'){
    fontHits++;await new Promise(resolve=>setTimeout(resolve,1500));
    return route.fulfill({contentType:'font/ttf',headers:{'access-control-allow-origin':'*'},body:font});
   }
   return route.abort();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',req=>{if(req.url().startsWith(origin))failed.push({url:req.url(),reason:req.failure()?.errorText});});
  page.on('response',res=>{if(res.url().startsWith(origin)&&res.status()>=400&&!res.url().includes('/_vercel/insights/'))badResponses.push({url:res.url(),status:res.status()});});
  try{
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});await page.locator('.ct-site-shell').waitFor();
   await page.locator('h1').first().waitFor();await page.waitForTimeout(2800);
   const metrics=await page.evaluate(()=>{
    const entries=window.__fontMetrics.shifts;let max=0,sum=0,first=-1,last=-1;
    for(const e of entries){if(first<0||e.time-last>1000||e.time-first>5000){first=e.time;sum=0;}sum+=e.value;last=e.time;max=Math.max(max,sum);}
    return {cls:max,lcp:window.__fontMetrics.lcp,overflow:document.documentElement.scrollWidth>innerWidth};
   });
   assert.ok(cssHits>0&&fontHits>0,'delayed font path exercised');assert.deepEqual(errors,[]);assert.equal(metrics.overflow,false);
   samples.push({width,repeat,policy,cssHits,fontHits,...metrics});
   console.log('DELAYED_FONT_SAMPLE '+JSON.stringify(samples.at(-1)));
  }catch(error){console.error('DELAYED_FONT_FAILURE '+JSON.stringify({width,repeat,policy,cssHits,fontHits,errors,failed,badResponses,body:(await page.locator('body').innerText().catch(()=>'' )).slice(0,500)}));throw error;}finally{await context.close();}
 }
 await writeFile(process.env.CT_FONT_REPORT,JSON.stringify(samples,null,2));
}finally{if(browser)await browser.close();await server.close();}
