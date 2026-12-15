import { useEffect, useLayoutEffect, useRef, useState, lazy, Suspense } from "react";
const InstitutionalInvestigation=import.meta.env.VITE_INSTITUTIONAL_PILOT_ENABLED==="true"?lazy(()=>import("../blackbox/InstitutionalInvestigation.jsx")):null;
import { paginateItems, LIBRARY_PAGE_SIZE } from "../utils/pagination";
import QuickDock from "../components/QuickDock";
import HomeNavbar from "../components/HomeNavbar";
import { CATEGORIES, DIFFICULTIES, getCaseDetails } from "../data/caseCatalog";
import { getCaseResults, getCompletedCaseIds } from "../utils/caseProgress";
import { getLevelInfo, getXP } from "../utils/xp";
import ShareLink from "../components/ShareLink";
import { getBlackBoxLearningLink, getShareURL } from "../utils/routes";
import { trackEvent } from "../utils/analytics";
import { buildLearningPlan } from "../utils/learningPlan";
import {curriculumLevels} from "../utils/curriculum.js";
import {assessmentSummary} from "../utils/assessmentSummary.js";
import { WORKSPACE_CASE_IDS } from "../data/investigationWorkspace.js";
import "./InvestigationLibrary.css";

// One delegated pointer handler for the visible catalogue; no state updates,
 // request loops, third-party animation packages, or work on touch gestures.
function moveCaseCardGlow(event) {
  if (event.pointerType !== "mouse") return;
  const card = event.target instanceof Element ? event.target.closest(".case-card") : null;
  if (!card || !event.currentTarget.contains(card)) return;
  const box = card.getBoundingClientRect();
  card.style.setProperty("--ct-case-glow-x", `${Math.round(event.clientX - box.left)}px`);
  card.style.setProperty("--ct-case-glow-y", `${Math.round(event.clientY - box.top)}px`);
}

const dateFormat = new Intl.DateTimeFormat("ar", { day: "numeric", month: "short", year: "numeric" });
const suggestionLabels = {
  new: "خطوتك التالية",
  review: "فرصة للتحسين",
  record: "سجّل نتيجتك",
  daily: "اقتراح اليوم",
};

