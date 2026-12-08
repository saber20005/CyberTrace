import {useState} from 'react';
import {EVENTS,searchEvents,eventHistogram,assessCorrelation} from '../blackbox/siemSimulator.js';
export default function SiemSimulator(){
 const [started,setStarted]=useState(false),[query,setQuery]=useState(''),[applied,setApplied]=useState(''),[error,setError]=useState(''),[selected,setSelected]=useState([]),[detail,setDetail]=useState(null),[result,setResult]=useState(null);
 const rows=searchEvents(applied);
 const reset=()=>{setQuery('');setApplied('');setError('');setSelected([]);setDetail(null);setResult(null);setStarted(true);};
 const search=q=>{setQuery(q);try{searchEvents(q);setApplied(q);setDetail(null);setError('');}catch{setError('استعلام غير صالح. استخدم حقول source أو host أو actor أو action أو severity أو id.');}};
 const toggle=id=>{setSelected(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);setResult(null);};
 return <section className="suite-pro-membership suite-ir" aria-labelledby="suite-siem-title">
  <span className="suite-pro-kicker">SIEM LAB · معاينة مجانية</span><h2 id="suite-siem-title">SIEM Simulator</h2>
  <p>تحقق من تنبيه نقل بيانات مشبوه. اربط تسجيل الدخول والعمليات و<bdi>DNS</bdi> و<bdi>Proxy</bdi> وتغييرات الهوية. اختر الأحداث الستة التي تشكل سلسلة الحادث، واستبعد النسخ الاحتياطي الطبيعي.</p>
  {!started?<button type="button" className="suite-ir-action" onClick={reset}>فتح محطة SIEM</button>:<>
   <form onSubmit={e=>{e.preventDefault();search(query);}}>
    <label htmlFor="siem-query">استعلام محلي: كلمات بحث أو field=value (AND)</label>
    <div className="suite-ir-input"><input id="siem-query" dir="ltr" value={query} maxLength={160} onChange={e=>setQuery(e.target.value)} placeholder="source=auth severity=high"/><button type="submit" className="suite-ir-action">بحث</button></div>
   </form>
   <div className="suite-siem-presets">{['','source=auth','source=edr','source=dns','source=proxy','source=iam','severity=high'].map(q=><button type="button" className="suite-ir-action" key={q} aria-pressed={applied===q} onClick={()=>search(q)}>{q||'كل الأحداث'}</button>)}</div>
   <p role="alert">{error}</p><p role="status">{rows.length} من {EVENTS.length} حدثًا · {selected.length} دليلًا مختارًا</p>
   <div className="suite-siem-histogram" aria-label="توزيع الأحداث حسب الدقيقة" dir="ltr">{eventHistogram(rows).map(([time,n])=><div key={time}><span>{n}</span><meter min="0" max="2" value={n} aria-label={time+' events'}/><small>{time}</small></div>)}</div>
   <div className="suite-ir-layout">
    <div className="suite-ir-panel"><h3>نتائج البحث</h3>{rows.length===0?<p>لا توجد نتائج مطابقة.</p>:<ul className="suite-siem-events">{rows.map(r=><li key={r.id}><label><input type="checkbox" checked={selected.includes(r.id)} onChange={()=>toggle(r.id)}/> <bdi>{r.id} · {r.time} · {r.source}</bdi></label><button type="button" className="suite-ir-action" onClick={()=>setDetail(r)}><bdi>{r.host} / {r.action}</bdi><small>{r.severity}</small></button></li>)}</ul>}</div>
    <div className="suite-ir-panel"><h3>تفاصيل الحدث</h3>{detail?<dl dir="ltr" className="suite-siem-detail">{Object.entries(detail).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>:<p>افتح حدثًا لفحص تفاصيله.</p>}<h3>الأدلة المختارة</h3>{selected.length?<ul>{EVENTS.filter(r=>selected.includes(r.id)).map(r=><li key={r.id}><bdi>{r.id} · {r.action}</bdi> <button type="button" className="suite-ir-action" onClick={()=>toggle(r.id)}>إزالة</button></li>)}</ul>:<p>لم تُحدد أدلة.</p>}<button type="button" className="suite-ir-action" disabled={!selected.length} onClick={()=>setResult(assessCorrelation(selected))}>تقييم الربط</button>
     {result&&<p role="status">نتيجة محلية: {result.score}/100 · أدلة صحيحة {result.found}/{result.total} · أحداث غير مرتبطة {result.noise}. {result.complete?'اكتملت سلسلة الحادث.':'راجع مصادر الأحداث وأعد التقييم.'}</p>}</div>
   </div>
   <button type="button" className="suite-ir-action" onClick={reset}>إعادة المحاكاة</button>
  </>}
  <p>سجلات اصطناعية، لا اتصال بمنصة SIEM حقيقية، ولا تُحفظ النتائج أو تُمنح نقاط XP أو شهادة.</p>
 </section>;
}
