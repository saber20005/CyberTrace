import {cases as authCases,networkCases,extendedCases,validResponse,decisionText} from "./cases.mjs";
import {authenticationFacts,reviewFacts,formatFactReview} from "./fact-review.mjs";
// Question only: no fact values, reference conclusions or grading hints.
export function independentQuestion(scenario,index=0,exam=false){
 if(scenario==="auth"){
   if(exam)return index===0?"ما تسلسل المصادقة وما العلاقة بين الأحداث وسياقها؟ ما حدود استنتاجك وما خطوة التحقق التالية؟":"كيف يرتبط نشاط الحساب اللاحق بجلسة الدخول؟ ما الذي يدعم الاشتباه أو يحد منه وما إجراء التحقق المناسب؟";
   return index===0?"كم محاولة دخول فشلت؟ متى نجح الدخول؟ هل يبرر سجل التغيير النشاط أم يلزم تحقق إضافي؟":"كم محاولة دخول فشلت؟ متى نجح الدخول؟ ما التغيير الحساس المرتبط بالجلسة وما حدود الاستنتاج؟";
 }
 if(scenario==="network")return "أي اتصال يتطلب متابعة؟ كيف تربط استعلامات DNS والتدفقات وسجل التغيير والجهاز؟ وما الذي لا تثبته حركة الشبكة وحدها؟";
 if(scenario==="forensics")return "ما الذي تغيّر في الملف؟ ماذا تدعم مقارنة التجزئة وسلسلة الحيازة، وما حدود الثقة في سلامة الأدلة؟";
 if(scenario==="web")return "أي طلب يتطلب مراجعة صلاحية الوصول؟ ماذا تدعم سجلات المالك وقرار التفويض والتطبيق، وما الذي لا يثبته رمز الاستجابة وحده؟";
 return "ما الحدث الذي يستحق المتابعة؟ وما الأدلة التي تدعمه وحدود استنتاجك؟";
}
export function createInvestigation({independent=false,scenario="auth",exam=false}={}){
  if(exam)independent=true;
  const network=independent&&scenario==="network",extended=independent&&Object.hasOwn(extendedCases,scenario),cases=extended?extendedCases[scenario]:network?networkCases:authCases;
  const checkFacts=independent&&!exam&&scenario==="auth";
  let index=0,seen=new Set(),selected=-1,supports="",limits="",decision="",submitted=false,done=false,reports=[],findings="";
  const resetCase=()=>{seen=new Set();selected=-1;supports="";limits="";decision="";submitted=false;findings="";};
  const files=extended?(scenario==="forensics"?{"metadata.log":[0,1],"audit.log":[2,3],"hashes.log":[4,5],"custody.log":[6,7]}:{"access.log":[0,1,2],"authorization.log":[3,4,5],"application.log":[6],"change.log":[7]}):network?{"dns.log":[0,1,2],"flow.log":[3,4,5],"change.log":[6,7],"endpoint.log":[8,9]}:{"auth.log":[0,1,2],"context.log":[3]};
  const inspectionReady=()=>Object.values(files).every(ids=>(exam||scenario==="auth")?ids.every(i=>seen.has(i)):ids.some(i=>seen.has(i)));
  const state=()=>({index,total:cases.length,completed:reports.length,seen:[...seen],selected,hasSupports:!!supports,hasLimits:!!limits,decision,submitted,done,sources:Object.keys(files),inspectionReady:inspectionReady(),question:independent?independentQuestion(scenario,index,exam):null});
  const result=(output="",clear=false)=>({output,clear,...state()});
  const rows=ids=>ids.map(i=>(i+1)+" | "+cases[index].lines[i][0]).join("\n");
  const brief=()=>cases[index].title+"\n"+(independent?independentQuestion(scenario,index,exam):cases[index].context+"\nتنبيه: فشلان في المصادقة ثم نجاح. افحص السجلين قبل الحكم.");
  const help=independent?"brief — المهمة\nls — الملفات\ncat <file> — قراءة\ngrep <word> <file> — بحث حرفي\nhead [-n N] <file> / tail [-n N] <file> — عرض جزئي\nwc -l <file> — عد الأسطر\nclear — مسح الشاشة":"brief — المهمة\nls — ملفات الأدلة\ncat auth.log / cat context.log — قراءة\ngrep FAILED auth.log — بحث حرفي\ninspect 1 — مراجعة سطر مفحوص\nevidence 1 — تثبيت سطر مفحوص\nnote supports <نص> — ماذا يدعم الدليل؟\nnote limits <نص> — ماذا لا يثبت؟\ndecide <legitimate|suspect|uncertain> — القرار\nsubmit — التسليم والتفسير\nnext — متابعة\nhint — تلميح\nstatus — التقدم\nreport — التقرير النهائي\nclear — مسح الشاشة\nreset — البدء من جديد";
  return {state,submittedReports(){
    // Read-only snapshot of student-authored reports after all cases finish.
    // Never include explanations or claim verified execution.
    if(!independent||!exam||!done)return null;
    return reports.map(r=>r.findings);
  },submitFindings(text,answers){
    if(!independent||done||submitted)return result("الحالة مغلقة.");
    if(!inspectionReady())return result("افحص الأدلة المتاحة في الطرفية قبل التسليم.");
    if(typeof text!=="string"||text.trim().length<30||text.length>2000)return result("اكتب تقريرًا تحليليًا من 30 إلى 2000 محرف.");
    const references=(exam||extended)?[...text.matchAll(/\[([1-9][0-9]?)\]/g)].map(m=>Number(m[1])-1):[];
    if((exam||extended)&&(references.some(i=>!seen.has(i))||!Object.values(files).every(ids=>ids.some(i=>references.includes(i)))))return result("اذكر مرجعًا مفحوصًا واحدًا على الأقل لكل مصدر باستخدام رقم السطر بين قوسين مربعين، مثل [رقم].");
    const facts=checkFacts?reviewFacts(authenticationFacts(index),answers):null;
    if(checkFacts&&!facts)return result("أجب عن الحقائق الثلاث من السجلات قبل التسليم.");
    findings=text.trim();submitted=true;reports.push({findings,explanation:cases[index].explanation,references:[...new Set(references)],facts});
    return result(facts?"تم استلام تقريرك. راجع الحقائق بعد إكمال الحالتين.":"تم استلام تقريرك. لم تُقيّم دقته آليًا.");
  },run(raw){
    if(typeof raw!=="string"||raw.length>560||(/[\r\n]/.test(raw)||raw.includes("\0")))return result("أمر غير صالح.");
    const input=raw.trim();if(!input)return result();
    const m=input.match(/^(\S+)(?:\s+([\s\S]*))?$/),cmd=m[1],arg=(m[2]||"").trim();
    if(independent&&["note","decide","hint","evidence","submit","inspect"].includes(cmd))return result("اكتب تقريرك الخاص في مساحة الإجابة.");
    if(cmd==="note"){
      if(submitted||done)return result("الحالة مغلقة.");
      if(selected<0)return result("ثبّت دليلًا أولًا باستخدام evidence.");
      const n=arg.match(/^(supports|limits)\s+([\s\S]+)$/);
      if(!n||n[2].trim().length<5||n[2].length>500)return result("اكتب note supports أو note limits ثم نصًا من 5 إلى 500 محرف.");
      if(n[1]==="supports")supports=n[2].trim();else limits=n[2].trim();
      decision="";return result("تم تسجيل الملاحظة محليًا.");
    }
    if(/[;&|<>`$\\]/.test(input))return result("لا يدعم المحاكي أوامر النظام أو تركيب الأوامر.");
    if(cmd==="help"&&!arg)return result(help);
    if(cmd==="clear"&&!arg)return result("",true);
    if(cmd==="reset"&&!arg){index=0;done=false;reports=[];resetCase();return result(brief(),true);}
    if(cmd==="status"&&!arg)return result("الحالات المسلمة: "+reports.length+"/"+cases.length+"\nالدليل: "+(selected<0?"غير مثبت":selected+1)+"\nالملاحظات: "+(Number(!!supports)+Number(!!limits))+"/2\nالقرار: "+(decision||"لم يحدد"));
    if(cmd==="report"&&!arg){
      if(!done)return result("التقرير متاح بعد تسليم جميع الحالات واستخدام next.");
      return result("أكملت الرحلة التدريبية.\n"+reports.map((r,i)=>independent?"الحالة "+(i+1)+"\n"+r.findings+(r.references?.length?"\nتم التحقق محليًا من وجود مراجع مفحوصة لكل مصدر؛ لا يُقيّم ذلك صحة الاستنتاج.":"")+(exam?"\nامتحان تدريبي: مراجعة بشرية مطلوبة.":(r.facts?"\nفحص حقائق السجل:\n"+formatFactReview(r.facts):"")+"\nمرجع للمراجعة الذاتية بعد التسليم:\n"+r.explanation):"الحالة "+(i+1)+" | "+r.decision+"\nالدليل: "+r.line+"\nيدعم: "+r.supports+"\nلا يثبت: "+r.limits+"\n"+r.explanation).join("\n\n")+"\nإكمال محلي وليس إثبات إتقان.");
    }
    if(done)return result("الرحلة مكتملة. استخدم report أو reset.");
    if(cmd==="brief"&&!arg)return result(brief());
    if(cmd==="next"&&!arg){if(!submitted)return result("سلّم الحالة الحالية أولًا.");if(index+1===cases.length){done=true;return result("أكملت الرحلة التدريبية. استخدم report.");}index++;resetCase();return result(brief());}
    if(submitted)return result("تم التسليم. استخدم next.");
    if(cmd==="ls"&&!arg)return result(Object.keys(files).join("\n"));
    if(cmd==="cat"&&Object.hasOwn(files,arg)){files[arg].forEach(i=>seen.add(i));return result(rows(files[arg]));}
    if(independent&&["head","tail","wc"].includes(cmd)){
      const p=arg.split(/\s+/);let file,n=10;
      if(cmd==="wc"){if(p.length!==2||p[0]!=="-l")return result("الاستخدام: wc -l <file>");file=p[1];}
      else if(p.length===1)file=p[0];
      else if(p.length===3&&p[0]==="-n"&&/^[1-9][0-9]?$/.test(p[1])){n=Number(p[1]);file=p[2];}
      else return result("الاستخدام: "+cmd+" [-n N] <file>");
      if(!Object.hasOwn(files,file))return result("الملف غير موجود.");
      const ids=files[file];if(cmd==="wc")return result(String(ids.length));
      const visible=cmd==="head"?ids.slice(0,n):ids.slice(-n);visible.forEach(i=>seen.add(i));return result(rows(visible));
    }
    if(cmd==="grep"){
      const p=arg.split(/\s+/);if(p.length!==2||!p[0]||!Object.hasOwn(files,p[1]))return result(independent?"الاستخدام: grep <word> <file>":"الاستخدام: grep FAILED auth.log");
      const ids=files[p[1]].filter(i=>cases[index].lines[i][0].includes(p[0]));ids.forEach(i=>seen.add(i));return result(ids.length?rows(ids):"لا توجد أسطر مطابقة.");
    }
    if(cmd==="inspect"||cmd==="evidence"){
      if(!/^[1-4]$/.test(arg))return result("رقم الدليل من 1 إلى 4.");const i=Number(arg)-1;if(!seen.has(i))return result("اقرأ السجل أولًا.");
      if(cmd==="inspect")return result(rows([i]));
      if(selected!==i){selected=i;supports="";limits="";decision="";}return result("تم تثبيت الدليل: "+rows([i]));
    }
    if(cmd==="decide"){
      if(!["legitimate","suspect","uncertain"].includes(arg))return result("اكتب decide legitimate أو suspect أو uncertain.");
      if(selected<0||!supports||!limits)return result("ثبّت الدليل وسجّل الملاحظتين أولًا.");decision=arg;return result("تم تسجيل القرار الأولي. استخدم submit.");
    }
    if(cmd==="hint"&&!arg)return result(cases[index].hint);
    if(cmd==="submit"&&!arg){
      if(!seen.has(3)||![0,1,2].some(i=>seen.has(i)))return result("افحص سجل المصادقة والسياق أولًا.");
      if(!validResponse(index,selected,supports,limits,decision))return result("يلزم دليل وملاحظتان وقرار قبل التسليم.");
      submitted=true;const item=cases[index];reports.push({line:item.lines[selected][0],supports,limits,decision,explanation:item.explanation});
      return result("تم التسليم.\nحدود الدليل: "+item.lines[selected][1]+"\n"+item.explanation+"\n"+decisionText(index,decision)+"\nلم تُقيّم الملاحظات النصية آليًا. استخدم next.");
    }
    return result("أمر غير مدعوم أو صيغة غير صحيحة. استخدم help.");
  }};
}
