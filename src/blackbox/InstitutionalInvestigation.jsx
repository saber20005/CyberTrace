import {useEffect,useRef,useState} from "react";
import {onAuthStateChanged} from "firebase/auth";
import {auth} from "../firebase";
import {useBlackBox} from "./useBlackBox";
import {institutionalPilotConfigured,readInstitutionalAttempt,submitInstitutionalInvestigation} from "./institutionalBackend";
import {acceptInstitutionalAttempt,joinInstitutionalReports} from "./institutionalContract";
import "./InstitutionalInvestigation.css";

export default function InstitutionalInvestigation(){
 const bridge=useBlackBox();
 const bb=bridge.status.user?.uid||null;
 const [ct,setCt]=useState(()=>auth.currentUser?.uid||null);
 useEffect(()=>onAuthStateChanged(auth,u=>setCt(u?.uid||null)),[]);
 if(!institutionalPilotConfigured)return null;
 if(!bb||!ct)return <section className="ct-institutional"><h2>التحقيق المؤسسي التجريبي</h2><p>سجّل الدخول إلى CyberTrace واربط حساب BLACKBOX المخصص لك قبل بدء التحقيق المؤسسي.</p><button type="button" onClick={bridge.openLink}>ربط BLACKBOX</button></section>;
 return <Investigation key={bb+"|"+ct} bb={bb} ct={ct}/>;
}
function Investigation({bb,ct}){
 const [id,setId]=useState(""),[assignment,setAssignment]=useState(null),[snapshot,setSnapshot]=useState(null);
 const [lines,setLines]=useState([]),[command,setCommand]=useState(""),[report,setReport]=useState(""),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const engine=useRef(null),inFlight=useRef(false);
 function append(text){if(text)setLines(old=>[...old,text].slice(-120));}
 async function perform(fn){if(inFlight.current)return;inFlight.current=true;setBusy(true);try{await fn();}catch{setStatus("لم يؤكد الخادم العملية. تحقق من الهوية والربط وصلاحية المحاولة ثم أعد المحاولة.");}finally{inFlight.current=false;setBusy(false);}}
 function open(e){
  e.preventDefault();
  void perform(async()=>{
   const value=id.trim();
   const a=acceptInstitutionalAttempt(await readInstitutionalAttempt(bb,ct,value));
   if(a.state!=="blackbox_submitted"){setAssignment(a);setStatus("تقرير التحقيق مسجل مسبقًا لدى المركز.");return;}
   const path="/demo/dec23/terminal-engine.mjs";
   const {createInvestigation}=await import(/* @vite-ignore */ path);
   const shell=createInvestigation({independent:true,exam:true,scenario:a.terminalScenario});
   engine.current=shell;
   const state=shell.run("brief");setId(value);setAssignment(a);setSnapshot(state);setLines([state.output]);setStatus("تم التحقق من المحاولة؛ أكمل جميع الحالات ثم وافق على إرسال التقرير.");
  });
 }
 function run(e){
  e.preventDefault();if(!engine.current||!command.trim())return;
  // Reset requires reopening the attempt; never reset a submitted server record.
  if(command.trim()==="reset"){setStatus("إعادة التحقيق غير متاحة في هذه المحاولة.");return;}
  append("analyst@ct $ "+command);
  const s=engine.current.run(command);if(s.clear)setLines(s.output?[s.output]:[]);else append(s.output);
  if(s.index!==snapshot.index)setReport("");
  setSnapshot(s);setCommand("");
 }
 function submitLocal(e){
  e.preventDefault();const s=engine.current.submitFindings(report);setSnapshot(s);setStatus(s.output);
 }
 function advance(){const s=engine.current.run("next");append(s.output);setSnapshot(s);setReport("");}
 function send(){
  void perform(async()=>{
   if(!consent||!engine.current?.state().done)throw Error("not complete");
   const text=joinInstitutionalReports(engine.current.submittedReports());
   const result=acceptInstitutionalAttempt(await submitInstitutionalInvestigation(bb,ct,id,text,true));
   if(!["submitted","graded"].includes(result.state))throw Error("missing server receipt");
   setAssignment(result);setConsent(false);setStatus("حفظ الخادم تقرير CyberTrace تحت المحاولة نفسها. بانتظار التقييم البشري.");
  });
 }
 return <section className="ct-institutional" aria-label="التحقيق المؤسسي">
  <h2>التحقيق المؤسسي — تجربة خاصة</h2>
  <p>محاكاة تدريبية لا تثبت تنفيذ مختبر حقيقي. تُرسل التقارير فقط بموافقتك.</p>
  {!assignment&&<form onSubmit={open}><label htmlFor="ct-pilot-attempt">معرف المحاولة من المركز</label><input id="ct-pilot-attempt" dir="ltr" autoComplete="off" maxLength={80} required value={id} onChange={e=>setId(e.target.value)}/><button disabled={busy}>تحقق من المحاولة</button></form>}
  {assignment&&<p>الموعد النهائي: {new Date(assignment.deadlineMs).toLocaleString("ar-JO")}</p>}
  {assignment?.state==="blackbox_submitted"&&snapshot&&<>
    <p>الحالات المسلّمة: {snapshot.completed} / {snapshot.total}</p>
    {!snapshot.done&&<section aria-labelledby="ct-pilot-mission"><h3 id="ct-pilot-mission">تكليف المحلّل — الحالة {snapshot.index+1}</h3><p>افحص جميع مصادر الأدلة كاملة، ثم اكتب تقريرًا يجيب عن الأسئلة التالية. اذكر رقم سطر مفحوص من كل مصدر وحدود الاستنتاج والإجراء المقترح.</p><ol>{(snapshot.question||"").match(/[^؟]+؟/g)?.map((text,index)=><li key={index}>{text.trim()}</li>)}</ol><p>السجلات المطلوبة: {snapshot.sources?.join("، ")}. الأوامر المتاحة عبر help.</p><p role="status">{snapshot.inspectionReady?"استوفيت شرط فحص المصادر.":"افحص المصادر المطلوبة كاملة."}</p></section>}
    <pre role="log" dir="ltr">{lines.join("\n")}</pre>
    {!snapshot.done&&<form onSubmit={run}><label htmlFor="ct-pilot-command">أمر الطرفية</label><input id="ct-pilot-command" dir="ltr" value={command} maxLength={560} onChange={e=>setCommand(e.target.value)} autoComplete="off"/><button>تنفيذ</button></form>}
    {!snapshot.done&&!snapshot.submitted&&<form onSubmit={submitLocal}><label htmlFor="ct-pilot-report">تقرير الحالة — أجب عن أسئلة التكليف بالترتيب واستشهد بالأسطر المفحوصة بصيغة [رقم]</label><textarea id="ct-pilot-report" rows={6} minLength={30} maxLength={1900} required value={report} onChange={e=>setReport(e.target.value)}/><button>سلّم التقرير محليًا</button></form>}
    {!snapshot.done&&snapshot.submitted&&<button type="button" onClick={advance}>متابعة</button>}
    {snapshot.done&&<><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> أوافق على إرسال نصوص تقاريري إلى المركز للمراجعة البشرية.</label><button type="button" disabled={!consent||busy} onClick={send}>إرسال التقارير المؤسسية</button></>}
  </>}
  {["submitted","graded"].includes(assignment?.state)&&<p>تم استلام التقريرين لدى الخادم؛ لا يُعد ذلك إثباتًا للتنفيذ أو شهادة.</p>}
  <p role="status" aria-live="polite">{status}</p>
 </section>;
}
