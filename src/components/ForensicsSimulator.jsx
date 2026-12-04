import {useRef,useState} from 'react';
import {ARTIFACTS,createCase,acquire,verify,discard,appendTimeline,removeTimeline,assessCase} from '../blackbox/forensicsSimulator.js';
export default function ForensicsSimulator(){
 const [started,setStarted]=useState(false),[state,setState]=useState(createCase),[id,setId]=useState('F01'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[result,setResult]=useState(null);
 const locked=useRef(false);
 const artifact=ARTIFACTS.find(a=>a.id===id),copy=state.copies[id];
 function reset(){if(locked.current)return;setState(createCase());setId('F01');setResult(null);setMessage('');setStarted(true);}
 async function run(action){
  if(locked.current)return;
  locked.current=true;setBusy(true);setMessage('');setResult(null);
  try{setState(await action(state));}catch{setMessage('تعذّر تنفيذ العملية. تحقق من حالة الدليل ودعم SHA-256 في المتصفح.');}
  finally{locked.current=false;setBusy(false);}
 }
 return <section className="suite-pro-membership suite-ir" aria-labelledby="forensics-title">
  <span className="suite-pro-kicker">DFIR LAB · معاينة مجانية</span><h2 id="forensics-title">Digital Forensics Simulator</h2>
  <p>استلمت ستة آثار رقمية اصطناعية. احصل على نسخ مطابقة، تحقق من SHA-256، وأعد بناء خمسة أحداث مرتبطة بالحادث بالترتيب الزمني. استبعد نشاط النسخ الاحتياطي الطبيعي.</p>
  {!started?<button type="button" className="suite-ir-action" onClick={reset}>فتح مختبر الأدلة</button>:<>
  <div className="suite-ir-layout">
   <div className="suite-ir-panel"><h3>مخزن الأدلة</h3>
    <label htmlFor="forensic-artifact">اختر الدليل</label><select id="forensic-artifact" className="suite-ir-action" value={id} disabled={busy} onChange={e=>setId(e.target.value)}>{ARTIFACTS.map(a=><option key={a.id} value={a.id}>{a.id} · {a.name}</option>)}</select>
    <p dir="ltr">{artifact.at}</p><pre className="suite-ir-console" dir="ltr">{artifact.content}</pre>
    {!copy?<div className="suite-ir-actions"><button className="suite-ir-action" type="button" disabled={busy} onClick={()=>void run(s=>acquire(s,id,'read-only'))}>إنشاء نسخة قراءة فقط</button><button className="suite-ir-action" type="button" disabled={busy} onClick={()=>void run(s=>acquire(s,id,'altered'))}>محاكاة نسخة عُدّلت أثناء الجمع</button></div>:<>
     <h3>البصمات الرقمية</h3><p>بصمة الأصل</p><code className="suite-forensic-hash" dir="ltr">{copy.originalHash}</code><p>بصمة النسخة</p><code className="suite-forensic-hash" dir="ltr">{copy.copyHash}</code>
     <p role="status">{copy.verified?'مطابقة مؤكدة':copy.originalHash===copy.copyHash?'بانتظار التحقق':'عدم تطابق'}</p>
     <div className="suite-ir-actions"><button type="button" className="suite-ir-action" disabled={busy||copy.verified} onClick={()=>void run(s=>verify(s,id))}>تحقق من سلامة النسخة</button><button type="button" className="suite-ir-action" disabled={busy||!copy.verified||state.timeline.includes(id)} onClick={()=>void run(s=>appendTimeline(s,id))}>إضافة إلى الخط الزمني</button><button type="button" className="suite-ir-action" disabled={busy} onClick={()=>void run(s=>discard(s,id))}>استبعاد النسخة وإعادة الجمع</button></div>
    </>}
   </div>
   <div className="suite-ir-panel"><h3>إعادة بناء الخط الزمني</h3>
    <p>أضف الأدلة وفق ترتيب وقوعها. أزل الحدث الخاطئ ثم أعد إضافته في موقعه الصحيح.</p>
    <ol className="suite-ir-timeline">{state.timeline.map((key,index)=>{const a=ARTIFACTS.find(x=>x.id===key);return <li key={key}><bdi>{a.name} · {a.at.slice(11,19)} UTC</bdi><p>{a.content}</p><button type="button" className="suite-ir-action" disabled={busy||index===0} onClick={()=>void run(s=>{const timeline=[...s.timeline];[timeline[index-1],timeline[index]]=[timeline[index],timeline[index-1]];return {...s,timeline};})}>نقل للأعلى</button> <button type="button" className="suite-ir-action" disabled={busy} onClick={()=>void run(s=>removeTimeline(s,key))}>إزالة</button></li>;})}</ol>
    <button type="button" className="suite-ir-action" disabled={busy||!state.timeline.length} onClick={()=>setResult(assessCase(state))}>تقييم التحقيق</button>
    {result&&<p role="status">نتيجة محلية: {result.score}/100 · الأدلة المرتبطة {result.found}/{result.total} · أحداث غير مرتبطة {result.noise} · {result.ordered?'ترتيب زمني صحيح':'ترتيب زمني خاطئ'} · حالات عدم تطابق مسجلة {result.mismatches}.</p>}
    <h3>سجل سلسلة الحيازة</h3><ol className="suite-ir-timeline">{state.custody.slice(-20).map(e=><li key={e.step}><bdi>{e.step} · {e.id} · {e.action}</bdi></li>)}</ol><p>آخر 20 عملية من {state.custody.length}.</p>
   </div>
  </div>
  <p role="status">{busy?'جارٍ حساب البصمة…':message}</p><button type="button" className="suite-ir-action" disabled={busy} onClick={reset}>إعادة بدء التحقيق</button>
  </>}
  <p>البصمات SHA-256 محسوبة فعليًا لنصوص تدريبية ثابتة، وليست لصور أقراص أو ملفات المستخدم. سلسلة الحيازة والنتائج محلية غير موثقة ولا تمنح شهادات أو XP.</p>
 </section>;
}
