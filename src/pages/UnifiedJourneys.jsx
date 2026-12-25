import {useEffect} from "react";
import {SUITE_PATHWAYS,suiteStepURL} from "../data/unifiedPathways.js";
import {PURPLE_LABS,purpleLabURL,purpleCaseURL} from "../data/purpleTeamLabs.js";
import {getCaseResults,getCompletedCaseIds} from "../utils/caseProgress.js";
import {cyberJourneyProgress} from "../utils/suiteJourneyProgress.js";
import {useBlackBox} from "../blackbox/useBlackBox.js";
import PurpleTeamChallenges from "../components/PurpleTeamChallenges.jsx";
import JointMissionEvidence from "../components/JointMissionEvidence.jsx";
import {progressKey} from "../utils/progressScope.js";
import "./UnifiedJourneys.css";

export default function UnifiedJourneys({embedded=false,onHome,onLibrary}) {
 const bridge=useBlackBox();
 const watchPracticalProgress=bridge.watchPracticalProgress;
 useEffect(()=>watchPracticalProgress(),[watchPracticalProgress]);
 const results=getCaseResults();
 const completed=new Set(getCompletedCaseIds());
 const statusOf=id=>Object.hasOwn(results,id)?"scored":completed.has(id)?"historical":"not-started";
 const journeys=SUITE_PATHWAYS.map(path=>({path,summary:cyberJourneyProgress(path,statusOf,bridge.status)}));
 const sample=journeys[0].summary;
 const resume=journeys.filter(({summary})=>summary.next).sort((a,b)=>b.summary.done-a.summary.done)[0] ?? journeys[0];
 const resumeSummary=resume.summary;
 const resumeStep=resumeSummary.steps.find(step=>step.known&&!step.done) ?? resumeSummary.next ?? resumeSummary.steps[0];
 const resumeURL=new URL(suiteStepURL(resumeStep));
 const partnerStep=resumeStep.site==="blackbox";
 const resumeLabel=!resumeSummary.next?"راجع التدريب":!resumeStep.known?"راجع حالة الخطوة":partnerStep?"افتح المسار العملي":"افتح التحقيق";
 const remoteMessage=!bridge.status.user?"اربط حساب BLACKBOX لعرض تقدم التدريب العملي مع تحقيقات هذا الحساب.":sample.remotePhase==="error"?"تعذّر تحميل تقدم BLACKBOX. خطواته غير معروفة الآن؛ نتائج CyberTrace محفوظة.":sample.remotePhase==="unknown"?"لا تتوفر نسخة مؤكدة من تقدم BLACKBOX أثناء الانقطاع. افتحه أو أعد المحاولة عند عودة الاتصال.":!sample.remoteKnown?"جارٍ تحميل تقدم حساب BLACKBOX المرتبط…":sample.fromCache?"تقدم BLACKBOX من نسخة محفوظة؛ قد لا يتضمن أحدث تعديلاتك.":"تقدم BLACKBOX من الحساب المرتبط، وتحقيقات CyberTrace من الحساب الحالي.";
 const stepLabel=step=>step.site==="cybertrace"?(step.status==="scored"?"CyberTrace: نتيجة محلية محفوظة (غير موثّقة)":step.status==="historical"?"CyberTrace: إكمال سابق محفوظ دون درجة":"CyberTrace: لا يوجد إكمال مسجّل"):(step.status==="unknown"?"BLACKBOX: حالة الإكمال غير معروفة هنا":step.done?"BLACKBOX: جميع مراحل المسار مؤكدة من حسابك":"BLACKBOX: لم تؤكد جميع مراحل المسار بعد");
 return <main className="ct-suite-page" dir="rtl">
  {!embedded&&<header className="ct-suite-top"><button type="button" onClick={onHome}>CyberTrace / الرئيسية</button><button type="button" onClick={onLibrary}>مكتبة التحقيقات</button></header>}
  <section className="ct-suite-intro" aria-labelledby="ct-suite-title">
   <span>CYBERTRACE × BLACKBOX / LEARNING PATHS</span>
   <h1 id="ct-suite-title">المسارات التعليمية المشتركة</h1>
   <section className="ct-training-resume" data-training-resume aria-labelledby="ct-training-resume-title">
    <div className="ct-training-resume-copy">
     <h2 id="ct-training-resume-title">تابع تدريبك</h2>
     <p>{resume.path.title}</p>
     <strong>{resumeStep.title}</strong>
     <p><bdi dir="ltr">{resumeSummary.done}</bdi> من <bdi dir="ltr">{resumeSummary.total}</bdi> خطوات مسجّلة{resumeSummary.unknown?` · ${resumeSummary.unknown} غير معروفة`:""}{resumeSummary.fromCache?" · نسخة محفوظة":""}</p>
     <progress max={resumeSummary.total} value={resumeSummary.done} aria-label={"تقدم رحلة "+resume.path.title}/>
    </div>
    <a href={partnerStep?resumeURL.href:resumeURL.search} target={partnerStep?"_blank":undefined} rel={partnerStep?"noopener noreferrer":undefined}>{resumeLabel} ←</a>
   </section>
   <div className="ct-suite-connection" role="status"><p>{remoteMessage}</p>{!bridge.status.user&&bridge.status.enabled&&<button type="button" onClick={bridge.openLink}>ربط حساب BLACKBOX</button>}{bridge.status.user&&["error","unknown"].includes(sample.remotePhase)&&<button type="button" onClick={bridge.retryPracticalProgress}>إعادة تحميل التقدم</button>}</div>
   <details className="ct-suite-provenance"><summary>مصدر التقدم وحدوده</summary><p>يعرض هذا المركز نتائج التدريب في حساب CyberTrace الحالي ومراحل حساب BLACKBOX الذي اخترت ربطه. يقرأ المركز نسخة تقدم حساب BLACKBOX ويستخدم حالة اكتمال المراحل؛ لا يعرض ملاحظات المختبر أو ينسخها إلى سجل التحقيقات. الإنجاز تدريبي غير موثّق خادميًا، والتحقيق لا يؤكّد تنفيذ المختبر العملي. روابط الخطوات لا تحمل بيانات حسابك أو نقاطه.</p></details>
  </section>
  <JointMissionEvidence key={progressKey("jm001-preview")}/>
  <section className="ct-suite-intro" aria-label="مختبرات Purple Team">
   <span>BLACKBOX × CYBERTRACE 2.0 · LAB ENGINE</span>
   <h2>ساحة المختبرات المشتركة</h2>
   <p>اختر مختبرًا محليًا ثم حقّق في حادثة مرتبطة بالضوابط نفسها. ملفات الحوادث اصطناعية ومستقلة عن تشغيل المختبر.</p>
   <div className="ct-suite-grid">{PURPLE_LABS.map(lab=><article className="ct-purple-lab-card" key={lab.id} data-purple-lab={lab.id}>
    <div className="ct-suite-card-body"><small>{lab.id} · {lab.difficulty==="beginner"?"مبتدئ":"متوسط"} · {lab.minutes} دقيقة تقديرية</small>
     <h3>{lab.title}</h3>
     <p>{lab.objectives.join(" · ")}</p>
     <div className="ct-suite-next"><a href={purpleLabURL(lab.id)} target="_blank" rel="noopener noreferrer">افتح المختبر العملي ←</a><a href={"https://www.cybertracelab.dev/training/"+lab.evidence} download={lab.evidence}>تنزيل أدلة الحادثة</a><a href={purpleCaseURL(lab.id)}>ابدأ التحقيق الدفاعي ←</a></div>
     <PurpleTeamChallenges key={progressKey("purple-challenge:"+lab.id)} labId={lab.id}/>
     <p className="ct-purple-verified"><a href={purpleLabURL(lab.id)+"&assessment=defensive#purple-verified"} target="_blank" rel="noopener noreferrer">مركز التقييم الخادمي في BLACKBOX ←</a><small>التقييم عند إتاحته يرتبط بحساب BLACKBOX فقط. لا يغيّر نتائج أو XP حساب CyberTrace.</small></p>
    </div>
   </article>)}</div>
   <p>المراجعة محلية وغير موثّقة، ولا تمنح المهمة مكافأة أو شهادة إضافية. نتائج التحقيقات الحالية تبقى كما هي.</p>
  </section>
  <div className="ct-suite-grid">{journeys.map(({path,summary},index)=>{
   return <details className="ct-suite-card" key={path.id} open={index===0}>
    <summary className="ct-suite-card-summary">
     <span className="ct-suite-status">خطوات مسجّلة: <bdi dir="ltr">{summary.done} / {summary.total}</bdi>{summary.fromCache?" · نسخة محفوظة":""}</span>
     <h2>{path.title}</h2>
     <progress max={summary.total} value={summary.done} aria-label={"تقدم رحلة "+path.title}>{summary.done} / {summary.total}</progress>
     <small>تحقيقات CyberTrace: <bdi dir="ltr">{summary.localDone} / 2</bdi>{summary.unknown?` · ${summary.unknown} خطوات BLACKBOX غير معروفة`:""}</small>
     <span className="ct-suite-expand" aria-hidden="true">⌄ عرض الخطوات</span>
    </summary>
    <div className="ct-suite-card-body">
     <p>{path.description}</p>
     <div className="ct-suite-next" aria-label={"الخطوة التالية في "+path.title}>{summary.next?<><strong>{summary.next.known?"خطوتك التالية":"تحقّق من هذه الخطوة"}</strong><a href={suiteStepURL(summary.next)} target={summary.next.site==="blackbox"?"_blank":undefined} rel={summary.next.site==="blackbox"?"noopener noreferrer":undefined}>{summary.next.title} ←</a></>:<strong>اكتملت الخطوات المسجّلة لهذه الرحلة. يمكنك مراجعتها أدناه.</strong>}</div>
     <ol>{summary.steps.map((step,i)=><li key={step.site+step.id+i} data-suite-state={step.status}>
      <strong>{i+1}. {step.title}</strong>
      <small>{stepLabel(step)}</small>
      <a href={suiteStepURL(step)} target={step.site==="blackbox"?"_blank":undefined} rel={step.site==="blackbox"?"noopener noreferrer":undefined}>فتح الخطوة ←</a>
     </li>)}</ol>
    </div>
   </details>;
  })}</div>
  <p className="ct-suite-footer">يمكنك متابعة التدريب في <a href="https://blackboxlab.dev/?view=journeys" target="_blank" rel="noopener noreferrer">مركز BLACKBOX المقابل</a>.</p>
 </main>;
}
