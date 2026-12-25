import {useState} from 'react';
import {createEvidenceConsole,assessEvidence,exportEvidenceAnswers} from '../data/jointMissionEvidence.mjs';
import {JOINT_MISSION} from '../data/jointMissionContract.mjs';
import './JointMissionEvidence.css';

function EvidenceExercise(){
 const [shell,setShell]=useState(()=>createEvidenceConsole());
 const [command,setCommand]=useState('');
 const [output,setOutput]=useState('اكتب help لعرض الأوامر المتاحة.');
 const [state,setState]=useState(()=>shell.snapshot());
 const [note,setNote]=useState('');
 const [result,setResult]=useState(null);
 function execute(event){event.preventDefault();const r=shell.run(command);setOutput(r.output);setState(shell.snapshot());setCommand('');if(r.changed)setResult(null);}
 function reset(){const fresh=createEvidenceConsole();setShell(fresh);setState(fresh.snapshot());setCommand('');setOutput('اكتب help لعرض الأوامر المتاحة.');setNote('');setResult(null);}
 return <div className="ct-jm-body">
  <p>حقق في سجلات اصطناعية تاريخية PT-002 / INC-0417 من خدمتي المصادقة والملفات. لا تتصل بأي مضيف ولا تمثل السجلات ناتج مختبرك.</p>
  <h3>1. طرفية التحقيق</h3>
  <p>ابحث عن السجلات، اجمع المعرّفات التي تدعم فرضيتك، ورتّبها زمنيًا باستخدام الأوامر. استخدم help للتعرف على الصيغة.</p>
  <form className="ct-jm-field" onSubmit={execute}><label className="ct-jm-field">أمر التحقيق<input id="jm-evidence-command" dir="ltr" value={command} maxLength={256} autoComplete="off" spellCheck={false} required onChange={e=>setCommand(e.target.value)}/></label><button type="submit">تنفيذ أمر التحقيق</button></form>
  <pre id="jm-evidence-output" className="ct-jm-console" role="log" aria-live="polite" dir="ltr">{output}</pre>
  <p id="jm-evidence-status" aria-live="polite">الأدلة: <bdi>{state.selection.join(' ')||'—'}</bdi> · الخط الزمني: <bdi>{state.timeline.join(' → ')||'—'}</bdi> · درجة اليقين: <bdi>{state.conclusion}</bdi></p>
  <h3>2. اكتب استنتاجك</h3>
  <label className="ct-jm-field">فسّر فرضيتك وحدود الأدلة (20 حرفًا على الأقل؛ مراجعة ذاتية لا تدخل في الدرجة)<textarea value={note} maxLength={1200} rows={4} onChange={e=>{setNote(e.target.value);setResult(null);}}/></label>
  <details><summary>تلميح تدريجي</summary><p>ابدأ بعرض مصادر السجلات، ثم ابحث عن الأحداث المرتبطة.</p><details><summary>تلميح إضافي</summary><p>قارن توقيت المصادقة والتنزيل وفرّق بين ما يثبته السجل وما يبقى فرضية.</p></details></details>
  <div className="ct-jm-controls"><button type="button" disabled={note.trim().length<20} onClick={()=>setResult(assessEvidence(state.selection,state.timeline,state.conclusion))}>راجع الأدلة والتحليل</button><button type="button" onClick={reset}>ابدأ من جديد</button></div>
  {result&&<div role="status" className="ct-jm-result"><strong>مجموع جزئي تدريبي: <bdi>{result.subtotal} / 50</bdi></strong><p>الأدلة: {result.evidence}/25 · التحليل: {result.analysis}/25</p><p>{result.complete?'اكتملت جميع معايير مراجعة الأدلة والتسلسل.':result.essentialComplete?'اجتزت معايير الأدلة الأساسية؛ يمكنك تحسين الدرجة.':'راجع الأدلة الأساسية والتسلسل وحدود الاستنتاج.'} لا تمثل هذه الدرجة اجتياز المهمة الكاملة أو تقييم جودة النص.</p><p>الأدلة الكاملة الناقصة: {result.missing} · {result.chronological?'الترتيب المدخل زمني':'يوجد خطأ في الترتيب'}</p><p>انسخ حزمة الإجابات والصقها في غرفة BLACKBOX المفتوحة في تبويب آخر. لا تحتوي على الملاحظات أو الدرجة أو بيانات الحساب.</p><label className="ct-jm-field">حزمة إجابات التدريب (غير موثّقة)<input id="jm-answer-packet" dir="ltr" readOnly value={exportEvidenceAnswers(state.selection,state.timeline,state.conclusion)} onFocus={e=>e.currentTarget.select()}/></label><a href="https://blackboxlab.dev/training-kit/joint-mission/index.html" target="_blank" rel="noopener noreferrer">فتح غرفة عمليات BLACKBOX (محاولة جديدة)</a></div>}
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
