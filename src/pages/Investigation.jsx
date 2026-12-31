import { useCallback, useEffect, useRef, useState } from "react";
import { progressKey } from "../utils/progressScope";
import { createPendingAttempt, createPendingAttemptStore } from "../utils/pendingInvestigation";
import { completeCaseWithXP } from "../utils/caseProgress";
import { getCaseDetails } from "../data/caseCatalog";
import { createInvestigationReport, getInvestigationReview } from "../utils/investigationReport";
import ShareLink from "../components/ShareLink";
import { getBlackBoxLearningLink, getShareURL } from "../utils/routes";
import { trackEvent } from "../utils/analytics";
import { useBlackBox } from "../blackbox/useBlackBox";
import BlackBoxResult from "../blackbox/BlackBoxResult";
import BlackBoxAccountButton from "../blackbox/BlackBoxAccountButton";
import InvestigationWorkspace from "../components/InvestigationWorkspace";
import GuidedLoginReview from "../components/GuidedLoginReview";
import ContextTutor from "../components/ContextTutor";
import { getWorkspaceCase, PILOT_CASE_ID } from "../data/investigationWorkspace";
import { loadWorkspaceNotebook } from "../utils/workspaceNotes";
import "./Investigation.css";

function Investigation(props) {
  return <InvestigationAttempt key={progressKey("attempt") + ":" + props.caseData.id} {...props} />;
}

