import {useState} from "react";
import {HUNTS,VERDICTS,FIELDS,getHunt,huntSearch,assessHunt} from "../data/threatHunting.js";
const emptyFilters=()=>({source:"",host:"",actor:"",action:"",id:"",text:""});
const initial=()=>({hypothesis:"",filters:emptyFilters(),applied:emptyFilters(),queries:0,detail:null,evidence:[],asset:"",verdict:"",result:null});
export default function ThreatHuntingLab(){
 const [scenario,setScenario]=useState(""),[state,setState]=useState(initial);
 const hunt=getHunt(scenario);
 const update=(patch)=>setState(prev=>({...prev,...patch}));
 const start=id=>{if(scenario&&!window.confirm("بدء تحقيق جديد؟ ستُفقد محاولة البحث المؤقتة الحالية فقط."))return;setScenario(id);setState(initial());};
 const rows=hunt?huntSearch(scenario,state.applied):[];
 const locked=Boolean(state.result);
 const ready=state.hypothesis.trim().length>=12;
 const toggle=id=>{if(!locked)update({evidence:state.evidence.includes(id)?state.evidence.filter(x=>x!==id):[...state.evidence,id]});};
 const apply=filters=>{if(!locked&&ready)update({filters,applied:filters,queries:state.queries+1,detail:null});};
 const move=(i,delta)=>{const j=i+delta;if(locked||j<0||j>=state.evidence.length)return;const next=[...state.evidence];[next[i],next[j]]=[next[j],next[i]];update({evidence:next});};
 const finish=()=>{if(!locked&&ready&&state.queries>0&&state.evidence.length&&state.asset&&state.verdict){if(window.confirm("اعتماد الاستنتاج النهائي؟ لن يمكن تعديل الأدلة بعد التسليم."))update({result:assessHunt(scenario,state)});}};
 const verdictLabel=id=>VERDICTS.find(v=>v.id===id)?.label;
 return <section className="soc-ops threat-hunt" aria-labelledby="threat-hunt-title">
   <span className="soc-eyebrow">CYBERTRACE / THREAT HUNTING LAB</span>
   <h2 id="threat-hunt-title">مختبر البحث الاستباقي عن التهديدات</h2>
   <p>لا يوجد تنبيه يعطيك الحل. ضع فرضية، ابحث في السجلات العادية، واربط الأدلة في خط زمني، ثم قدّم استنتاجًا لا يتجاوز ما تثبته البيانات.</p>
   <div className="soc-ops-actions">{HUNTS.map(h=><button type="button" key={h.id} className="soc-secondary" aria-pressed={scenario===h.id} onClick={()=>start(h.id)}>{h.id} · {h.title}</button>)}</div>
   {hunt&&<>
     <p>{hunt.brief}</p>
     <label htmlFor="hunt-hypothesis">فرضية البحث الأولية (12 حرفًا على الأقل، لا تدخل في الدرجة)</label>
     <textarea id="hunt-hypothesis" rows={3} maxLength={400} value={state.hypothesis} disabled={locked||state.queries>0} onChange={e=>update({hypothesis:e.target.value})} placeholder="ما السلوك الذي سأبحث عنه؟ وكيف سأستبعد النشاط الطبيعي؟"/>
     <p>{state.queries>0?"حُفظت الفرضية لهذه المحاولة.":"اكتب الفرضية قبل تنفيذ أول بحث."}</p>
     <div className="soc-ops-grid">
       <div className="soc-ops-panel">
         <h3>استكشاف السجلات</h3>
         <form onSubmit={e=>{e.preventDefault();apply(state.filters);}}>
           <fieldset disabled={locked||!ready}><legend>مرشحات البحث (AND)</legend>
             <div className="hunt-filters">{FIELDS.filter(k=>k!=="id").map(k=><label key={k}>{k}<select aria-label={"hunt "+k} dir="ltr" value={state.filters[k]} onChange={e=>update({filters:{...state.filters,[k]:e.target.value,id:""}})}><option value="">الكل</option>{[...new Set(hunt.events.map(r=>r[k]))].sort().map(v=><option key={v} value={v}>{v}</option>)}</select></label>)}</div>
             <label htmlFor="hunt-text">بحث نصي داخل السجل</label>
             <input id="hunt-text" dir="ltr" maxLength={120} value={state.filters.text} onChange={e=>update({filters:{...state.filters,text:e.target.value,id:""}})} placeholder="session= أو destination="/>
             <div className="soc-ops-actions"><button className="soc-primary" type="submit">تنفيذ البحث</button><button className="soc-secondary" type="button" onClick={()=>apply(emptyFilters())}>عرض كل السجلات</button></div>
           </fieldset>
         </form>
         <p role="status">{state.queries?rows.length+" نتيجة · "+state.queries+" عمليات بحث":"لم يبدأ البحث"}</p>
         {state.queries>0&&<div className="hunt-events" aria-label="نتائج البحث">{rows.map(r=><button type="button" key={r.id} className={"soc-alert"+(state.detail===r.id?" is-selected":"")} aria-pressed={state.detail===r.id} onClick={()=>update({detail:r.id})}><bdi>{r.id} · {r.time} · {r.source}</bdi><strong dir="ltr">{r.host} / {r.action}</strong><small>{state.evidence.includes(r.id)?"دليل مثبت":r.actor}</small></button>)}</div>}
         {state.queries>0&&!rows.length&&<p>لا توجد نتائج مطابقة. عدّل الفرضيات البحثية.</p>}
       </div>
       <div className="soc-ops-panel">
         <h3>تحليل الحدث والانتقال بين الأدلة</h3>
         {state.detail?(()=>{const r=hunt.events.find(e=>e.id===state.detail);return <><pre className="hunt-raw" dir="ltr">{Object.entries(r).map(([k,v])=>k+"="+v).join("\n")}</pre><div className="soc-ops-actions"><button type="button" className="soc-primary" disabled={locked} onClick={()=>toggle(r.id)}>{state.evidence.includes(r.id)?"إزالة الدليل":"تثبيت الدليل"}</button><button type="button" className="soc-secondary" disabled={locked} onClick={()=>apply({...emptyFilters(),host:r.host})}>تتبّع الجهاز</button><button type="button" className="soc-secondary" disabled={locked} onClick={()=>apply({...emptyFilters(),actor:r.actor})}>تتبّع الهوية</button></div></>;})():<p>افتح سجلًا من نتائج البحث لفحصه وتتبّع مصدره.</p>}
         <h3>الخط الزمني للأدلة ({state.evidence.length})</h3>
         <p>رتّب الأحداث من الأقدم إلى الأحدث حسب وقت السجل، ولا تثبّت نشاطًا غير مرتبط.</p>
         <ol className="hunt-timeline">{state.evidence.map((id,i)=>{const r=hunt.events.find(e=>e.id===id);return <li key={id}><bdi>{id} · {r.time} · {r.source}</bdi><small dir="ltr">{r.host} / {r.action}</small><div className="soc-ops-actions"><button type="button" className="soc-secondary" aria-label={"رفع "+id} disabled={locked||i===0} onClick={()=>move(i,-1)}>↑</button><button type="button" className="soc-secondary" aria-label={"خفض "+id} disabled={locked||i===state.evidence.length-1} onClick={()=>move(i,1)}>↓</button><button type="button" className="soc-secondary" disabled={locked} onClick={()=>toggle(id)}>إزالة</button></div></li>;})}</ol>
       </div>
     </div>
     <div className="soc-ops-panel">
       <h3>استنتاج المحلل</h3>
       <fieldset disabled={locked||!state.queries}><legend>تحديد النطاق والاستنتاج</legend>
         <label htmlFor="hunt-asset">الأصل الذي يحتاج المراجعة</label><select id="hunt-asset" value={state.asset} onChange={e=>update({asset:e.target.value})}><option value="">اختر الجهاز</option>{[...new Set(hunt.events.map(r=>r.host))].sort().map(h=><option key={h}>{h}</option>)}</select>
         <label htmlFor="hunt-verdict">ما الذي تدعمه الأدلة؟</label><select id="hunt-verdict" value={state.verdict} onChange={e=>update({verdict:e.target.value})}><option value="">اختر الاستنتاج</option>{VERDICTS.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select>
       </fieldset>
       <button type="button" className="soc-primary" disabled={locked||!ready||!state.queries||!state.evidence.length||!state.asset||!state.verdict} onClick={finish}>تسليم التحقيق</button>
       {state.result&&<div className="hunt-result"><h3>مراجعة التحقيق</h3><strong data-testid="hunt-score">التقييم المحلي: {state.result.score}/100</strong><p>الأصل: {state.result.breakdown.asset}/15 · الأدلة: {state.result.breakdown.evidence}/50 · الترتيب: {state.result.breakdown.timeline}/15 · الاستنتاج: {state.result.breakdown.verdict}/20</p><p>الأدلة المرتبطة: {state.result.found}/{state.result.total} · أدلة غير مرتبطة: {state.result.noise}</p><p>الأصل المتوقع: <bdi>{state.result.asset}</bdi> · {verdictLabel(state.result.conclusion)}</p><p>التسلسل المرجعي: <bdi>{state.result.expected.join(" → ")}</bdi></p><p>{state.result.explanation}</p><button type="button" className="soc-secondary" onClick={()=>start(scenario)}>إعادة التحقيق</button></div>}
     </div>
   </>}
   <p className="soc-ops-note">مختبر مجاني تجريبي: البيانات اصطناعية والنتيجة محلية غير موثقة. لا حفظ أو مزامنة أو XP أو شهادات. لا اتصال بأنظمة خارجية.</p>
 </section>;
}
