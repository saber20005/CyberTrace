import {lazy,Suspense,useState} from "react";
import LoadingScreen from "../components/LoadingScreen";
import "./Pro.css";
import "./TrainingLabs.css";
const IncidentResponse=lazy(()=>import("../components/IncidentResponseSimulator"));
const Siem=lazy(()=>import("../components/SiemSimulator"));
const Forensics=lazy(()=>import("../components/ForensicsSimulator"));
const entries=[
 {id:"incident-response",title:"الاستجابة للحوادث",description:"احتواء حادث افتراضي وحفظ الأدلة وتقليل أثره.",level:"متوسط",Screen:IncidentResponse},
 {id:"siem",title:"تحليل سجلات SIEM",description:"البحث في الأحداث وربط المصادر المختلفة.",level:"متوسط",Screen:Siem},
 {id:"forensics",title:"التحقيق الجنائي الرقمي",description:"جمع الأدلة والتحقق من سلامتها وبناء خط زمني.",level:"متقدم",Screen:Forensics}
];
export default function TrainingLabs({onSoc,onLibrary,onJourneys,onOperations}){
 const [selected,setSelected]=useState("");
 const current=entries.find(item=>item.id===selected);
 const select=id=>{if(selected&&selected!==id&&!window.confirm("الانتقال إلى مختبر آخر؟ المحاولة الحالية مؤقتة ولن تُحفظ."))return;setSelected(id);};
 const Screen=current?.Screen;
 return <div className="suite-pro-page ct-labs-page" dir="rtl"><main className="suite-pro-main">
 <span className="suite-pro-kicker">CYBERTRACE / TRAINING LIBRARY</span><h1>مكتبة المختبرات</h1><p>اختر مهارة واحدة للتطبيق. جميع المحاكيات الحالية مجانية، ولا تحتاج إلى اشتراك.</p>
 <div className="ct-labs-links"><button type="button" className="suite-pro-button suite-pro-button-secondary" onClick={onJourneys}>المسارات التعليمية</button><button type="button" className="suite-pro-button suite-pro-button-secondary" onClick={onLibrary}>مكتبة التحقيقات</button><button type="button" className="suite-pro-button suite-pro-button-secondary" onClick={onSoc}>مناوبات SOC</button><button type="button" className="suite-pro-button suite-pro-button-secondary" onClick={onOperations}>مركز عمليات SOC</button></div>
 <article className="suite-pro-membership"><small>مهمة مشتركة · طرفية داخل المتصفح</small><h2>طرفية التحقيق الأمني SOC</h2><p>افحص سجلات المصادقة والسياق باستخدام الأوامر، وثّق أدلتك، وأصدر تقريرًا تدريبيًا دون تسجيل الدخول.</p><a className="suite-pro-button suite-pro-button-primary" href="/demo/dec23/index.html">افتح طرفية التحقيق</a></article>
 <div className="ct-labs-grid">{entries.map(item=><article key={item.id} className="suite-pro-membership"><small>{item.level} · محاكاة مجانية</small><h2>{item.title}</h2><p>{item.description}</p><button type="button" className="suite-pro-button suite-pro-button-primary" aria-pressed={selected===item.id} data-lab={item.id} onClick={()=>select(item.id)}>{selected===item.id?"المختبر المفتوح":"فتح المختبر"}</button></article>)}</div>
 {Screen&&<div className="ct-lab-workspace"><Suspense fallback={<LoadingScreen inline message="جارٍ فتح المختبر..."/>}><Screen key={selected}/></Suspense></div>}
 <p>المحاكيات تستخدم بيانات اصطناعية. المحاولات مؤقتة والتقييم المحلي لا يمنح XP أو شهادات موثقة.</p>
 </main></div>;
}
