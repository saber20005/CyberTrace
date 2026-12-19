import {createInvestigation,independentQuestion} from "./terminal-engine.mjs";
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),scenario=["network","forensics","web"].includes(params.get("scenario"))?params.get("scenario"):"auth",network=scenario==="network",exam=params.get("exam")==="1",guided=!exam&&scenario==="auth"&&params.get("guided")==="1",engine=createInvestigation({independent:!guided,scenario,exam}),output=$("output"),input=$("command"),form=$("command-form");
let history=[],cursor=0;
const report=$("findings-form"),findings=$("findings"),status=$("findings-status"),nextCase=$("next-case");
const question=document.querySelector("header p");question.id="investigation-question";
if(!guided){input.setAttribute("aria-describedby","investigation-question");findings.setAttribute("aria-describedby","investigation-question");}
report.hidden=guided; $("steps").hidden=!guided; $("guided-help").hidden=!guided; document.querySelector(".shortcuts").hidden=!guided;
const checkFacts=!guided&&!exam&&scenario==="auth",factFields=$("fact-fields"),factCount=$("fact-count"),factTime=$("fact-time"),factContext=$("fact-context"),factInputs=[factCount,factTime,factContext];
factFields.hidden=!checkFacts;
if(checkFacts){document.querySelector("header h1").textContent="تحقيق في تنبيه تسجيل دخول";$("report-note").textContent="تحقّق من الحقائق بعد إكمال الحالتين. تقييم الاستنتاج للمراجعة الذاتية فقط، دون درجات معتمدة.";}
function clearFacts(){for(const input of factInputs)input.value="";}
let lastIndex=0;
if(network){document.querySelector("header h1").textContent="طرفية التحقيق في الشبكة";document.querySelector("header p").textContent="اربط سجلات الشبكة والتغييرات والجهاز في تقرير مستقل.";document.querySelector("footer a").href="https://blackboxlab.dev/training-kit/browser-terminal/?scenario=network";}
if(scenario==="forensics"||scenario==="web"){
 document.querySelector("header h1").textContent=scenario==="forensics"?"تحقيق سلامة الأدلة الرقمية":"تحقيق التحكم في الوصول";
 document.querySelector("header p").textContent="افحص الملفات المتاحة ثم وثّق استنتاجك وحدوده. أدرج أرقام الأدلة التي قرأتها بين قوسين مربعين، دون إجابات جاهزة.";
 findings.placeholder="اكتب تسلسل الأحداث والأدلة واستنتاجك وحدود الثقة والإجراء المقترح. أدرج مرجعًا مفحوصًا لكل مصدر بصيغة [رقم].";
 document.querySelector("footer a").href="https://blackboxlab.dev/training-kit/browser-terminal/?scenario="+(scenario==="forensics"?"linux":"web");
}
if(exam){
 document.querySelector("header h1").textContent+=" · امتحان تدريبي";
 $("report-note").textContent="افحص جميع السجلات كاملة واذكر مرجعًا مفحوصًا لكل مصدر. لا يظهر الحل النموذجي في الواجهة ولا تُمنح درجة آلية.";
 findings.placeholder="أدرج أرقام الأسطر بين قوسين مربعين، مثل [1]، مع الاستنتاج وحدوده والإجراء المقترح.";
 const link=document.querySelector("footer a"),target=new URL(link.href);target.searchParams.set("exam","1");link.href=target.href;
}
function write(text,command=false){if(!text)return;const el=document.createElement("div");el.className=command?"entry command-entry":"entry";el.textContent=text;output.append(el);while(output.childElementCount>120)output.firstElementChild.remove();output.scrollTop=output.scrollHeight;}
function render(s){$("progress").max=s.total;$("progress").value=s.completed;$("case-label").textContent=s.done?"المهمة مكتملة":"الحالة "+(s.index+1)+" من "+s.total;$("prompt").textContent="analyst@ct:case-"+(s.index+1)+" $";
if(!guided){if(!s.done)question.textContent=independentQuestion(scenario,s.index,exam);if(s.index!==lastIndex||!s.completed&&!s.submitted&&(findings.disabled||findings.readOnly)){findings.value="";status.textContent="";clearFacts();}if(checkFacts){$("fact-context-label").textContent=s.index===0?"ما معرف سجل التغيير المعتمد؟":"ما معرف الجلسة المرتبطة بالتغيير الحساس؟";for(const input of factInputs)input.disabled=s.submitted||s.done;}lastIndex=s.index;findings.disabled=!exam&&(s.submitted||s.done);findings.readOnly=exam&&(s.submitted||s.done);report.querySelector("[type=submit]").hidden=s.submitted||s.done;nextCase.hidden=!s.submitted||s.done;nextCase.textContent=s.index+1===s.total?(exam?"عرض تقرير التسليم":"عرض التقرير والمراجعة"):"انتقل إلى الحالة التالية";$("instruction").textContent=s.done?"اكتمل تسليم التقارير محليًا.":s.submitted?"يمكنك متابعة الحالة التالية.":"افحص الأدلة ثم اكتب تقريرك دون إجابات مقترحة.";$("done").hidden=!s.done;return;}
const steps=[s.seen.some(i=>i<3),s.seen.includes(3),s.selected>=0,s.hasSupports&&s.hasLimits,!!s.decision,s.submitted];
const next=steps.indexOf(false);const instructions=["ابدأ بـ ls ثم اقرأ سجل المصادقة.","افحص سجل السياق أيضًا.","ثبّت دليلًا باستخدام evidence ورقم السطر.","اكتب ملاحظتي supports و limits.","سجّل قرارك الأولي باستخدام decide.","سلّم باستخدام submit."];
document.querySelectorAll("#steps li").forEach((li,i)=>{li.dataset.complete=String(steps[i]);if(i===next&&!s.done)li.setAttribute("aria-current","step");else li.removeAttribute("aria-current");});
$("instruction").textContent=s.done?"اكتب report لعرض التقرير.":s.submitted?"اقرأ التفسير، ثم اكتب next.":instructions[next]||"تابع المهمة.";$("done").hidden=!s.done;}
report.addEventListener("submit",event=>{event.preventDefault();if(guided)return;const s=engine.submitFindings(findings.value,{count:factCount.value,time:factTime.value,context:factContext.value});status.textContent=s.output;render(s);});
nextCase.addEventListener("click",()=>{run("next");if(engine.state().done){write(engine.run("report").output);}});
function run(raw){if(!raw.trim())return;const command=raw.trim();if(command==="reset"){if((findings.value.trim()||factInputs.some(input=>input.value.trim())||engine.state().completed>0||engine.state().seen.length>0)&&!window.confirm("إعادة التحقيق ومسح التقرير والتقدم المحلي؟"))return;history=[];cursor=0;findings.value="";status.textContent="";clearFacts();}else{history.push(command);if(history.length>60)history.shift();cursor=history.length;}write($("prompt").textContent+" "+command,true);const s=engine.run(command);if(s.clear)output.replaceChildren();write(s.output);render(s);input.value="";}
form.addEventListener("submit",e=>{e.preventDefault();run(input.value);input.focus();});
document.querySelectorAll("[data-run]").forEach(b=>b.addEventListener("click",()=>{run(b.dataset.run);input.focus();}));
document.querySelectorAll("[data-fill]").forEach(b=>b.addEventListener("click",()=>{input.value=b.dataset.fill;input.focus();}));
input.addEventListener("keydown",e=>{if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();cursor=Math.max(0,Math.min(history.length,cursor+(e.key==="ArrowUp"?-1:1)));input.value=history[cursor]||"";}});
$("reset").addEventListener("click",()=>run("reset"));
write("CyberTrace SOC training shell — simulated / read-only");const s=engine.run("brief");write(s.output);render(s);form.querySelector("button").disabled=false;
