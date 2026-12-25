import { getCaseResults, getCompletedCaseIds } from "../utils/caseProgress.js";
import { getXP, getLevelInfo } from "../utils/xp.js";
import { createPendingAttemptStore } from "../utils/pendingInvestigation.js";
import { buildLearningPlan } from "../utils/learningPlan.js";
import { getCaseDetails } from "../data/caseCatalog.js";
import "./TrainingDashboard.css";

const destinationMarks = {
  cases: "M3 6h7l2 2h9v11H3zm4 7h10m-10 3h6",
  labs: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m3-3h3l2-3 2 6 2-3h2",
  shifts: "M5 4h14v16H5zm3 4h8m-8 4h3m2 4h3m-8 0h2",
  journeys: "M5 6h5v5H5zm9 7h5v5h-5zm-4-4h6v4",
};

function DeskIcon({ name }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d={destinationMarks[name]} />
  </svg>;
}

export default function TrainingDashboard({ cases, onStart, onLibrary, onLabs, onSoc, onJourneys, onCertificates, onTour }) {
  const results = getCaseResults();
  const completed = new Set(getCompletedCaseIds());
  const count = cases.filter(item => completed.has(item.id)).length;
  const level = getLevelInfo(getXP());
  const pending = cases.flatMap(caseData => {
    const result = results[caseData.id];
    const saved = createPendingAttemptStore(caseData, {
      completionStamp: () => result ? result.attempts + ":" + result.lastCompletedAt : null,
    }).peek();
    return saved ? [{ caseData, saved }] : [];
  }).sort((a, b) => b.saved.updatedAt - a.saved.updatedAt)[0];
  const suggestion = pending ? null : buildLearningPlan(cases, results, [...completed]).recommendations[0];
  const target = pending?.caseData ?? suggestion?.caseData;
  const details = target ? getCaseDetails(target) : null;
  const destinations = [
    { name: "cases", title: "مكتبة القضايا", description: "اختر تحقيقًا حسب الموضوع أو المستوى.", action: onLibrary },
    { name: "labs", title: "المختبرات", description: "تدرّب على أداة أو أسلوب تحليل.", action: onLabs },
    { name: "shifts", title: "مناوبات SOC", description: "رتّب التنبيهات وتابع الحادث.", action: onSoc },
    { name: "journeys", title: "المسارات المشتركة", description: "اربط التحقيق بتدريب BLACKBOX.", action: onJourneys },
  ];

  return <section className="ct-training-dashboard" aria-labelledby="ct-dashboard-title">
    <header className="ct-dashboard-hero">
      <div className="ct-desk-introduction">
        <h1 id="ct-dashboard-title">مكتب التحقيقات الرقمية</h1>
        <p>اقرأ السجل، اربط القرائن، وقرّر كيف تستجيب للحادث.</p>
        <div className="ct-desk-links">
          <button type="button" onClick={onTour}>الجولة التعريفية</button>
          <a href="/demo/dec23/index.html">تجربة الطرفية</a>
        </div>
      </div>
      <figure className="ct-desk-photo" aria-hidden="true" />
    </header>

    <article className="ct-dashboard-next" aria-labelledby="ct-next-case">
      <div className="ct-case-index">
        <DeskIcon name="cases" />
        <span>{pending ? "محاولة محفوظة" : count === 0 ? "قضيتك الأولى" : "قضية مقترحة"}</span>
        {target && <bdi>{target.id}</bdi>}
      </div>
      <div className="ct-case-summary">
        <h2 id="ct-next-case">{details?.title ?? "استكشف مكتبة التحقيقات"}</h2>
        {details && <p className="ct-case-metadata">{details.difficultyLabel} · {details.categoryLabel}</p>}
        <p>{pending
          ? ["قراءة الحادثة", "تحليل الأدلة", "اتخاذ القرار"][pending.saved.attempt.step] + " — استأنف من حيث توقفت."
          : suggestion?.reason ?? "اختر قضية من المكتبة."}</p>
      </div>
      <button type="button" className="primary-button" data-testid="dashboard-next" onClick={() => target ? onStart(target) : onLibrary()}>
        {pending ? "متابعة التحقيق" : target ? "افتح ملف القضية" : "فتح المكتبة"} <span aria-hidden="true">←</span>
      </button>
    </article>

    <section className="ct-desk-sections" aria-labelledby="ct-desk-sections-title">
      <h2 id="ct-desk-sections-title">أدوات التدريب</h2>
      <ul className="ct-dashboard-destinations">
        {destinations.map(item => <li key={item.name}>
          <button type="button" onClick={item.action}>
            <DeskIcon name={item.name} />
            <span><strong>{item.title}</strong><small>{item.description}</small></span>
            <span className="ct-desk-arrow" aria-hidden="true">←</span>
          </button>
        </li>)}
      </ul>
    </section>

    <section className="ct-dashboard-progress" aria-labelledby="ct-desk-progress-title">
      <div>
        <h2 id="ct-desk-progress-title">تقدّم التحقيقات</h2>
        <p><bdi data-testid="dashboard-completed">{count}/{cases.length}</bdi> قضايا مكتملة · <bdi data-testid="dashboard-xp">{level.xp} XP</bdi></p>
        <progress max={cases.length || 1} value={count} aria-label="التحقيقات المكتملة" />
      </div>
      <div>
        <button type="button" className="secondary-button" onClick={onCertificates}>الشهادات التعليمية</button>
        <small>التقدّم المعروض محفوظ محليًا.</small>
      </div>
    </section>
  </section>;
}