function InvestigationAttempt({ caseData, onBack, onNext, syncUid = null, backLabel = "العودة لمكتبة التحقيقات" }) {
  const blackBox = useBlackBox();
  const [{ store, initial, resumed }] = useState(() => {
    const store = createPendingAttemptStore(caseData);
    const saved = store.load();
    return { store, initial: saved ?? createPendingAttempt(caseData), resumed: Boolean(saved) };
  });
  const [attempt, setAttempt] = useState(initial);
  const [pendingSyncBusy, setPendingSyncBusy] = useState(false);
  const [pendingSyncStatus, setPendingSyncStatus] = useState("");
  const pendingSyncLock = useRef(false), live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const [attemptStatus, setAttemptStatus] = useState(resumed ? "استُعيدت محاولتك غير المكتملة على هذا المتصفح." : "");
  const { step, evidenceChecked, wrongEvidenceIds } = attempt;
  const selectedEvidence = caseData.evidenceOptions.find(option => option.id === attempt.selectedEvidenceId) ?? null;
  const selectedDecision = caseData.decisions.find(option => option.id === attempt.selectedDecisionId) ?? null;
  const decisionChecked = step === 3;
  const changeAttempt = next => {
    if (!store.isCurrent() || pendingSyncLock.current) return;
    setPendingSyncStatus("");
    setAttempt(next);
    setAttemptStatus(store.save(next)
      ? "محاولتك محفوظة على هذا المتصفح؛ يمكنك العودة إليها لاحقًا."
      : "تعذّر حفظ المحاولة على هذا الجهاز؛ أبقِ الصفحة مفتوحة حتى تكملها.");
  };
  const pendingSyncAvailable = Boolean(syncUid && import.meta.env.VITE_SOC_CLOUD_SYNC === "true");
  const syncPending = async () => {
    if (!pendingSyncAvailable || pendingSyncLock.current || step === 3) return;
    pendingSyncLock.current = true;
    setPendingSyncBusy(true);
    setPendingSyncStatus("جارٍ التحقق من المحاولة...");
    try {
      const { syncPendingAttempt } = await import("../utils/pendingCloudSync.js");
      const plan = await syncPendingAttempt(syncUid,caseData,attempt,()=>live.current && store.isCurrent());
      if (!live.current || !store.isCurrent()) return;
      if (plan.action === "progress-first") {
        setPendingSyncStatus("زامن نتائج التحقيقات من الإعدادات أولًا، ثم أعد المحاولة.");
      } else if (plan.action === "conflict") {
        setPendingSyncStatus("محاولتان مختلفتان أو تعديل في تبويب آخر؛ لم تُستبدل أي نسخة.");
      } else if (plan.action === "empty") {
        setPendingSyncStatus("لا توجد محاولة صالحة محفوظة في الحساب بعد.");
      } else {
        if (plan.action === "download") {
          if (!store.save(plan.document.pending.attempt)) throw Error("pending-storage-unavailable");
          setAttempt(plan.document.pending.attempt);
        }
        setAttemptStatus("");
        setPendingSyncStatus("تم التحقق من حفظ المحاولة غير المكتملة في حسابك.");
      }
    } catch {
      if (live.current) setPendingSyncStatus("تعذّرت المزامنة؛ تبقى محاولتك المحلية محفوظة.");
    } finally {
      pendingSyncLock.current = false;
      if (live.current) setPendingSyncBusy(false);
    }
  };
  const [awardInfo, setAwardInfo] = useState(null);
  const [resultInfo, setResultInfo] = useState(null);
  const [reportStatus, setReportStatus] = useState("");
  const [reviewPins, setReviewPins] = useState(null);
  const workspacePins = useRef(null);
  const rememberWorkspacePins = useCallback(pins => { workspacePins.current = pins; }, []);
  const awarded = useRef(false);
  const details = getCaseDetails(caseData);
  const partner = getBlackBoxLearningLink(caseData.id);
  const workspace = getWorkspaceCase(caseData.id);
  const hasAdvancedWorkspace = Boolean(workspace);
  const [guidedLogin] = useState(() => {
    if (caseData.id !== PILOT_CASE_ID || typeof window === "undefined") return false;
    const url = new URLSearchParams(window.location.search);
    return url.get("utm_source") === "blackbox" && url.get("utm_campaign") === "unusual_login";
  });
  const workspaceFirst = hasAdvancedWorkspace && (guidedLogin || details.difficulty !== "beginner");
  const primaryLog = step === 1 && <div className="inv-log" tabIndex={0} role="region" aria-label="السجل الأساسي للتحقيق">
    {caseData.logLines.map((line, i) => <p key={i} className="inv-log-line">{line}</p>)}
  </div>;
  const evidenceOptions = attempt.evidenceOrder.map(id => caseData.evidenceOptions.find(option => option.id === id));
  const decisionOptions = attempt.decisionOrder.map(id => caseData.decisions.find(option => option.id === id));

  const investigationScore = Math.max(40, 100 - 10 * (wrongEvidenceIds.length));
  const evidencePoints = selectedEvidence?.correct ? 30 : 10;
  const decisionPoints = selectedDecision?.points ?? 0;
  const totalScore = evidencePoints + decisionPoints;
  const review = step === 3 ? getInvestigationReview(caseData, selectedEvidence?.id, selectedDecision?.id, resultInfo) : null;

  const downloadReport = () => {
    const markdown = createInvestigationReport(caseData, selectedEvidence?.id, selectedDecision?.id, resultInfo);
    if (step !== 3 || !markdown) {
      setReportStatus("تعذّر تجهيز التقرير؛ أكمل التحقيق لتسجيل محاولتك أولًا.");
      return;
    }
    let url;
    let link;
    try {
      url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
      link = document.createElement("a");
      link.href = url;
      link.download = `cybertrace-${caseData.id}-${resultInfo.lastCompletedAt.slice(0, 10)}.md`;
      document.body.appendChild(link);
      link.click();
      setReportStatus("جُهّز تقرير هذه المحاولة للتنزيل بصيغة Markdown.");
    } catch {
      setReportStatus("تعذّر تنزيل التقرير من هذا المتصفح. يمكنك مراجعة الملخص الظاهر أدناه.");
    } finally {
      link?.remove();
      if (url) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  const confirmEvidence = () => {
    if (!selectedEvidence) return;
    changeAttempt({ ...attempt, evidenceChecked: true,
      wrongEvidenceIds: !selectedEvidence.correct && !wrongEvidenceIds.includes(selectedEvidence.id)
        ? [...wrongEvidenceIds, selectedEvidence.id] : wrongEvidenceIds });
  };

  const confirmDecision = () => {
    if (!selectedDecision || decisionChecked) return;
    // Decisions are graded by their canonical case points, including partial credit.
    // Finalize the chosen action rather than forcing a perfect answer.
    completeInvestigation();
  };

  const completeInvestigation = () => {
    if (pendingSyncLock.current || !store.isCurrent() || awarded.current || !selectedEvidence?.correct || !evidenceChecked || !selectedDecision || !Number.isInteger(selectedDecision.points) || selectedDecision.points < 0 || selectedDecision.points > 40) return;
    awarded.current = true;
    const completion = completeCaseWithXP(caseData.id, totalScore);
    if (!completion) { awarded.current = false; return; }
    store.clear();
    setAttemptStatus("");
    setAwardInfo(completion.award);
    setResultInfo(completion.result);
    if (guidedLogin) {
      setReviewPins(workspacePins.current ?? loadWorkspaceNotebook(caseData.id).pinned);
    }
    void blackBox.recordCompletion(caseData.id, totalScore).catch(() => {});
    trackEvent("training_complete", { case_id: caseData.id, score: totalScore });
    setAttempt({ ...attempt, step: 3 });
  };

  const restart = () => {
    if (pendingSyncLock.current) return;
    store.clear();
    changeAttempt(createPendingAttempt(caseData));
    setAwardInfo(null);
    setResultInfo(null);
    setReviewPins(null);
    workspacePins.current = null;
    setReportStatus("");
    awarded.current = false;
    trackEvent("training_start", { case_id: caseData.id, difficulty: details.difficulty, source: "retry" });
  };

  return (
    <main className="inv-screen" dir="rtl">
      <header className="inv-topbar">
        <button className="inv-back" onClick={onBack}>
          <span aria-hidden="true">→</span> {backLabel}
        </button>
        <div className="inv-topbar-actions"><BlackBoxAccountButton /><ShareLink url={getShareURL({ view: "investigation", caseId: caseData.id })} label="نسخ رابط هذا التحقيق" /></div>
      </header>

      {pendingSyncAvailable && step < 3 && <section className="inv-attempt-status" aria-label="مزامنة المحاولة"><button type="button" className="secondary-button" disabled={pendingSyncBusy} onClick={() => void syncPending()}>{pendingSyncBusy ? "جارٍ المزامنة..." : "مزامنة المحاولة الآن"}</button><p role="status" aria-live="polite">{pendingSyncStatus || "استأنف المحاولة غير المكتملة من جهاز آخر بعد مزامنتها."}</p></section>}
      <div inert={pendingSyncBusy ? true : undefined} className={`inv-wrapper ${hasAdvancedWorkspace && step === 1 ? "iw-expanded" : ""}`}>
        <nav className="inv-progress" aria-label="مراحل التحقيق">
          {["الحادثة", "الأدلة", "القرار", "النتيجة"].map((label, i) => (
            <div key={label} className={`inv-progress-step ${i <= step ? "active" : ""}`} aria-current={i === step ? "step" : undefined}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              {label}
            </div>
          ))}
        </nav>

        <div className="inv-card">
          <div className="terminal-header">
            <div className="terminal-dots">
              <span></span>
              <span></span>
              <span></span>
            </div>
            <span className="inv-header-uri" dir="ltr">cybertrace://investigation/{caseData.id}</span>
          </div>

          <div className="inv-body">
            {guidedLogin && <p className="inv-journey-note">
              <span>رحلة دخول غير معتاد · مرحلة التحقيق</span>
              <a href="https://blackboxlab.dev/beginner-journey.html">العودة إلى تمرين BLACKBOX</a>
            </p>}
            {step < 3 && attemptStatus && <p className="inv-attempt-status" role="status">{attemptStatus}</p>}
            {step > 0 && step < 3 && <button type="button" className="inv-restart-pending" onClick={() => {
              if (window.confirm("هل تريد بدء هذه المحاولة من جديد؟ تبقى ملاحظاتك ونتائجك المكتملة محفوظة.")) restart();
            }}>بدء محاولة جديدة</button>}
            {step === 0 && (
              <div className="inv-step">
                <p className="inv-line">
                  <span className="green">$</span> investigation --load {caseData.id}
                </p>

                <div className="incident-box">
                  <span className="incident-label">INCIDENT</span>
                  <h1 className="inv-title">{details.title}</h1>
                  <small>
                    {details.categoryLabel} · المستوى: {details.difficultyLabel} · {caseData.id}
                  </small>
                  <small className="inv-context" dir="auto">Severity: {caseData.severity} · {caseData.meta}</small>
                </div>

                <p className="inv-description">{caseData.brief}</p>
                <ContextTutor key="incident" stage="incident" />
                {hasAdvancedWorkspace && <p className="inv-accuracy">هذا التحقيق يتضمن مركز تحليل متقدمًا يضم {workspace.events.length} سجلًا متسلسلًا ودفتر فرضيات ومقارنة بين الأدلة المثبّتة. يظل نظام نقاطك الحالي دون تغيير.</p>}

                <button className="primary-button" onClick={() => changeAttempt({ ...attempt, step: 1 })}>
                  ابدأ التحليل <span>←</span>
                </button>
              </div>
            )}

            {step === 1 && (
              <div className="inv-step">
                <p className="inv-line">
                  <span className="green">$</span> {caseData.logCommand}
                </p>

                <h1 className="inv-question" id="evidence-task">
                  <span className="yellow">!</span> {caseData.evidenceQuestion}
                </h1>
                {guidedLogin ? <p className="inv-task-guidance">افتح أحداث الخط الزمني وثبّت السجلات التي تدعم قرارك. قارن التوقيت والمصدر قبل اختيار الإجابة.</p>
                  : hasAdvancedWorkspace && details.difficulty === "beginner" && <p className="inv-task-guidance">اقرأ السجل الأساسي أدناه، ثم اختر الدليل. يمكنك فتح أدوات التحليل الإضافية للمقارنة وتدوين فرضيتك.</p>}

                {workspaceFirst ? <InvestigationWorkspace caseId={caseData.id} syncUid={syncUid} guided={guidedLogin}
                  caseLogLines={guidedLogin ? caseData.logLines : undefined}
                  onPinsChange={guidedLogin ? rememberWorkspacePins : undefined} /> : primaryLog}
                {hasAdvancedWorkspace && !workspaceFirst && <details className="inv-workspace-disclosure">
                  <summary>أدوات تحليل إضافية: الخط الزمني ودفتر الفرضيات</summary>
                  <InvestigationWorkspace caseId={caseData.id} syncUid={syncUid} />
                </details>}

                <ContextTutor key="evidence" stage="evidence" />
                <p className="inv-accuracy" role="status">دقة تحليل الأدلة: {investigationScore}/100 · كل خيار دليل خاطئ مختلف −10 · الحد الأدنى 40</p>
                <div className="inv-options">
                  {evidenceOptions.map((opt) => (
                    <button
                      key={opt.id}
                      className={`inv-option ${
                        selectedEvidence?.id === opt.id ? "selected" : ""
                      } ${
                        evidenceChecked && selectedEvidence?.id === opt.id
                          ? opt.correct
                            ? "correct"
                            : "incorrect"
                          : ""
                      }`}
                      aria-pressed={selectedEvidence?.id === opt.id}
                      onClick={() => {
                        changeAttempt({ ...attempt, selectedEvidenceId: opt.id, evidenceChecked: false });
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {selectedEvidence && !evidenceChecked && (
                  <button
                    className="primary-button"
                    onClick={confirmEvidence}
                  >
                    تأكيد الاختيار <span>←</span>
                  </button>
                )}

                {evidenceChecked && (
                  <>
                    <p className="inv-feedback" role="status">
                      {selectedEvidence.correct
                        ? caseData.evidenceFeedbackCorrect
                        : caseData.evidenceFeedbackIncorrect}
                    </p>
                    {selectedEvidence.correct && <button className="primary-button" onClick={() => changeAttempt({ ...attempt, step: 2 })}>
                      المتابعة إلى القرار <span>←</span>
                    </button>}
                  </>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="inv-step">
                <p className="inv-line">
                  <span className="green">$</span> decision --required
                </p>

                <p className="inv-question">
                  <span className="yellow">!</span> {caseData.decisionQuestion}
                </p>

                <ContextTutor key="decision" stage="decision" />
                <p className="inv-accuracy" role="status">تقييم الإجراء: من 0 إلى 40 نقطة حسب جودة القرار · الاختيار نهائي لهذه المحاولة</p>
                <div className="inv-options">
                  {decisionOptions.map((d) => (
                    <button
                      key={d.id}
                      className={`inv-option ${
                        selectedDecision?.id === d.id ? "selected" : ""
                      } ${decisionChecked && selectedDecision?.id === d.id ? "incorrect" : ""}`}
                      aria-pressed={selectedDecision?.id === d.id}
                      onClick={() => changeAttempt({ ...attempt, selectedDecisionId: d.id })}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>


                {selectedDecision && !decisionChecked && (
                  <button className="primary-button" onClick={confirmDecision}>
                    تنفيذ القرار <span>←</span>
                  </button>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="inv-step inv-result">
                <p className="inv-line">
                  <span className="green">✓</span> investigation --closed
                </p>

                <div className="inv-score-box">
                  <span className="incident-label">النتيجة</span>
                  <p>تقييم دقة تحليل الأدلة: {investigationScore} / 100 · {wrongEvidenceIds.length} خيارات أدلة خاطئة مختلفة</p>
                  <strong>{totalScore} / 70</strong>
                  {awardInfo && <p className="inv-accuracy" role="status">نقاط الخبرة المكتسبة: +{awardInfo.earnedXP} XP · {awardInfo.earnedXP > 0 ? "احتُسب تحسّن أفضل نتيجة فقط." : "لم تتحسّن أفضل نتيجة؛ سُجلت المحاولة دون نقاط إضافية."}</p>}
                  <small>تم حل الحادثة {caseData.id}</small>
                </div>

                {!review && <p className="inv-outcome">{selectedDecision.outcome}</p>}

                {review && <section className="inv-review" aria-labelledby="analyst-review-title">
                  <div className="inv-review-heading"><div><span className="incident-label">بعد إغلاق التحقيق</span><h2 id="analyst-review-title">مراجعة المحلّل</h2></div><button type="button" className="secondary-button inv-report-button" onClick={downloadReport}>تنزيل تقرير التحقيق</button></div>
                  <dl className="inv-review-choices">
                    <div><dt><span>الدليل الذي اخترته</span><strong>{review.evidence.points} / 30</strong></dt><dd><p>{review.evidence.label}</p><p className="inv-review-feedback">{review.evidence.feedback}</p></dd></div>
                    <div><dt><span>قرار الاستجابة</span><strong>{review.decision.points} / 40</strong></dt><dd><p>{review.decision.label}</p><p className="inv-review-feedback">{review.decision.outcome}</p></dd></div>
                  </dl>
                  {reviewPins && <GuidedLoginReview events={workspace.events} pinnedIds={reviewPins} />}
                  <div className="inv-review-next"><h3>ما الذي تراجعه في المحاولة القادمة؟</h3><ul>{review.nextSteps.map(item => <li key={item}>{item}</li>)}</ul></div>
                  <p className="inv-review-note">التقرير يصف هذه المحاولة في محاكاة تعليمية، ويستخدم سجل هذا المتصفح أو الجلسة.</p>
                  <p className="inv-report-status" role="status" aria-live="polite">{reportStatus}</p>
                </section>}

                <BlackBoxResult caseId={caseData.id} score={totalScore} />

                {resultInfo && <div className="inv-personal-record" aria-label="سجل هذه القضية">
                  <div><span>أفضل نتيجة</span><strong>{resultInfo.bestScore} / 70</strong></div>
                  <div><span>المحاولات المسجّلة</span><strong>{resultInfo.attempts}</strong></div>
                </div>}

                {awardInfo?.leveledUp && (
                  <div className="inv-levelup">
                    <span>🎉 وصلت إلى مستوى جديد</span>
                    <strong>
                      المستوى {awardInfo.newLevel.level} — {awardInfo.newLevel.title}
                    </strong>
                  </div>
                )}

                {awardInfo && (
                  <div className="inv-total-xp">
                    <div className="inv-total-xp-row">
                      <span>رصيدك الحالي</span>
                      <strong>
                        المستوى {awardInfo.newLevel.level} · {awardInfo.newLevel.title}
                      </strong>
                    </div>
                    <div className="inv-total-bar">
                      <div style={{ width: `${awardInfo.newLevel.progress}%` }}></div>
                    </div>
                    <span className="inv-total-count">
                      {awardInfo.newXP}{" "}
                      {awardInfo.newLevel.next
                        ? `/ ${awardInfo.newXP + awardInfo.newLevel.xpForNext} XP`
                        : "XP · أعلى مستوى"}
                    </span>
                  </div>
                )}

                <div className="inv-actions">
                  <button className="secondary-button" onClick={restart}>
                    إعادة المحاولة
                  </button>
                  <button className="primary-button" onClick={onNext}>
                    تحقيق آخر <span aria-hidden="true">←</span>
                  </button>
                </div>
                <aside className="launch-partner inv-next-skill" aria-labelledby="next-skill-title">
                  <h2 id="next-skill-title">خطوة عملية بعد التحليل</h2>
                  <p>حوّل ما تعلّمته إلى تدريب منظّم، ووثّق النتائج والملاحظات في BlackBox-Lab.</p>
                  <a href={partner.url} target="_blank" rel="noopener" onClick={() => trackEvent("partner_click", { destination: "blackbox", context: "case_result" })}>{partner.label} ↗</a>
                  <small>تنفيذ الأدوات يتم في مختبرك المحلي؛ الموقع ينظّم خطوات التدريب.</small>
                </aside>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default Investigation;
