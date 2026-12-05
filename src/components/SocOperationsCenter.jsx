import {useState} from "react";
import {newOperationsShift,availableIncidents,operationsMetrics,operationsGrade,operationsStep,PRIORITIES,RESPONSES,SHIFT_LIMIT} from "../data/socOperations.js";
const priorities={critical:"حرجة",high:"عالية",medium:"متوسطة",low:"منخفضة"};
const responses={revoke:"إلغاء الجلسات المشبوهة",isolate:"عزل محطة العمل",escalate:"تصعيد لمراجعة الصلاحيات",close:"إغلاق كتنبيه مشروع"};
export default function SocOperationsCenter(){
 const [started,setStarted]=useState(false),[state,setState]=useState(newOperationsShift),[activeId,setActiveId]=useState("OPS-01"),[filter,setFilter]=useState("all"),[message,setMessage]=useState("");
 const incidents=availableIncidents(state),metrics=operationsMetrics(state);
 const active=incidents.find(i=>i.id===activeId)??incidents[0],record=state.records[active.id];
 const queue=incidents.filter(i=>filter==="all"||(filter==="pending"?state.records[i.id].response===null:state.records[i.id].response!==null));
 const expired=state.minute>=SHIFT_LIMIT,locked=expired||state.ended||record.response!==null;
 const dispatch=a=>{const next=operationsStep(state,a);setState(next.state);setMessage(next.message);};
 const reset=()=>{if(started&&!window.confirm("إعادة مركز العمليات من البداية؟ ستُفقد هذه المحاولة المؤقتة فقط."))return;setState(newOperationsShift());setActiveId("OPS-01");setFilter("all");setMessage("");setStarted(true);};
 const grade=state.ended?operationsGrade(state):null;
 return <section className="soc-ops" aria-labelledby="soc-ops-title">
   <span className="soc-eyebrow">CYBERTRACE / OPERATIONS CENTER</span>
   <h2 id="soc-ops-title">مركز العمليات الأمنية</h2>
   <p>مناوبة مستقلة عن المناوبات الحالية: تظهر حوادث جديدة حسب وقت المحاكاة. صنّف الأولوية، ثبّت دليلين مرتبطين، واختر إجراءً دفاعيًا قبل انتهاء مهلة الاستجابة.</p>
   {!started?<button type="button" className="soc-primary" onClick={reset}>دخول مركز العمليات</button>:<>
     <div className="soc-ops-metrics" aria-label="مؤشرات المناوبة">
       <div><span>وقت المحاكاة</span><strong data-testid="ops-minute" dir="ltr">{state.minute}/{SHIFT_LIMIT}</strong></div>
       <div><span>حوادث واردة</span><strong data-testid="ops-arrived">{metrics.visible}</strong></div>
       <div><span>قيد المعالجة</span><strong>{metrics.pending}</strong></div>
       <div><span>تجاوز المهلة</span><strong>{metrics.late}</strong></div>
     </div>
     <p>التصنيف والإجراءات والانتظار تقدّم الوقت دقيقة واحدة؛ تثبيت الأدلة لا يستهلك وقتًا. لا توجد ساعة حقيقية تعمل في الخلفية.</p>
     <div className="soc-ops-grid">
       <div className="soc-ops-panel">
         <h3>طابور الحوادث</h3>
         <label htmlFor="ops-filter">حالة الحادث</label>
         <select id="ops-filter" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">كل الحوادث</option><option value="pending">مفتوحة</option><option value="handled">معالجة</option></select>
         <div className="soc-alerts">{queue.map(i=><button type="button" key={i.id} className={"soc-alert"+(i.id===active.id?" is-selected":"")} aria-pressed={i.id===active.id} onClick={()=>setActiveId(i.id)}><bdi>{i.id} · {i.asset}</bdi><strong>{i.title}</strong><small>{state.records[i.id].response?"تم تسجيل الاستجابة":state.minute>i.due?"تجاوز المهلة":"مفتوح"} · الموعد: {i.due}</small></button>)}</div>
         {!queue.length&&<p>لا توجد حوادث بهذه الحالة.</p>}
       </div>
       <div className="soc-ops-panel">
         <h3><bdi>{active.id}</bdi> — {active.title}</h3>
         <p>الأصل: <bdi>{active.asset}</bdi> · آخر دقيقة للاستجابة: {active.due}</p>
         <fieldset disabled={locked}><legend>الأدلة الاصطناعية (ثبّت دليلين مرتبطين)</legend>
           {active.evidence.map(e=><label className="soc-ops-evidence" key={e.id}><input type="checkbox" checked={record.pins.includes(e.id)} onChange={()=>dispatch({type:"pin",id:active.id,evidence:e.id})}/><code dir="ltr">{e.text}</code></label>)}
         </fieldset>
         <fieldset disabled={locked||record.priority!==null}><legend>تصنيف الأولوية — قرار نهائي</legend><div className="soc-ops-actions">{PRIORITIES.map(p=><button key={p} className="soc-secondary" type="button" onClick={()=>dispatch({type:"triage",id:active.id,priority:p})}>{priorities[p]}</button>)}</div></fieldset>
         <p>الأولوية المسجلة: {record.priority?priorities[record.priority]:"غير مصنفة"}</p>
         <fieldset disabled={locked||record.priority===null||record.pins.length!==2}><legend>إجراء الاستجابة</legend><div className="soc-ops-actions">{RESPONSES.map(r=><button key={r} type="button" className="soc-secondary" onClick={()=>dispatch({type:"respond",id:active.id,response:r})}>{responses[r]}</button>)}</div></fieldset>
         {record.response&&<p>الإجراء المسجل: {responses[record.response]} · الدقيقة {record.at}</p>}
       </div>
     </div>
     <div className="soc-ops-actions"><button type="button" className="soc-secondary" disabled={expired||state.ended} onClick={()=>dispatch({type:"wait"})}>تقدّم دقيقة</button><button type="button" className="soc-primary" disabled={state.minute<5||state.ended} onClick={()=>dispatch({type:"handoff"})}>تسليم المناوبة</button><button type="button" className="soc-secondary" onClick={reset}>إعادة المحاولة</button></div>
     <p role="status">{message}</p>
     <details><summary>سجل القرارات ({state.journal.length})</summary><ol className="soc-ops-journal">{state.journal.map((j,i)=><li key={i}>دقيقة {j.minute} · <bdi>{j.id}</bdi> · {j.message}</li>)}</ol></details>
     {grade&&<div className="soc-ops-panel" aria-labelledby="ops-handoff-title"><h3 id="ops-handoff-title">تقرير تسليم المناوبة</h3><p data-testid="ops-score">التقييم المحلي: {grade.score}/100</p><p>الحوادث المعالجة: {metrics.handled}/4 · محاولات غير مناسبة: {metrics.errors} · تجاوز المهلة: {metrics.late}</p><div>{grade.rows.map(row=><p key={row.id}><bdi>{row.id}</bdi> · {row.points}/25 · {row.correct?"إجراء مسجل": "مفتوح"} · {row.timely?"ضمن المهلة":"لم يتحقق الإجراء في المهلة"} · الأولوية المطلوبة: {priorities[row.priority]} · الاستجابة: {responses[row.expected]}</p>)}</div></div>}
   </>}
   <p className="soc-ops-note">تجربة مجانية محلية مؤقتة، ببيانات اصطناعية وإجراءات افتراضية فقط. لا تُحفظ المحاولة أو تُزامن أو تمنح XP أو شهادات. المناوبات الحالية مستقلة ولا تتأثر.</p>
 </section>;
}
