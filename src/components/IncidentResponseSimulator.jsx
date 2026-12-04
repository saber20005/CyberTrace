import {useState} from 'react';
import {COMMANDS,initialIncident,incidentCommand,incidentSummary} from '../blackbox/incidentSimulator.js';
export default function IncidentResponseSimulator(){
 const [state,setState]=useState(initialIncident),[command,setCommand]=useState(''),[started,setStarted]=useState(false);
 const summary=incidentSummary(state);
 const run=cmd=>{setState(s=>incidentCommand(s,cmd));setCommand('');};
 const reset=()=>{setState(initialIncident());setCommand('');setStarted(true);};
 return <section className="suite-pro-membership suite-ir" aria-labelledby="suite-ir-title">
  <span className="suite-pro-kicker">معاينة تدريبية مجانية · بيئة اصطناعية</span>
  <h2 id="suite-ir-title">Incident Response Simulator</h2>
  <p>أنت محلل الاستجابة المناوب. وصل تنبيه عن جهاز عمل وهوية مشبوهة، وبجانبها تنبيه نسخ احتياطي سليم. احمِ الأدلة واحتوِ الحادث دون تعطيل الأعمال. كل قرار تنفيذي يحرك الزمن دقيقة محاكاة واحدة؛ الفحص لا يحركه.</p>
  {!started?<button type="button" className="suite-ir-action" onClick={reset}>تشغيل المحاكاة</button>:<>
   <div className="suite-ir-metrics">
    <article><span>وقت المحاكاة</span><strong>{state.minute}/30 دقيقة</strong></article>
    <article><span>نقاط تعرض إضافية (افتراضية)</span><strong>{state.exposure}</strong></article>
    <article><span>تعطل المالية</span><strong>{state.disruption} دقيقة</strong></article>
    <article><span>الأدلة</span><strong>{summary.evidence==='preserved'?'محفوظة':summary.evidence==='lost'?'مفقودة':'بانتظار الحفظ'}</strong></article>
   </div>
   <div className="suite-ir-layout">
    <div className="suite-ir-panel">
     <h3>خريطة الحادث</h3>
     <p><bdi>WS-17</bdi> · {state.isolated?'معزول':'متصل'}</p>
     <p><bdi>analyst-17</bdi> · {state.revoked?'الجلسة مبطلة':'الجلسة نشطة'}</p>
     <p><bdi>FINANCE-02</bdi> · {state.financeOffline?'متوقف':'متصل'}</p>
     <p role="status">{state.recovered?'اكتملت الاستعادة':summary.contained?'تم الاحتواء':'الحادث غير محتوى'}</p>
     <h3>تنفيذ العمليات</h3>
     <div className="suite-ir-actions">{COMMANDS.map(([cmd,label])=><button type="button" key={cmd} className="suite-ir-action" disabled={(state.recovered||state.minute>=30)&&!cmd.startsWith('inspect ')} onClick={()=>run(cmd)}>{label}<small dir="ltr">{cmd}</small></button>)}</div>
    </div>
    <div className="suite-ir-panel">
     <h3>طرفية المحاكاة</h3>
     <div className="suite-ir-console" role="status">{state.message}</div>
     <form onSubmit={e=>{e.preventDefault();run(command);}}>
      <label htmlFor="ir-command">أمر محدد مسبقًا (لا يوجد Shell حقيقي)</label>
      <div className="suite-ir-input"><input id="ir-command" dir="ltr" value={command} onChange={e=>setCommand(e.target.value)} maxLength={80} placeholder="inspect alerts" autoComplete="off"/><button className="suite-ir-action" type="submit" disabled={!command.trim()}>تنفيذ</button></div>
     </form>
     <h3>الخط الزمني</h3>
     {state.history.length===0?<p>لم تنفذ عمليات استجابة بعد.</p>:<ol className="suite-ir-timeline">{state.history.map(h=><li key={h.minute}><strong>دقيقة {h.minute} · <bdi>{h.command}</bdi></strong><p>{h.message}</p></li>)}</ol>}
    </div>
   </div>
   {(state.recovered||state.minute>=30)&&<div className="suite-ir-panel" role="status"><h3>تقرير المحاكاة</h3><p>نتيجة تدريبية محلية: {summary.score}/100. {summary.contained?'احتواء ناجح.':'احتواء غير مكتمل.'} {state.captured?'حُفظت الأدلة.':'لم تُحفظ الأدلة.'} التعرض الافتراضي: {summary.exposure} نقطة، وتعطل المالية: {summary.disruption} دقيقة.</p><p>هذه نتيجة محاكاة وليست درجة موثقة أو شهادة أو XP.</p></div>}
   <button type="button" className="suite-ir-action" onClick={reset}>إعادة بدء المحاكاة</button>
  </>}
  <p>لا توجد اتصالات أو أوامر على أنظمة حقيقية، ولا حفظ للتقدم أو صلاحيات مدفوعة في هذه المعاينة.</p>
 </section>;
}