function InvestigationLibrary({ embedded = false, browseState, onBrowseStateChange, onJourneys, onSettings, onVerified, cases, onStart, onHome, onSoc, onPro, onCertificates, cloudSyncPanel, user, onAuth, onLogout, onBlackBoxLink, blackBoxEnabled, blackBoxConnected }) {
  const [query, setQuery] = useState(browseState?.query || "");
  const [difficulty, setDifficulty] = useState(browseState?.difficulty || "all");
  const [category, setCategory] = useState(browseState?.category || "all");
  const [status, setStatus] = useState(browseState?.status || "all");
  const [page, setPage] = useState(browseState?.page || 1);
  const heading = useRef(null);
  // App refreshes this view when scoped progress changes. Keep its DOM mounted
  // so a background sync cannot reset filters, scroll, or an active input.
  const results = getCaseResults();
  const completedIds = getCompletedCaseIds();
  const level = getLevelInfo(getXP());

  const initialBrowse = useRef(browseState);
  const snapshotChange = useRef(onBrowseStateChange);
  useEffect(() => { snapshotChange.current = onBrowseStateChange; }, [onBrowseStateChange]);
  useEffect(() => {
    snapshotChange.current?.({ ...initialBrowse.current, query, difficulty, category, status, page });
  }, [query, difficulty, category, status, page]);
  useLayoutEffect(() => {
    const saved = initialBrowse.current;
    if (!saved?.focusCaseId && !saved?.scrollY) { if (!embedded) heading.current?.focus(); return undefined; }
    const frame = requestAnimationFrame(() => {
      // A user may already have started interacting after a deferred route load.
      const active = document.activeElement;
      if (active !== document.body && active?.id !== "ct-page-content" && active !== heading.current) return;
      const card = [...document.querySelectorAll(".case-card")].find(item => item.dataset.caseId === saved.focusCaseId);
      card?.querySelector(".case-start")?.focus({ preventScroll: true });
      window.scrollTo(0, saved.scrollY || 0);
    });
    return () => cancelAnimationFrame(frame);
  }, [embedded]);
  const launch = item => {
    snapshotChange.current?.({ query, difficulty, category, status, page, scrollY: window.scrollY, focusCaseId: item?.id || null });
    onStart(item);
  };

  const completed = new Set(completedIds);
  const completedCount = cases.filter(c => completed.has(c.id)).length;
  const assessment=assessmentSummary(cases,results,completedIds);
  const recordedResults = cases.map(c => results[c.id]).filter(Boolean);
  const attempts = recordedResults.reduce((sum, result) => sum + result.attempts, 0);
  const best = recordedResults.length ? Math.max(...recordedResults.map(result => result.bestScore)) : null;
  const progress = cases.length ? Math.round(completedCount / cases.length * 100) : 0;
  const learningPlan = buildLearningPlan(cases, results, completedIds);
  const partner = getBlackBoxLearningLink();
  const normalizedQuery = query.trim().toLocaleLowerCase("ar");
  const visibleCases = cases.filter(c => {
    const details = getCaseDetails(c);
    const searchable = `${details.title} ${c.incidentTitle} ${c.id} ${details.categoryLabel} ${c.brief}`.toLocaleLowerCase("ar");
    return (!normalizedQuery || searchable.includes(normalizedQuery))
      && (difficulty === "all" || details.difficulty === difficulty)
      && (category === "all" || details.category === category)
      && (status === "all" || (status === "completed" ? completed.has(c.id) : !completed.has(c.id)));
  });

  const paged = paginateItems(visibleCases, page);
  const clearFilters = () => {
    setQuery(""); setDifficulty("all"); setCategory("all"); setStatus("all"); setPage(1);
  };

  return (
    <div className="app library-page" dir="rtl">
      {!embedded && <HomeNavbar active="library" user={user} onHome={onHome}
        onLibrary={() => { setPage(1); document.getElementById("cases-title")?.scrollIntoView({ behavior: "smooth" }); }}
        onJourneys={onJourneys} onSettings={onSettings} onSoc={onSoc} onCertificates={onCertificates} onPro={onPro}
        onAuth={onAuth} onLogout={onLogout} onBlackBoxLink={onBlackBoxLink}
        blackBoxEnabled={blackBoxEnabled} blackBoxConnected={blackBoxConnected} />}
      <main className="library-shell">
        {cloudSyncPanel}
        {InstitutionalInvestigation&&<Suspense fallback={<p role="status">جارٍ تحميل التحقيق المؤسسي…</p>}><InstitutionalInvestigation/></Suspense>}
        <section className="library-heading" aria-labelledby="library-title">
          <div>
            <p className="library-eyebrow"><span aria-hidden="true">●</span> مركز تدريب محلّل الأمن</p>
            <h1 id="library-title" ref={heading} tabIndex={-1}>مكتبة التحقيقات<span>.</span></h1>
            <p className="library-intro">اختر الحادثة التي تريد حلّها، أو ابدأ مهمة عشوائية من دورتك الحالية. كل قرار فرصة لتطوير مهاراتك.</p>
            <div className="library-share"><ShareLink url={getShareURL({ view: "library" })} label="نسخ رابط المكتبة" /></div>
          </div>
          <div className="library-hero-actions"><a className="primary-button library-jump" href="#cases-title"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg>استعرض ملفات الحوادث</a><a className="secondary-button library-jump" href="/demo/dec23/index.html">تحقيق المصادقة عبر الطرفية ←</a><a className="secondary-button library-jump" href="/demo/dec23/index.html?scenario=network">تحقيق الشبكة متعدد الأدلة ←</a><button type="button" className="secondary-button library-random" onClick={() => launch(null)}>ابدأ تحقيقًا عشوائيًا <span aria-hidden="true">←</span></button></div>
        </section>
        <section className="ct-curriculum" aria-labelledby="ct-curriculum-title">
          <h2 id="ct-curriculum-title">خارطة التعلم</h2><p>ابدأ بالأيسر ثم انتقل إلى الحوادث المركبة. الترتيب إرشادي، ولا يغلق التحقيقات الأخرى.</p>
          <div className="ct-curriculum-grid">{curriculumLevels(cases,completedIds).map(item=><article key={item.id}><h3>{item.label}</h3><p>{item.goal}</p><span>{item.done}/{item.total} مكتملة</span><progress max={item.total||1} value={item.done} aria-label={`تقدم المستوى ${item.label}`}/><button type="button" className="secondary-button" data-curriculum-level={item.id} onClick={()=>{setQuery("");setCategory("all");setStatus("all");setDifficulty(item.id);setPage(1);document.getElementById("cases-title")?.scrollIntoView({block:"start"});}}>استعرض تحقيقات المستوى ←</button>{item.next&&<button type="button" className="primary-button" onClick={()=>launch(item.next)}>ابدأ التحقيق التالي ←</button>}</article>)}
          <article><h3>تخصص مهني — تطبيق المهارات</h3><p>اجمع التحقيق والتطبيق العملي في الرحلات المشتركة ومناوبات SOC. التدريب لا يمنح اعتمادًا مهنيًا تلقائيًا.</p><button type="button" className="secondary-button" onClick={onJourneys}>المسارات المشتركة ←</button><button type="button" className="secondary-button" onClick={onSoc}>مناوبات SOC ←</button></article></div>
        </section>
        <section className="library-stats" aria-label="ملخص تقدّمك">
          <article><span>تحقيقات مكتملة</span><strong data-testid="completed-count">{completedCount}<small> / {cases.length}</small></strong><p>من مكتبة التدريب</p></article>
          <article><span>رصيد الخبرة</span><strong data-testid="library-xp">{level.xp}<small> XP</small></strong><p>{level.title} · المستوى {level.level}</p></article>
          <article><span>أفضل نتيجة مسجّلة</span><strong>{best ?? "—"}{best !== null && <small> / 70</small>}</strong><p>{best !== null ? "واصل التدريب لتحسين نتيجتك" : "تظهر بعد إكمال أول محاولة مسجّلة"}</p></article>
          <article><span>محاولات مسجّلة</span><strong>{attempts}</strong><p>كل محاولة تعزّز خبرتك</p></article>
        </section>
        <section className="library-progress" aria-labelledby="progress-title">
          <div><h2 id="progress-title">رحلتك في التحقيق</h2><p>{completedCount === cases.length ? "أكملت المكتبة! يمكنك إعادة أي تحقيق أو بدء دورة عشوائية جديدة." : `بقيت ${cases.length - completedCount} قضية لتكمل مكتبة التدريب.`}</p></div>
          <div className="library-progress-meter"><span>{progress}% مكتمل</span><progress value={completedCount} max={cases.length || 1} aria-label="نسبة التحقيقات المكتملة" /></div>
          <p className="library-storage-note">تُحفظ نتائجك محليًا، ويمكنك تفعيل مزامنة CyberTrace السحابية من أعلى المكتبة لاستعادتها عبر الأجهزة.</p>
          <p className="library-storage-note" role="note">نقاط XP ودرجات التحقيقات الحالية تقدّم تدريبي يُحتسب من المتصفح، وليس نتائج موثقة من خادم مستقل. لا تُستخدم لإثبات مهارة أو إصدار شهادة رسمية.</p>
        </section>
        <section className="ct-curriculum" aria-labelledby="ct-assessment-title">
          <h2 id="ct-assessment-title">سجل التقدم والتقييم</h2><p>الحفظ والمزامنة لا يحوّلان نتيجة المتصفح إلى درجة موثّقة. المصادر التالية مستقلة ولا تُجمع في نسبة كفاءة.</p>
          <div className="ct-curriculum-grid ct-assessment-grid"><article data-assessment-source="historical"><h3>إكمال سابق دون درجة</h3><strong data-testid="assessment-historical">{assessment.historical}</strong><p>تحقيقات مكتملة دون نتيجة تفصيلية محفوظة؛ يمكن إعادتها لتسجيل نتيجة.</p></article><article data-assessment-source="local"><h3>نتائج تدريبية غير موثقة</h3><strong data-testid="assessment-scored">{assessment.scored}/{assessment.total}</strong><p>تحقيقات بنتيجة مسجّلة من المتصفح. درجات المحاكيات ومناوبات SOC مستقلة عن XP ونتائج التحقيقات.</p><button type="button" className="secondary-button" onClick={onSoc}>مناوبات SOC ←</button></article><article data-assessment-source="server"><h3>تقييم خادمي مستقل</h3><p>حالة السجل الموثق غير معروضة هنا؛ لا تُستنتج من XP أو الدرجات المحلية. تعتمد الإتاحة على إعداد الخدمة وحساب BLACKBOX المرتبط.</p>{onVerified&&<button type="button" className="secondary-button" onClick={onVerified}>حالة التقييم الخادمي ←</button>}<button type="button" className="secondary-button" onClick={onCertificates}>الإفادات والشهادات ←</button></article></div>
        </section>
        <section className="learning-plan" aria-labelledby="learning-plan-title">
          <div className="library-section-title"><div><p className="library-eyebrow">تعلّم بخطوة واضحة</p><h2 id="learning-plan-title">ما التحقيق المناسب لك الآن؟</h2></div></div>
          <p className="learning-plan-intro">اقتراحات مبنية على إنجازك وأفضل نتائجك المسجّلة على هذا الجهاز. اختر ما يناسبك، أو استعرض المكتبة كاملة.</p>
          {learningPlan.allScoredPerfect && <p className="learning-plan-complete">وصلت إلى النتيجة الكاملة في كل تحقيقات المكتبة الحالية. راجع اقتراح اليوم للحفاظ على مهارة التحليل.</p>}
          {learningPlan.recommendations.length > 0 && <div className="learning-recommendations">
            {learningPlan.recommendations.map(item => {
              const details = getCaseDetails(item.caseData);
              return <article className={`learning-suggestion suggestion-${item.type}`} key={item.type} data-suggestion={item.type}>
                <span className="learning-suggestion-label">{suggestionLabels[item.type]}</span>
                <div className="learning-suggestion-meta"><span>{details.categoryLabel}</span><span>{details.difficultyLabel}</span></div>
                <h3>{details.title}</h3>
                <p>{item.reason}</p>
                <button type="button" className="case-start" onClick={() => launch(item.caseData)} aria-label={`${item.type === "new" ? "بدء" : "فتح"} التحقيق المقترح: ${details.title}`}>
                  {item.type === "review" || item.type === "record" ? "أعد التحقيق" : "ابدأ التحقيق"}<span aria-hidden="true">←</span>
                </button>
              </article>;
            })}
          </div>}
          <details className="learning-skill-details">
            <summary>خريطة تقدّمك حسب المجال <span aria-hidden="true">＋</span></summary>
            <div className="learning-skill-content">
              <p className="learning-coverage-note">النسبة هي مجموع أفضل نتائجك من النقاط المتاحة في تحقيقات كل مجال؛ تعكس تغطية مكتبة التدريب، وليست تقييمًا مهنيًا لمستواك.</p>
              <div className="learning-skill-grid">
                {learningPlan.skills.map(skill => <article className="learning-skill" key={skill.id}>
                  <h3>{skill.label}</h3>
                  <div className="learning-skill-score"><strong>{skill.percent}%</strong><span>{skill.points} / {skill.maxPoints} نقطة</span></div>
                  <progress value={skill.points} max={skill.maxPoints || 1} aria-label={`تغطية نقاط ${skill.label}`} />
                  <p>{skill.scoredCount} من {skill.caseCount} تحقيقًا بنتيجة مسجّلة</p>
                  {skill.unscoredCount > 0 && <small>{skill.unscoredCount} مكتملة سابقًا دون نتيجة مسجّلة</small>}
                </article>)}
              </div>
            </div>
          </details>
        </section>
        <section aria-labelledby="cases-title">
          <div className="library-section-title"><div><p className="library-eyebrow">ملفات الحوادث</p><h2 id="cases-title" tabIndex={-1}>مهمتك التالية تبدأ هنا</h2></div><span className="library-result-count" aria-live="polite">{visibleCases.length} من {cases.length} تحقيقًا</span></div>
          <div className="library-filters" role="search" aria-label="البحث في التحقيقات">
            <label className="library-search"><span>ابحث عن تحقيق</span><input type="search" placeholder="عنوان، نوع الحادثة، أو رقم القضية…" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} /></label>
            <label><span>المستوى</span><select aria-label="المستوى" value={difficulty} onChange={event => { setDifficulty(event.target.value); setPage(1); }}><option value="all">كل المستويات</option>{DIFFICULTIES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
            <label><span>المجال</span><select aria-label="المجال" value={category} onChange={event => { setCategory(event.target.value); setPage(1); }}><option value="all">كل المجالات</option>{CATEGORIES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
            <label><span>حالة الإنجاز</span><select aria-label="حالة الإنجاز" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="all">كل التحقيقات</option><option value="new">لم تكتمل بعد</option><option value="completed">مكتملة</option></select></label>
          </div>
          {visibleCases.length ? <div className="case-grid" onPointerMove={moveCaseCardGlow}>
            {paged.items.map(caseData => {
              const details = getCaseDetails(caseData);
              const result = results[caseData.id];
              const isCompleted = completed.has(caseData.id);
              return <article className={`case-card ${isCompleted ? "case-completed" : ""}`} key={caseData.id} data-case-id={caseData.id}>
                <div className="case-card-top"><span className="case-category">{details.categoryLabel}</span><span className={`case-status ${isCompleted ? "is-complete" : ""}`}>{isCompleted ? "✓ مكتملة" : "جاهزة للتحقيق"}</span></div>
                <div className="case-code"><span>{caseData.id}</span><span className={`case-difficulty difficulty-${details.difficulty}`}>{details.difficultyLabel}</span></div>
                <h3>{details.title}</h3><p className="case-description">{caseData.brief}</p>
                <div className="case-facts"><span>{caseData.evidenceOptions.length} خيارات للأدلة</span><span>حتى 70 XP</span>{WORKSPACE_CASE_IDS.includes(caseData.id) && <span className="iw-pilot-label">◆ مركز تحقيق متقدم · تحليل الأدلة</span>}</div>
                <div className="case-record">
                  {result ? <><dl><div><dt>أفضل نتيجة</dt><dd>{result.bestScore} / 70</dd></div><div><dt>آخر نتيجة</dt><dd>{result.lastScore} / 70</dd></div><div><dt>المحاولات</dt><dd>{result.attempts}</dd></div></dl><p>آخر إكمال: <time dateTime={result.lastCompletedAt}>{dateFormat.format(new Date(result.lastCompletedAt))}</time></p></> : <p>{isCompleted ? "مكتملة سابقًا. أعد التحقيق لتسجيل نتيجتك وتتبّع تحسّنك." : "حلّل السجلات، حدّد الدليل، ثم اتخذ قرارك."}</p>}
                </div>
                <div className="case-actions">
                  <button className="case-start" onClick={() => launch(caseData)} aria-label={`${isCompleted ? "إعادة" : "بدء"} تحقيق: ${details.title}`}>{isCompleted ? "أعد التحقيق" : "ابدأ التحقيق"}<span aria-hidden="true">←</span></button>
                  <ShareLink url={getShareURL({ view: "investigation", caseId: caseData.id })} label={`نسخ رابط ${caseData.id}`} />
                </div>
              </article>;
            })}
          </div> : <div className="library-empty" role="status"><span aria-hidden="true">⌕</span><h3>لا توجد تحقيقات تطابق بحثك</h3><p>جرّب كلمة أخرى أو وسّع خيارات التصفية.</p><button className="secondary-button" onClick={clearFilters}>مسح البحث والتصفية</button></div>}
          {visibleCases.length > LIBRARY_PAGE_SIZE && <nav className="library-pagination" aria-label="صفحات مكتبة التحقيقات">
            <button type="button" disabled={paged.page === 1}
              onClick={() => setPage(current => Math.max(1, current - 1))}>السابق</button>
            <span role="status" aria-live="polite">صفحة {paged.page} من {paged.pageCount} · {visibleCases.length} تحقيقًا</span>
            <button type="button" disabled={paged.page === paged.pageCount}
              onClick={() => setPage(current => Math.min(paged.pageCount, current + 1))}>التالي</button>
          </nav>}
        </section>
      </main>
      {!embedded && <QuickDock active="library" onHome={onHome} onLibrary={() => { setPage(1); document.getElementById("cases-title")?.scrollIntoView({ behavior: "smooth" }); }}
        onJourneys={onJourneys} onSettings={onSettings} onSoc={onSoc} onCertificates={onCertificates} />}
      {!embedded && <footer className="library-footer"><span>CyberTrace / Training Operations</span><a className="library-partner-link" href={partner.url} target="_blank" rel="noopener" onClick={() => trackEvent("partner_click", { destination: "blackbox", context: "library" })}>مسارات التدريب العملي في BlackBox-Lab ↗</a><p>تدرّب. حقّق. اتخذ القرار.</p></footer>}
    </div>
  );
}

export default InvestigationLibrary;
