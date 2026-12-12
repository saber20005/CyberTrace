import {getCaseResults,getCompletedCaseIds} from "../utils/caseProgress.js";
import {getXP,getLevelInfo} from "../utils/xp.js";
import {createPendingAttemptStore} from "../utils/pendingInvestigation.js";
import {buildLearningPlan} from "../utils/learningPlan.js";
import {getCaseDetails} from "../data/caseCatalog.js";
import "./TrainingDashboard.css";

const marks=["M3 7h7l2 2h9v11H3z","M9 3h6M10 3v7l-5 9h14l-5-9V3","M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7zM8 12l3 3 5-6","M3 6h18M6 12h12M9 18h6"];
function DashboardIcon({index}){return <svg className="ct-dashboard-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={marks[index]}/></svg>;}
export default function TrainingDashboard({cases,onStart,onLibrary,onLabs,onSoc,onJourneys,onCertificates}){
 const results=getCaseResults(),completed=new Set(getCompletedCaseIds());
 const count=cases.filter(item=>completed.has(item.id)).length;
 const level=getLevelInfo(getXP());
 const pending=cases.flatMap(caseData=>{
   const result=results[caseData.id];
   const saved=createPendingAttemptStore(caseData,{completionStamp:()=>result?result.attempts+":"+result.lastCompletedAt:null}).peek();
   return saved?[{caseData,saved}]:[];
 }).sort((a,b)=>b.saved.updatedAt-a.saved.updatedAt)[0];
 const suggestion=pending?null:buildLearningPlan(cases,results,[...completed]).recommendations[0];
 const target=pending?.caseData??suggestion?.caseData;
 const details=target?getCaseDetails(target):null;
 const destinations=[
   ["التحقيقات","حلّ قضية واختر الأدلة.",onLibrary],
   ["المختبرات","طبّق مهارة محددة.",onLabs],
   ["مناوبات SOC","تدرّب على فرز التنبيهات.",onSoc],
   ["المسارات المشتركة","تعلّم بالترتيب بين المنصتين.",onJourneys]
 ];
 return <section className="ct-training-dashboard" aria-labelledby="ct-dashboard-title">
   <header className="ct-dashboard-hero"><div><span className="ct-tile-index">CYBERTRACE / INVESTIGATION WORKSPACE</span><h1 id="ct-dashboard-title">منصة التحقيقات الرقمية وتحليل الحوادث</h1><p>افحص الأدلة، اربط الأحداث، واتخذ القرار في بيئة تدريب معزولة.</p><div className="ct-dashboard-actions"><a className="ct-dashboard-terminal-link" href="/demo/dec23/index.html">ابدأ التحقيق عبر الطرفية ←</a><button type="button" className="secondary-button" onClick={onLibrary}>استكشف القضايا</button></div></div><div className="ct-dashboard-terminal" dir="ltr" aria-label="مثال لسجل مصادقة اصطناعي"><small>SOC / SYNTHETIC EVIDENCE</small><code><span className="ct-event-failed">09:01 · login FAILED</span><br/><span className="ct-event-failed">09:02 · login FAILED</span><br/>09:03 · login SUCCESS</code><span>analyst@ct:~ $ _</span></div></header><div className="ct-dashboard-metrics" aria-label="ملخص التدريب"><div><strong>{cases.length}</strong><small>قضايا تدريبية متاحة</small></div><div><strong>{count}</strong><small>تحقيقات مكتملة محليًا</small></div><div><strong>{level.xp}</strong><small>نقاط تدريب محلية</small></div></div>
   <div className="ct-dashboard-focus">
    <article className="ct-dashboard-next">
      <span>{pending?"محاولة محفوظة":count===0?"ابدأ هنا":"خطوتك المقترحة"}</span>
      <h2>{details?.title??"استكشف مكتبة التحقيقات"}</h2>
      {details&&<p><bdi>{target.id}</bdi> · {details.difficultyLabel} · {details.categoryLabel}</p>}
      <p>{pending?["قراءة الحادثة","تحليل الأدلة","اتخاذ القرار"][pending.saved.attempt.step]+" — استأنف المحاولة المحفوظة.":suggestion?.reason??"اختر قضية للتدريب."}</p>
      <button type="button" className="primary-button" data-testid="dashboard-next" onClick={()=>target?onStart(target):onLibrary()}>{pending?"متابعة التحقيق":suggestion?.type==="new"?"ابدأ التحقيق المقترح":target?"افتح التحقيق المقترح":"فتح المكتبة"} ←</button>
    </article>
    <article className="ct-dashboard-progress" aria-label="تقدم التدريب">
      <h2>تقدّمي</h2><strong data-testid="dashboard-completed">{count}/{cases.length}</strong><span>تحقيقات مكتملة</span>
      <progress max={cases.length||1} value={count} aria-label="التحقيقات المكتملة"/>
      <p><bdi data-testid="dashboard-xp">{level.xp} XP</bdi> · {level.title}</p>
      <button type="button" className="secondary-button" onClick={onCertificates}>شهاداتي التعليمية</button>
      <small>نتائج تدريب محلية؛ ليست تقييمًا مهنيًا موثقًا.</small>
    </article>
   </div>
   <h2 className="ct-dashboard-dest-title">اختر طريقة التدريب</h2>
   <div className="ct-dashboard-destinations">{destinations.map(([title,description,action],index)=><button type="button" key={title} onClick={action}><DashboardIcon index={index}/><strong>{title}</strong><small>{description}</small><span aria-hidden="true">←</span></button>)}</div>
 </section>;
}
