const evidenceGroups = [
  ["دخول من مصدر ثانٍ", ["evt-03", "evt-04"]],
  ["رفضان للمصادقة ثم نجاحها", ["evt-06", "evt-07", "evt-09"]],
  ["تنزيل ملف الرواتب من الحساب نفسه", ["evt-11"]],
];

export default function GuidedLoginReview({ events, pinnedIds }) {
  const pinned = events.filter(event => pinnedIds.includes(event.id));
  return <section className="inv-guided-review" aria-labelledby="guided-review-title">
    <h3 id="guided-review-title">مراجعة القرار بالأدلة</h3>
    <h4>ما الذي يبرّر الاحتواء والتحقق؟</h4>
    <ol className="inv-review-signals">
      {evidenceGroups.map(([label, ids]) => <li key={label}>
        <strong>{label}</strong>
        <ul>
          {events.filter(event => ids.includes(event.id)).map(event => <li key={event.id}>
            <bdi dir="ltr">{event.time}</bdi> · {event.title}
            {pinnedIds.includes(event.id) && <span className="inv-review-pin">مثبّت في دفترك</span>}
          </li>)}
        </ul>
      </li>)}
    </ol>
    <details>
      <summary>الأدلة المثبّتة في دفترك عند إغلاق المحاولة ({pinned.length})</summary>
      {pinned.length ? <ul>
        {pinned.map(event => <li key={event.id}><bdi dir="ltr">{event.time}</bdi> · {event.title}</li>)}
      </ul> : <p>دفتر هذه القضية خالٍ من الأدلة المثبّتة.</p>}
    </details>
    <h4>ما الذي بقي غير محسوم؟</h4>
    <p>تُظهر السجلات نشاط الحساب. ما زلنا بحاجة إلى معرفة من وافق على طلب المصادقة وأي جلسة نفّذت التنزيل.</p>
    <h4>خطوة التحقق التالية</h4>
    <p>تواصل مع صاحب الحساب عبر قناة موثوقة لتأكيد طلب المصادقة. اطلب معرّف جلسة التنزيل وقارنه بمعرّف جلسة الدخول.</p>
  </section>;
}
