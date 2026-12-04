import { useState } from "react";
import { getCaseResults, getCompletedCaseIds } from "../utils/caseProgress";
import { buildCaseDrafts, buildCaseGroupRecords, validLearnerName, DRAFT_NOTICE } from "../utils/certificateDrafts";
import { buildCertificateTrainingCurriculum } from "../data/certificationCurriculum";
import { getCaseDetails } from "../data/caseCatalog";
import logo from "../assets/logo.svg";
import "./Certificates.css";

export default function Certificates({ embedded = false, cases, onHome, onLibrary, onPro, onJointPreview }) {
  const [name, setName] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const results = getCaseResults();
  const groups = buildCaseGroupRecords(cases, results);
  const recorded = new Map(buildCaseDrafts(cases, results).map(item => [item.id, item]));
  const historical = new Set(getCompletedCaseIds());
  const completedGroups = groups.filter(group => group.complete);
  const curriculum = buildCertificateTrainingCurriculum(cases);
  const selected = groups.find(group => group.id === selectedId);
  const selectedCases = selected ? cases.filter(item => getCaseDetails(item).category === selected.id) : [];
  const chosen = selected?.complete ? selected : null;
  const ready = Boolean(chosen && validLearnerName(name));
  const date = chosen ? new Intl.DateTimeFormat("ar", { dateStyle: "long" }).format(new Date(chosen.at)) : "";

  return <div className="ct-certificate-page" dir="rtl">
    {!embedded && <header className="ct-cert-nav ct-cert-screen">
      <button type="button" onClick={onHome}><img src={logo} alt="" /> CyberTrace</button>
      <nav aria-label="التنقل من الشهادات">
        <button type="button" onClick={onLibrary}>مكتبة التحقيقات</button>
        <button type="button" onClick={onPro}>الخطة الموحدة</button>
      </nav>
    </header>}
    <main className="ct-cert-main">
      <section className="ct-cert-intro ct-cert-screen">
        <span className="ct-cert-eyebrow">CYBERTRACE / CERTIFICATE CENTER</span>
        <h1>مركز الشهادات</h1>
        <p>أكمل جميع تحقيقات المجموعة التدريبية لتحصل على إفادة واحدة قابلة للحفظ PDF. هذه المرحلة ليست نظام شهادات موثقة.</p>
        <p className="ct-cert-warning" role="note">{DRAFT_NOTICE}</p>
      </section>
      <section className="ct-cert-curriculum ct-cert-screen" aria-labelledby="ct-cert-curriculum-title">
        <span className="ct-cert-eyebrow">CERTIFICATION PREPARATION / NOT AN ISSUED CREDENTIAL</span>
        <h2 id="ct-cert-curriculum-title">خطط التدريب المؤهِّلة لكل مجموعة</h2>
        <p>هذه ثماني مجموعات من التحقيقات التدريبية الموجودة فعليًا. فتح الحالات وتسجيل نقاطها داخل المتصفح للتعلم فقط؛ إصدار شهادة موثّقة يتطلب تقييمًا مستقلًا على الخادم، وربط هوية صحيحًا، وسجل إصدار قابلًا للتحقق والإلغاء.</p>
        <div className="ct-cert-curriculum-grid">
          {curriculum.map(item => <details key={item.id} className="ct-cert-curriculum-item">
            <summary><strong>{item.title}</strong><span>{groups.find(group => group.id === item.id)?.completedCases ?? 0} من {item.count} تحقيقات مكتملة بنتائج</span></summary>
            <div className="ct-cert-curriculum-body">
              <p><strong>المهارة المطلوبة:</strong> {item.goals.outcome}</p>
              <p><strong>التطبيق العملي:</strong> {item.goals.practice}</p>
              <h3 className="ct-cert-workshop-heading">ورشة تطبيقية موجّهة</h3>
              <ol className="ct-cert-workshop-steps">{item.goals.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
              <p><strong>مخرجات التدريب:</strong> {item.goals.deliverable}</p>
              <p><strong>معيار مراجعة التقرير:</strong> {item.goals.acceptance}</p>
              <p className="ct-cert-training-disclaimer">هذه إرشادات ومخرجات مقترحة للتدريب على بيانات اصطناعية، وليست فحصًا خادميًا أو قبولًا مستقلًا للأدلة.</p>
              <p><strong>الحالات التي تتدرب عليها:</strong></p>
              <ul>{item.cases.map(itemCase=><li key={itemCase.id}><code dir="ltr">{itemCase.id}</code> — {itemCase.title}</li>)}</ul>
              <button type="button" onClick={onLibrary}>فتح مكتبة التحقيقات ←</button>
            </div>
          </details>)}
        </div>
        <p className="ct-cert-curriculum-note">للجانب العملي المكمل: <a href="https://blackboxlab.dev/evidence-labs.html" target="_blank" rel="noopener noreferrer">ورش BLACKBOX لتحليل الأدلة</a> و<a href="https://github.com/saber20005/BlackBox-Lab/tree/main/training-kit/blackbox-network" target="_blank" rel="noopener noreferrer">مختبر Nmap المعزول</a>. لا يُمنح اعتماد تلقائي بمجرد زيارة هذه الروابط.</p>
      </section>
      <div className="ct-cert-layout">
        <section className="ct-cert-controls ct-cert-screen" aria-label="خيارات الإفادة">
          <h2>إفادات المجموعات</h2>
          <p>المجموعات المكتملة بنتائج مسجلة: <strong>{completedGroups.length} من {groups.length}</strong></p>
          <label>اختر المجموعة
            <select value={selectedId} onChange={event => setSelectedId(event.target.value)}
              aria-describedby="ct-cert-group-status">
              <option value="">— اختر المجموعة —</option>
              {groups.map(item => <option key={item.id} value={item.id}>
                {item.title} — {item.completedCases} من {item.caseCount}
              </option>)}
            </select>
          </label>
          <p id="ct-cert-group-status" className="ct-cert-small" role="status" aria-live="polite">
            {!selected ? "اختر مجموعة لعرض حالتها. لا تصدر إفادة قبل اكتمال جميع تحقيقاتها."
              : selected.complete ? "المجموعة مكتملة بنتائج مسجلة من المتصفح؛ أدخل اسمك لمعاينة الإفادة غير الموثّقة."
                : `المجموعة غير مكتملة: ${selected.completedCases} من ${selected.caseCount} تحقيقات. أكمل البقية لتفعيل الطباعة.`}
          </p>
          {selected && <section className="ct-cert-case-progress" aria-label={"نتائج مجموعة " + selected.title}>
            <h3>نتائج تحقيقات المجموعة</h3>
            <p className="ct-cert-small">يُحتسب كل تحقيق مرة واحدة. إعادة التحقيق تحسّن نتيجته؛ إكمال المجموعة يتطلب إنهاء كل التحقيقات المدرجة.</p>
            <ul>{selectedCases.map(item => {
              const result = recorded.get(item.id);
              return <li key={item.id} data-certificate-case={item.id}>
                <strong><bdi dir="ltr">{item.id}</bdi> — {getCaseDetails(item).title}</strong>
                <span>{result ? <>نتيجة مسجّلة: <bdi dir="ltr">{result.score} / 70</bdi></>
                  : historical.has(item.id) ? "إنجاز سابق دون نتيجة تفصيلية؛ أعد التحقيق لتسجيلها."
                    : "لم تُسجّل نتيجة لهذا التحقيق بعد."}</span>
              </li>;
            })}</ul>
            {!selected.complete && <button type="button" onClick={onLibrary}>فتح مكتبة التحقيقات لإكمال الباقي ←</button>}
          </section>}
          <label>الاسم للطباعة فقط
            <input type="text" autoComplete="name" maxLength={70} value={name} onChange={event => setName(event.target.value)} placeholder="اسم المتدرّب" />
          </label>
          <p className="ct-cert-small">لن يُحفظ هذا الاسم في المنصة أو يُرسل إلى الخادم.</p>
          <button type="button" className="ct-cert-action" disabled={!ready} onClick={() => { if (ready) window.print(); }}>طباعة / حفظ PDF</button>
          <p className="ct-cert-small">في نافذة الطباعة اختر «حفظ بتنسيق PDF» إذا كان متصفحك يدعم ذلك.</p>
          <div className="ct-cert-upcoming"><h3>الشهادة المشتركة والموثقة</h3><p>قيد التطوير. تتطلب تقييمًا خادميًا وإصدارًا يمكن التحقق منه؛ لا تُمنح بناءً على XP.</p><button type="button" className="ct-cert-joint-preview-link" onClick={onJointPreview}>معاينة التصميم المشترك ←</button></div>
        </section>
        <section className="ct-cert-display" aria-label="معاينة إفادة التدريب">
          <h2 className="ct-cert-screen">المعاينة</h2>
          {ready ? <article className="ct-cert-paper" aria-label="إفادة إتمام مجموعة تحقيقات تدريبية من CyberTrace">
            <div className="ct-cert-paper-heading">
              <div className="ct-cert-paper-brand">
                <img className="ct-cert-logo" src={logo} alt="" />
                <div><strong>CYBERTRACE</strong><span>INCIDENT INVESTIGATION LAB</span></div>
              </div>
              <span className="ct-cert-series" dir="ltr">TRAINING RECORD / CT</span>
            </div>
            <div className="ct-cert-paper-body">
              <div className="ct-cert-emblem" aria-hidden="true"><img src={logo} alt="" /></div>
              <p className="ct-cert-eng" dir="ltr">CERTIFICATE OF TRAINING COMPLETION</p>
              <h2>إفادة إتمام مجموعة تحقيقات</h2>
              <p className="ct-cert-lead">إفادة تعليمية لإكمال مجموعة مترابطة من التحقيقات الأمنية</p>
              <span className="ct-cert-name-label">اسم المتدرّب</span>
              <strong className="ct-cert-name">{name.trim()}</strong>
              <span className="ct-cert-section-label">المجموعة المُنجَزة</span>
              <h3>{chosen.title}</h3>
              <div className="ct-cert-facts">
                <div><span>التحقيقات المكتملة</span><strong dir="ltr">{chosen.caseCount} / {chosen.caseCount}</strong></div>
                <div><span>مجموع أفضل النتائج المسجّلة</span><strong dir="ltr">{chosen.score} / {chosen.caseCount * 70}</strong></div>
                <div><span>تاريخ آخر إنجاز مسجّل</span><strong>{date}</strong></div>
              </div>
            </div>
            <div className="ct-cert-disclaimer" role="note"><strong>إفادة تعليمية غير موثّقة</strong><p>{DRAFT_NOTICE}</p><small>لا رقم شهادة · لا رمز QR · لا توقيع رقمي</small></div>
          </article> : <div className="ct-cert-empty ct-cert-screen">اختر مجموعة مكتملة، ثم أدخل اسمك لمعاينة إفادة المجموعة.</div>}
        </section>
      </div>
    </main>
  </div>;
}
