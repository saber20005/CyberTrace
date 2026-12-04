import {useEffect,useRef,useState} from 'react';
import {useBlackBox} from '../blackbox/useBlackBox.js';
import {SOC_IDS} from '../blackbox/suiteTrainingCore.js';
import {suiteTrainingConfigured,beginTraining,submitTraining,readTrainingReport} from '../blackbox/suiteTraining.js';
const titles=['مناوبة التحقيق المتقدم','تحليل حوادث الهوية','تحليل تسرب البيانات'];
const labels={unavailable:'غير متاح', 'not-attempted':'لم يبدأ', 'version-changed':'تحتاج إعادة التقييم',assessed:'تم التقييم'};
function Workspace({uid}){
 const [id,setId]=useState(SOC_IDS[0]),[session,setSession]=useState(null),[answers,setAnswers]=useState({}),[result,setResult]=useState(null),[report,setReport]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const epoch=useRef(0),locked=useRef(false);
 useEffect(()=>{
  const clear=()=>{epoch.current++;locked.current=false;setBusy(false);setSession(null);setAnswers({});setResult(null);setReport(null);setMessage('أعد التحقق قبل المتابعة.');};
  const hide=()=>{if(document.hidden)clear();};
  document.addEventListener('visibilitychange',hide);
  window.addEventListener('offline',clear);window.addEventListener('pagehide',clear);
  return ()=>{epoch.current++;locked.current=false;document.removeEventListener('visibilitychange',hide);window.removeEventListener('offline',clear);window.removeEventListener('pagehide',clear);};
 },[]);
 useEffect(()=>{
  if(!session)return;
  const timer=setTimeout(()=>{epoch.current++;locked.current=false;setBusy(false);setSession(null);setAnswers({});setMessage('انتهت الجلسة؛ ابدأ مناوبة جديدة.');},Math.max(0,session.expiresAtMs-Date.now()));
  return ()=>clearTimeout(timer);
 },[session]);
 async function run(work,apply){
  if(locked.current||!uid||!suiteTrainingConfigured||document.hidden||navigator.onLine===false)return;
  locked.current=true;const token=++epoch.current;setBusy(true);setMessage('');
  try{const value=await work();if(epoch.current===token&&!document.hidden&&navigator.onLine!==false)apply(value);}
  catch{if(epoch.current===token){setSession(null);setAnswers({});setResult(null);setReport(null);setMessage('تعذّر التحقق من الوصول أو الجلسة. لم تُعتمد نتيجة جديدة.');}}
  finally{if(epoch.current===token){locked.current=false;setBusy(false);}}
 }
 function start(){
  setResult(null);setReport(null);
  void run(()=>beginTraining(uid,id),s=>{setAnswers({});setSession(s);});
 }
 function submit(event){
  event.preventDefault();if(!session||session.expiresAtMs<=Date.now())return;
  const responses=session.challenge.tasks.map(t=>({taskId:t.id,answer:answers[t.id]??''}));
  if(responses.some(r=>!r.answer.trim()||r.answer.length>160))return;
  void run(()=>submitTraining(uid,session,responses),r=>{setSession(null);setAnswers({});setResult(r);});
 }
 return <div className="suite-pro-training-body">
  <label>المناوبة <select disabled={busy||Boolean(session)} value={id} onChange={e=>{setId(e.target.value);setResult(null);}}>{SOC_IDS.map((v,i)=><option key={v} value={v}>{titles[i]}</option>)}</select></label>
  {!session&&<button type="button" disabled={busy} onClick={start}>بدء تقييم خادمي</button>}
  {session&&<form onSubmit={submit}>
   <h3>{session.challenge.title}</h3><p>{session.challenge.brief}</p>
   <p>تنتهي الجلسة عند {new Date(session.expiresAtMs).toLocaleTimeString('ar-JO')}</p>
   <div className="suite-training-evidence" dir="ltr">{session.challenge.evidence.map((line,i)=><pre key={i}>{line}</pre>)}</div>
   {session.challenge.tasks.map(t=><label key={t.id}>{t.prompt}<input required maxLength={160} disabled={busy} value={answers[t.id]??''} onChange={e=>setAnswers(prev=>({...prev,[t.id]:e.target.value}))}/></label>)}
   <button type="submit" disabled={busy}>إرسال الإجابات للتقييم</button>
   <button type="button" disabled={busy} onClick={()=>{setSession(null);setAnswers({});}}>ترك الجلسة</button>
  </form>}
  {result&&<p role="status">نتيجة المعرفة الموثقة: {result.score}/100 · أفضل نتيجة: {result.bestScore}/100. ليست شهادة كفاءة عملية.</p>}
  <button type="button" disabled={busy||Boolean(session)} onClick={()=>{setReport(null);void run(()=>readTrainingReport(uid),setReport);}}>عرض تقرير أدائي من الخادم</button>
  {report&&<div><p>المناوبات المُقيّمة: {report.assessedScenarios}/{report.availableScenarios} · متوسط أفضل النتائج: {report.averageBestScore??'غير متاح'}</p>{report.scenarios.map(s=><p key={s.id}>{s.title??s.id} — {labels[s.status]} {s.bestScore===null?'':s.bestScore+'/100'}</p>)}<p>المتوسط للمناوبات المُقيّمة فقط، وليس إثباتًا للكفاءة العملية.</p></div>}
  <p role="status">{busy?'جارٍ التحقق من الخادم…':message}</p>
 </div>;
}
export default function ProTrainingWorkspace(){
 const {status,openLink}=useBlackBox();const uid=status.user?.uid??null;
 return <section className="suite-pro-membership suite-pro-training" aria-labelledby="suite-training-title">
  <span className="suite-pro-kicker">Suite Pro · تدريب متقدم</span><h2 id="suite-training-title">مركز المناوبات والتقارير الموثقة</h2>
  <p>ثلاث مناوبات مخططة بتقييم خادمي، وتقارير مبنية على النتائج الموثقة، لا على نقاط XP. لم يبدأ البيع.</p>
  {!suiteTrainingConfigured?<p role="status">المركز قيد الإعداد والمراجعة. لا يوجد وصول مدفوع الآن.</p>:!uid?<button type="button" onClick={openLink}>ربط حساب BLACKBOX</button>:<Workspace key={uid} uid={uid}/>}
 </section>;
}
