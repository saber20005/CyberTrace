import {useState} from 'react';
import {EVIDENCE_EVENTS,assessEvidence,exportEvidenceAnswers} from '../data/jointMissionEvidence.mjs';
import {JOINT_MISSION} from '../data/jointMissionContract.mjs';
import './JointMissionEvidence.css';

function EvidenceExercise(){
 const [selected,setSelected]=useState([]);
 const [timeline,setTimeline]=useState([]);
 const [conclusion,setConclusion]=useState('undetermined');
 const [note,setNote]=useState('');
 const [result,setResult]=useState(null);
 const clearResult=()=>setResult(null);
 const presented=['E04','E07','E02','E06','E01','E05','E03'].map(id=>EVIDENCE_EVENTS.find(event=>event.id===id));
 const toggle=id=>{
  setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  setTimeline(old=>old.filter(x=>x!==id));clearResult();
 };
 const reset=()=>{setSelected([]);setTimeline([]);setConclusion('undetermined');setNote('');clearResult();};
 return <div className="ct-jm-body">
  <p>هذه سجلات حادثة اصطناعية تاريخية PT-002 / INC-0417، وليست نتيجة تشغيل مختبرك. لا تتصل بأي مضيف.</p>
  <h3>1. اجمع الأدلة</h3>
  <p>حدّد الأحداث التي تساعد على تفسير تسجيل الدخول والتنزيل. اقرأ السجل قبل اختياره.</p>
  <div className="ct-jm-events">{presented.map(event=><label key={event.id} className="ct-jm-event"><input type="checkbox" checked={selected.includes(event.id)} onChange={()=>toggle(event.id)}/><span><bdi>{event.id} · {event.time}</bdi><code dir="ltr">{event.source} · {event.action} · {event.detail}</code></span></label>)}</div>
  <h3>2. رتّب الأدلة زمنيًا</h3>
  <p>أضف الأحداث المختارة حسب تسلسلها. يمكنك إزالة آخر حدث أو مسح الترتيب وإعادته.</p>
  <div className="ct-jm-controls">{selected.filter(id=>!timeline.includes(id)).map(id=><button type="button" key={id} onClick={()=>{setTimeline(old=>[...old,id]);clearResult();}}>أضف <bdi>{id}</bdi></button>)}</div>
  <p aria-live="polite" className="ct-jm-order" dir="ltr">{timeline.join(' → ')||'—'}</p>
  <div className="ct-jm-controls"><button type="button" disabled={!timeline.length} onClick={()=>{setTimeline(old=>old.slice(0,-1));clearResult();}}>إزالة الأخير</button><button type="button" disabled={!timeline.length} onClick={()=>{setTimeline([]);clearResult();}}>مسح الترتيب</button></div>
  <h3>3. اكتب استنتاجك</h3>
  <label className="ct-jm-field">درجة اليقين<select value={conclusion} onChange={e=>{setConclusion(e.target.value);clearResult();}}><option value="undetermined">غير محدد</option><option value="suspected">اشتباه في استيلاء على حساب</option><option value="confirmed">اختراق مؤكد ونقل خارجي مثبت</option><option value="benign">نشاط اعتيادي</option></select></label>
  <label className="ct-jm-field">فسّر فرضيتك وحدود الأدلة (مراجعة ذاتية، لا تدخل في الدرجة؛ لا تكتب معلومات شخصية)<textarea value={note} maxLength={1200} rows={4} onChange={e=>{setNote(e.target.value);clearResult();}}/></label>
  <details><summary>تلميح تدريجي</summary><p>قارن وقت تسجيل الدخول من الموقعين، وطلبات MFA المتكررة قبل التنزيل.</p><details><summary>تلميح إضافي</summary><p>يثبت السجل تنزيل ملف، لكنه لا يثبت وحده انتقاله إلى جهة خارجية.</p></details></details>
  <div className="ct-jm-controls"><button type="button" disabled={!note.trim()} onClick={()=>setResult(assessEvidence(selected,timeline,conclusion))}>راجع الأدلة والتحليل</button><button type="button" onClick={reset}>ابدأ من جديد</button></div>
  {result&&<div role="status" className="ct-jm-result"><strong>مجموع جزئي تدريبي: <bdi>{result.subtotal} / 50</bdi></strong><p>الأدلة: {result.evidence}/25 · التحليل: {result.analysis}/25</p><p>{result.complete?'اكتملت جميع معايير مراجعة الأدلة والتسلسل.':result.essentialComplete?'اجتزت معايير الأدلة الأساسية؛ يمكنك تحسين الدرجة.':'راجع الأدلة الأساسية والتسلسل وحدود الاستنتاج.'} لا تمثل هذه الدرجة اجتياز المهمة الكاملة.</p><p>الأدلة الكاملة الناقصة: {result.missing} · {result.chronological?'الترتيب المدخل زمني':'يوجد خطأ في الترتيب'}</p><p>لنقل إجابات هذا التمرين إلى غرفة عمليات BLACKBOX المفتوحة في تبويب آخر، انسخ الحزمة أدناه والصقها هناك. لا تحتوي على الملاحظات أو الدرجة أو بيانات الحساب.</p><label className="ct-jm-field">حزمة إجابات التدريب (غير موثّقة)<input id="jm-answer-packet" dir="ltr" readOnly value={exportEvidenceAnswers(selected,timeline,conclusion)} onFocus={e=>e.currentTarget.select()}/></label><a href="https://blackboxlab.dev/training-kit/joint-mission/index.html" target="_blank" rel="noopener noreferrer">فتح غرفة عمليات BLACKBOX (محاولة جديدة)</a></div>}
 </div>;
}
export default function JointMissionEvidence(){
 const [opened,setOpened]=useState(false);
 return <section className="ct-jm" aria-labelledby="ct-jm-title">
  <small>BLACKBOX × CYBERTRACE · {JOINT_MISSION.id}</small><h2 id="ct-jm-title">غرفة الأدلة — عملية الاختراق الصامت</h2>
  <p>معاينة تدريبية محلية للمرحلتين الرابعة والخامسة. لا تحفظ الإجابات أو تمنح نقاطًا أو شهادات، وإغلاق المعاينة يمسح المحاولة.</p>
  <button type="button" aria-expanded={opened} onClick={()=>setOpened(old=>!old)}>{opened?'إغلاق المعاينة ومسح المحاولة':'فتح غرفة الأدلة التجريبية'}</button>
  {opened&&<EvidenceExercise/>}
 </section>;
}
