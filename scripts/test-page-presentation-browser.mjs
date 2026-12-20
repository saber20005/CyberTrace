import assert from "node:assert/strict";
import process from "node:process";
import { mkdir,writeFile } from "node:fs/promises";
import { createPresentationServer } from "./test-support/presentation-fixture.mjs";
const {chromium}=await import(process.env.CYBERTRACE_PLAYWRIGHT_MODULE||"playwright");
const artifacts=process.env.CYBERTRACE_BROWSER_ARTIFACTS||"/tmp/cybertrace-page-presentation";
const server=await createPresentationServer();
let browser,activePage;
const report=[];
try{
 await server.listen();const origin="http://127.0.0.1:"+server.httpServer.address().port;
 browser=await chromium.launch({executablePath:process.env.CYBERTRACE_CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox"]});
 await mkdir(artifacts,{recursive:true});
 for(const width of [320,390,768,1440]){
  const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:"reduce"});
  const errors=[],external=[];const page=await context.newPage();activePage=page;page.setDefaultTimeout(18000);
  page.on("pageerror",error=>errors.push(error.message));
  await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();external.push(new URL(route.request().url()).hostname);return route.abort("blockedbyclient");});
  await context.addInitScript(()=>{
   localStorage.setItem("cybertrace_completed_cases:v2:presentation-a",JSON.stringify(["INC-0417"]));
   localStorage.setItem("cybertrace_completed_cases:v2:presentation-b",JSON.stringify(["INC-1201","INC-1202"]));
   localStorage.setItem("presentation-private-draft","PRIVATE_KEEP_EXACTLY");
  });
  const fixture=origin+"/tests/fixtures/page-presentation.html";
  await page.goto(fixture,{waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:/تخطي الجولة/}).click();
  await page.locator(".ct-site-shell").waitFor({state:"visible"});
  await page.locator("h1").first().waitFor({state:"visible"});
  const navigate=async(view,extra={})=>{
   await page.evaluate(({view,extra})=>{const u=new URL(location.href);u.pathname=view==="admin"?"/admin":"/";u.search="";if(view!=="home")u.searchParams.set("view",view);for(const [key,value]of Object.entries(extra))u.searchParams.set(key,value);history.pushState({},"",u);dispatchEvent(new PopStateEvent("popstate"));},{view,extra});
   await page.waitForFunction(view=>document.querySelector('.ct-site-shell')?.dataset.ctView===view,view);
   await page.locator("#ct-page-content h1").first().waitFor({state:"visible"});
  };
  for(const theme of ["dark","light","midnight","gold"]){
   await page.evaluate(async theme=>{const p=await import('/src/utils/uiPreferences.js');const prefs={...p.DEFAULT_UI_PREFERENCES,theme,motion:"reduce",...(theme==="light"?{textSize:"xlarge",contrast:"high"}:{})};p.saveUIPreferences(prefs);p.applyUIPreferences(prefs);},theme);
   for(const view of ["home","library","labs","journeys","soc","operations","certificates","joint-certificate","verify-certificate","pro","verified-soc","settings","auth","admin"]){
    await navigate(view);
    assert.equal(await page.locator('.ct-home-navbar').count(),1,view+' has one shared navigation');
    assert.equal(await page.locator('.ct-app-dock').count(),1,view+' has one persistent app dock');
    assert.equal(await page.locator('.ct-quick-dock').count(),0,view+' has no competing shortcut disclosure');
    assert.equal(await page.locator('main').count(),1,view+' keeps one main landmark');
    assert.equal(await page.locator('.ct-site-footer').count(),1,view+' keeps one shared footer');
    assert.equal(await page.locator('.library-footer').count(),0,view+' has no duplicated library footer');
    const layout = await page.evaluate(() => ({overflow:document.documentElement.scrollWidth>innerWidth, width:innerWidth, scrollWidth:document.documentElement.scrollWidth, elements:[...document.querySelectorAll('#ct-page-content *')].filter(el=>{const r=el.getBoundingClientRect();return r.width&& (r.left < -1 || r.right > innerWidth+1);}).slice(0,8).map(el=>({tag:el.tagName,cls:el.className,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right}))}));
    assert.equal(layout.overflow,false,view+' fits '+width+'px '+theme+' '+JSON.stringify(layout));
    if(view==="journeys" && width<=390){
     // Exercise expanded and collapsed cards inside the full application shell
     // (#76), including the high-contrast, extra-large-text theme.
     const cards=page.locator("details.ct-suite-card");
     assert.equal(await cards.count(),4);
     const first=cards.first(),second=cards.nth(1);
     const measure=async(label)=>{
      const size=await page.evaluate(()=>{
       const root=document.documentElement;
       const visibleControls=[...document.querySelectorAll(".ct-suite-card summary, .ct-suite-card[open] a")];
       const outside=visibleControls.flatMap(el=>[...el.getClientRects()].filter(r=>r.width>0&&(r.left<-1||r.right>innerWidth+1)).map(r=>({tag:el.tagName,left:r.left,right:r.right})));
       return {innerWidth,clientWidth:root.clientWidth,scrollWidth:root.scrollWidth,bodyScrollWidth:document.body.scrollWidth,outside};
      });
      assert.equal(size.scrollWidth<=size.innerWidth,true,label+" document "+JSON.stringify(size));
      assert.equal(size.bodyScrollWidth<=size.innerWidth,true,label+" body "+JSON.stringify(size));
      assert.deepEqual(size.outside,[],label+" visible controls");
      console.log("PASS full-page journeys "+width+"px "+theme+" "+label+" "+JSON.stringify(size));
     };
     assert.equal(await first.evaluate(node=>node.open),true);
     await measure("first-open");
     await first.locator("summary").click();
     assert.equal(await first.evaluate(node=>node.open),false);
     await measure("first-collapsed");
     await second.locator("summary").click();
     assert.equal(await second.evaluate(node=>node.open),true);
     await measure("second-open");
     await second.locator("summary").click();
     await first.locator("summary").click();
     assert.equal(await second.evaluate(node=>node.open),false);
     assert.equal(await first.evaluate(node=>node.open),true);
     await measure("restored");
    }
    if([390,1440].includes(width)&&theme==="dark"&&["home","library","journeys","settings","auth"].includes(view))await page.screenshot({path:artifacts+'/'+view+'-'+width+'.png',fullPage:true});
    if(width===390&&theme==="light"&&["library","settings"].includes(view))await page.screenshot({path:artifacts+'/'+view+'-light-'+width+'.png',fullPage:true});
   }
  }
  await navigate('soc');
  assert.equal(await page.locator('.soc-ops').count(),0,'guided shifts remain separate');
  await page.getByRole('button',{name:'انتقل إلى مركز العمليات الأمنية الديناميكي ←',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.ct-site-shell')?.dataset.ctView==='operations');
  const ops=page.locator('.soc-ops');
  await ops.getByRole('button',{name:'دخول مركز العمليات',exact:true}).click();
  assert.equal(await ops.getByTestId('ops-arrived').textContent(),'2');
  assert.equal(await ops.getByRole('button',{name:'تسليم المناوبة',exact:true}).isDisabled(),true);
  for(const [id,priority,response] of [['OPS-01','عالية','إلغاء الجلسات المشبوهة'],['OPS-03','حرجة','عزل محطة العمل'],['OPS-02','منخفضة','إغلاق كتنبيه مشروع'],['OPS-04','متوسطة','تصعيد لمراجعة الصلاحيات']]){
    await ops.locator('.soc-alert').filter({hasText:id}).click();
    await ops.getByRole('checkbox').nth(0).check();
    await ops.getByRole('checkbox').nth(1).check();
    await ops.getByRole('button',{name:priority,exact:true}).click();
    await ops.getByRole('button',{name:response,exact:true}).click();
  }
  assert.equal(await ops.getByTestId('ops-arrived').textContent(),'4');
  await ops.locator('#ops-filter').selectOption('pending');
  assert.equal(await ops.locator('.soc-alert').count(),0);
  await ops.getByRole('button',{name:'تسليم المناوبة',exact:true}).click();
  assert.match(await ops.getByTestId('ops-score').textContent(),/100\/100/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'active SOC workbench fits '+width+'px');
  await page.screenshot({path:artifacts+'/soc-operations-'+width+'.png',fullPage:true});
  // Exercise each simulator, rather than only checking its unopened card.
  await navigate('pro');
  assert.equal(await page.locator('.suite-elite-disabled').isDisabled(),true);
  assert.match(await page.locator('#suite-pro-price').textContent(),/4\.99/);
  assert.match(await page.locator('#suite-elite-price').textContent(),/12\.99/);
  await page.locator('.suite-price-picker input').nth(1).check();
  assert.match(await page.locator('#suite-pro-price').textContent(),/39\.00/);
  assert.match(await page.locator('#suite-elite-price').textContent(),/غير محدد/);
  await page.locator('.suite-price-picker input').first().check();
  assert.match(await page.locator('#suite-pro-price').textContent(),/4\.99/);
  assert.equal(await page.locator('section[aria-labelledby="suite-ir-title"]').count(),0,'subscription does not embed free training');
  await page.getByRole('button',{name:'فتح مكتبة المختبرات',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.ct-site-shell')?.dataset.ctView==='labs');
  await page.locator('[data-lab="incident-response"]').click();
  const ir=page.locator('section[aria-labelledby="suite-ir-title"]');
  await ir.getByRole('button',{name:'تشغيل المحاكاة',exact:true}).click();
  await ir.locator('#ir-command').fill('inspect alerts');await ir.getByRole('button',{name:'تنفيذ',exact:true}).click();
  assert.match(await ir.locator('.suite-ir-console').textContent(),/EDR-701/);
  for(const cmd of ['isolate ws-17','revoke analyst-17','capture ws-17','recover ws-17']){
    await ir.locator('#ir-command').fill(cmd);await ir.getByRole('button',{name:'تنفيذ',exact:true}).click();
  }
  await ir.getByText(/نتيجة تدريبية محلية: 99\/100/).waitFor();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('[data-lab="siem"]').click();
  const siem=page.locator('section[aria-labelledby="suite-siem-title"]');
  await siem.getByRole('button',{name:'فتح محطة SIEM',exact:true}).click();
  await siem.locator('#siem-query').fill('host=ws-17');await siem.getByRole('button',{name:'بحث',exact:true}).click();
  assert.equal(await siem.locator('.suite-siem-events input').count(),6);
  for(const id of ['E02','E03','E04','E06','E07','E09'])await siem.locator('.suite-siem-events li').filter({hasText:id}).getByRole('checkbox').check();
  await siem.getByRole('button',{name:'تقييم الربط',exact:true}).click();
  await siem.getByText(/نتيجة محلية: 100\/100/).waitFor();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('[data-lab="forensics"]').click();
  const df=page.locator('section[aria-labelledby="forensics-title"]');
  await df.getByRole('button',{name:'فتح مختبر الأدلة',exact:true}).click();
  await df.getByRole('button',{name:'محاكاة نسخة عُدّلت أثناء الجمع',exact:true}).click();
  await df.getByRole('button',{name:'تحقق من سلامة النسخة',exact:true}).click();
  await df.getByText('عدم تطابق',{exact:true}).waitFor();
  assert.equal(await df.getByRole('button',{name:'إضافة إلى الخط الزمني',exact:true}).isDisabled(),true);
  await df.getByRole('button',{name:'استبعاد النسخة وإعادة الجمع',exact:true}).click();
  for(const id of ['F01','F02','F04','F05','F06']){
    await df.locator('#forensic-artifact').selectOption(id);
    await df.getByRole('button',{name:'إنشاء نسخة قراءة فقط',exact:true}).click();
    await df.getByRole('button',{name:'تحقق من سلامة النسخة',exact:true}).click();
    await df.getByRole('button',{name:'إضافة إلى الخط الزمني',exact:true}).click();
  }
  await df.getByRole('button',{name:'تقييم التحقيق',exact:true}).click();
  await df.getByText(/نتيجة محلية: 100\/100/).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'opened simulators fit '+width+'px');
  await page.screenshot({path:artifacts+'/simulators-'+width+'.png',fullPage:true});
  await navigate('joint-certificate');
  // Fallback Arabic font metrics must not push long action text outside a
  // narrow page. The approved artwork retains its independent fixed geometry.
  await page.locator('.joint-preview-actions button').evaluateAll(buttons => buttons.forEach(button => {button.style.fontFamily='DejaVu Sans, sans-serif';}));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'certificate actions wrap with fallback fonts');
  assert.equal(await page.locator('.joint-folio').evaluate(node => node.offsetWidth), 1120, 'approved certificate geometry remains fixed');
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('.ct-home-navbar').isVisible(), false, 'shared navigation stays out of certificate printing');
  assert.equal(await page.locator('.ct-site-footer').isVisible(), false, 'shared footer stays out of certificate printing');
  await page.emulateMedia({media:'screen'});
  await navigate('home');
  await page.locator('.ct-more>summary').click();
  await page.getByRole('button',{name:'الدليل التفاعلي للمستخدم الجديد',exact:true}).click();
  await page.locator('#ct-tour-heading').waitFor({state:'visible'});
  await page.getByRole('button',{name:/تخطي الجولة/}).click();
  await page.locator('.ct-site-shell[data-ct-view=home]').waitFor({state:'visible'});
  const dock = page.locator('.ct-app-dock');
  assert.equal(await dock.getByRole('button').count(),5,'four persistent destinations and raised search');
  const opener=dock.locator('[data-dock-view="search"]');
  await opener.focus(); await page.keyboard.press('Enter');
  await page.locator('.ct-search-dialog[open]').waitFor({state:'visible'});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'modal search fits large text');
  await page.keyboard.press('Escape');
  await page.locator('.ct-search-dialog').waitFor({state:'hidden'});
  assert.equal(await opener.evaluate(node => node === document.activeElement), true, 'Escape restores the search opener');
  // Actual navigation controls exercise the centralized callbacks, including
  // the formerly missing settings and journeys actions from the library.
  await navigate('library');
  await page.locator('.ct-more>summary').click();await page.getByRole('button',{name:'إعدادات العرض',exact:true}).click();
  await page.locator('.ct-studio-preview').waitFor({state:'visible'});
  await page.getByRole('button',{name:/وضع التركيز/}).click();
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.ctTheme),'midnight');
  await page.getByRole('button',{name:/قراءة مريحة/}).click();
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.ctTheme),'light');
  await page.reload({waitUntil:'domcontentloaded'});await page.locator('.ct-studio-preview').waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.ctTheme),'light');
  await page.locator('.ct-more>summary').click();await page.getByRole('button',{name:'المسارات المشتركة',exact:true}).click();
  await page.locator('#ct-suite-title').waitFor({state:'visible'});
  const panel=page.locator('details.ct-suite-card').nth(1);await panel.locator('summary').focus();await page.keyboard.press('Enter');assert.equal(await panel.evaluate(el=>el.open),true);
  await navigate('library');await page.evaluate(()=>window.__pagePresentation.setUser('presentation-a'));
  await page.waitForFunction(()=>document.querySelector('[data-testid="completed-count"]')?.textContent.trim().startsWith('1'));
  await page.evaluate(()=>window.__pagePresentation.setUser('presentation-b'));
  await page.waitForFunction(()=>document.querySelector('[data-testid="completed-count"]')?.textContent.trim().startsWith('2'));
  await page.evaluate(()=>window.__pagePresentation.setUser(null));
  await page.waitForFunction(()=>document.querySelector('[data-testid="completed-count"]')?.textContent.trim().startsWith('0'));
  await navigate('investigation',{case:'INC-0417'});
  assert.equal(await page.locator('.ct-home-navbar').count(),0,'focus mode leaves case tools in control');
  assert.equal(await page.locator('.ct-app-dock').count(),0,'focus mode hides the permanent dock');
  await page.getByRole('button',{name:/ابدأ التحليل/}).click();await page.locator('.inv-options').waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'evidence fits expanded text');
  await page.locator('.inv-back').click();await page.locator('.ct-home-navbar').waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>localStorage.getItem('presentation-private-draft')),'PRIVATE_KEEP_EXACTLY');
  assert.deepEqual(await page.evaluate(()=>window.__pagePresentation.calls()),[],'no authentication submissions in display checks');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[],'all services remain local');
  report.push({width,themes:['dark','light','midnight','gold'],routes:12,ownerIsolation:true,settingsPersistence:true,errors,external});
  console.log('PASS professional pages '+width+'px: 12 routes × 4 themes, shared navigation, settings, focus investigation and owner boundaries');
  await context.close();
 }
 await writeFile(artifacts+'/results.json',JSON.stringify(report,null,2));
}catch(error){if(activePage&&!activePage.isClosed())await activePage.screenshot({path:artifacts+'/failure.png',fullPage:true}).catch(()=>{});throw error;}
finally{if(browser)await browser.close();await server.close();}
