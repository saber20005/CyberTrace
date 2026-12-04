import { useEffect, useState } from "react";
import "./Admin.css";

const cards=[["إجمالي الحسابات","totalAccounts"],["الحسابات الجديدة اليوم","accountsCreatedToday"],["حسابات دخلت اليوم","accountsLastSignedInToday"],["حسابات دخلت خلال 7 أيام","accountsLastSignedIn7d"],["حسابات دخلت خلال 30 يومًا","accountsLastSignedIn30d"],["حسابات مرتبطة بـ Google","googleLinkedAccounts"],["حسابات مرتبطة بالبريد","passwordLinkedAccounts"],["الحسابات المعطّلة","disabledAccounts"],["عمليات الدخول اليوم","loginEventsToday"]];
const number=value=>Number.isSafeInteger(value)&&value>=0?value.toLocaleString("ar-JO"):"غير متاح";
function AdminSession({user}){
 const [result,setResult]=useState(null);
 const [revision,setRevision]=useState(0);
 const [tab,setTab]=useState("overview");
 const [category,setCategory]=useState("all");
 const [visible,setVisible]=useState(()=>!document.hidden && navigator.onLine!==false);
 useEffect(()=>{
  const suspend=()=>{setResult(null);setVisible(false);};
  const resume=()=>{if(!document.hidden&&navigator.onLine!==false){setResult(null);setVisible(true);setRevision(n=>n+1);}};
  const visibility=()=>document.hidden?suspend():resume();
  window.addEventListener("pagehide",suspend);window.addEventListener("pageshow",resume);
  window.addEventListener("offline",suspend);window.addEventListener("online",resume);
  document.addEventListener("visibilitychange",visibility);
  const timer=window.setInterval(()=>{if(!document.hidden&&navigator.onLine!==false)resume();},30000);
  return ()=>{window.clearInterval(timer);window.removeEventListener("pagehide",suspend);window.removeEventListener("pageshow",resume);window.removeEventListener("offline",suspend);window.removeEventListener("online",resume);document.removeEventListener("visibilitychange",visibility);};
 },[]);
 useEffect(()=>{
  if(!visible)return;
  const abort=new AbortController();
  let active=true;
  async function load(){
   try{
    const token=await user.getIdToken(true);
    if(!active)return;
    const response=await fetch("/api/admin/auth-metrics",{headers:{Authorization:"Bearer "+token},cache:"no-store",credentials:"same-origin",signal:abort.signal});
    if(!active)return;
    if(response.status===401||response.status===403){setResult({status:"forbidden"});return;}
    if(!response.ok)throw Error("unavailable");
    const payload=await response.json();
    if(!active)return;
    if(payload.status==="data_source_not_configured"){setResult({status:"disabled"});return;}
    if(payload.status!=="ready"||!payload.metrics||!Number.isSafeInteger(payload.catalog?.cases)||!Array.isArray(payload.catalog?.categories)||!Array.isArray(payload.catalog?.difficulties))throw Error("invalid-response");
    setResult(payload);
   }catch{if(active)setResult({status:"error"});}
  }
  void load();return ()=>{active=false;abort.abort();};
 },[user,visible,revision]);
 const data=visible&&result?.status==="ready"?result:null;
 const state=!visible?"suspended":result?.status??"checking";
 const retry=()=>{setResult(null);setRevision(n=>n+1);};
 const metrics=data?.metrics,catalog=data?.catalog;
 return <>
  {!data&&<p role="status">{({checking:"جارٍ التحقق من صلاحيات الإدارة لدى الخادم...",forbidden:"وصول مرفوض: الصلاحية غير معتمدة على الخادم.",disabled:"مصدر البيانات الإدارية غير مفعّل بعد؛ لا تُعرض إحصائيات قبل التحقق من صلاحية المدير الحالية.",error:"تعذّر التحقق من الخادم؛ لم تُعرض بيانات سابقة.",suspended:"تم إخفاء بيانات الإدارة حتى عودة الاتصال أو الصفحة."})[state]}</p>}
  <button className="admin-refresh" type="button" onClick={retry} disabled={!visible||state==="checking"}>تحديث والتحقق من الخادم</button>
  {data&&<>
   <nav className="admin-tabs" aria-label="أقسام الإدارة">{[["overview","الحسابات"],["catalog","محتوى التدريب"],["access","الأمان والجاهزية"]].map(([id,label])=><button type="button" key={id} aria-current={tab===id?"page":undefined} onClick={()=>setTab(id)}>{label}</button>)}</nav>
   {tab==="overview"&&<section aria-labelledby="auth-metrics-title"><h2 id="auth-metrics-title">إحصائيات الحسابات وتسجيل الدخول</h2><div className="admin-grid">{cards.map(([label,key])=><article key={key}><h3>{label}</h3><strong>{number(metrics[key])}</strong></article>)}</div><p>أعداد الحسابات تختلف عن عدد مرات تسجيل الدخول. قد يرتبط الحساب بأكثر من مزوّد؛ سجل الأحداث غير متاح.</p><p>آخر قراءة: {metrics.asOf?new Date(metrics.asOf).toLocaleString("ar-JO",{timeZone:"Asia/Amman"}):"غير متاح"}</p></section>}
   {tab==="catalog"&&<section><h2>مكتبة التدريب المنشورة</h2><p>المصدر: فهرس التحقيقات في المستودع، وليس نتائج المستخدمين.</p><div className="admin-grid"><article><h3>إجمالي التحقيقات</h3><strong>{number(catalog.cases)}</strong></article><article><h3>سلامة الفهرس</h3><strong>{catalog.integrity&&Object.values(catalog.integrity).every(v=>v===true)?"سليم":"بحاجة لمراجعة"}</strong></article></div><label>المجال <select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">جميع المجالات</option>{catalog.categories.map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></label><div className="admin-grid">{catalog.categories.filter(row=>category==="all"||row.id===category).map(row=><article key={row.id}><h3>{row.label}</h3><strong>{number(row.count)}</strong></article>)}</div><h3>مستويات الصعوبة</h3><div className="admin-grid">{catalog.difficulties.map(row=><article key={row.id}><h3>{row.label}</h3><strong>{number(row.count)}</strong></article>)}</div></section>}
   {tab==="access"&&<section><h2>الأمان والجاهزية</h2><div className="admin-grid"><article><h3>صلاحية القراءة</h3><p>تم التحقق من صلاحية المدير الحالية على الخادم عند آخر قراءة.</p></article><article><h3>نتائج المستخدمين</h3><p>غير موثّقة للتحليل الرسمي.</p></article><article><h3>الإيرادات والاشتراكات</h3><p>غير متاح — لا يوجد مصدر فوترة معتمد.</p></article><article><h3>سجل التدقيق</h3><p>غير متاح — لا توجد خدمة معتمدة.</p></article></div></section>}
  </>}
 </>;
}
export default function Admin({embedded=false,user,onHome}){
 return <main className="admin-page" dir="rtl">
 {!embedded&&<header className="admin-header"><strong>CyberTrace <span>CONTROL</span></strong><button type="button" onClick={onHome}>العودة للرئيسية</button></header>}
 <section className="admin-panel"><span className="admin-eyebrow">SECURE ADMINISTRATION / READ ONLY</span><h1>لوحة إدارة CyberTrace</h1><p>إحصائيات حسابات المشروع وفهرس التدريب، دون تعديل الحسابات أو عرض بيانات شخصية.</p>
 {user?.uid?<AdminSession key={user.uid} user={user}/>:<p role="alert">يجب تسجيل الدخول بحساب إداري مخوّل لفتح هذه الصفحة.</p>}
 <p className="admin-notice">لا توجد بيانات دفع أو نتائج موثّقة أو صلاحيات تعديل في هذه اللوحة.</p></section></main>;
}
