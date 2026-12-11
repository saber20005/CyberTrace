import {createInvestigation} from "./terminal-engine.mjs";
const $=id=>document.getElementById(id),engine=createInvestigation(),output=$("output"),input=$("command"),form=$("command-form");
let history=[],cursor=0;
function write(text,command=false){if(!text)return;const el=document.createElement("div");el.className=command?"entry command-entry":"entry";el.textContent=text;output.append(el);while(output.childElementCount>120)output.firstElementChild.remove();output.scrollTop=output.scrollHeight;}
function render(s){$("progress").value=s.completed;$("case-label").textContent=s.done?"المهمة مكتملة":"الحالة "+(s.index+1)+" من 2";$("prompt").textContent="analyst@ct:case-"+(s.index+1)+" $";
const steps=[s.seen.some(i=>i<3),s.seen.includes(3),s.selected>=0,s.hasSupports&&s.hasLimits,!!s.decision,s.submitted];
const next=steps.indexOf(false);const instructions=["ابدأ بـ ls ثم اقرأ سجل المصادقة.","افحص سجل السياق أيضًا.","ثبّت دليلًا باستخدام evidence ورقم السطر.","اكتب ملاحظتي supports و limits.","سجّل قرارك الأولي باستخدام decide.","سلّم باستخدام submit."];
document.querySelectorAll("#steps li").forEach((li,i)=>{li.dataset.complete=String(steps[i]);if(i===next&&!s.done)li.setAttribute("aria-current","step");else li.removeAttribute("aria-current");});
$("instruction").textContent=s.done?"اكتب report لعرض التقرير.":s.submitted?"اقرأ التفسير، ثم اكتب next.":instructions[next]||"تابع المهمة.";$("done").hidden=!s.done;}
function run(raw){if(!raw.trim())return;const command=raw.trim();if(command==="reset"){history=[];cursor=0;}else{history.push(command);if(history.length>60)history.shift();cursor=history.length;}write($("prompt").textContent+" "+command,true);const s=engine.run(command);if(s.clear)output.replaceChildren();write(s.output);render(s);input.value="";}
form.addEventListener("submit",e=>{e.preventDefault();run(input.value);input.focus();});
document.querySelectorAll("[data-run]").forEach(b=>b.addEventListener("click",()=>{run(b.dataset.run);input.focus();}));
document.querySelectorAll("[data-fill]").forEach(b=>b.addEventListener("click",()=>{input.value=b.dataset.fill;input.focus();}));
input.addEventListener("keydown",e=>{if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();cursor=Math.max(0,Math.min(history.length,cursor+(e.key==="ArrowUp"?-1:1)));input.value=history[cursor]||"";}});
$("reset").addEventListener("click",()=>{if(window.confirm("إعادة التحقيق من البداية؟"))run("reset");});
write("CyberTrace SOC training shell — simulated / read-only\nاكتب help لعرض الأوامر.");const s=engine.run("brief");write(s.output);render(s);form.querySelector("button").disabled=false;
