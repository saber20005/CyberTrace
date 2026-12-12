export const cases = [
  {
    title: "الحالة 1 — التنبيه على حساب التدريب",
    context: "سجلات مصادقة وإدارة تغييرات من بيئة تدريب خيالية. راجع التطابق بين الأحداث.",
    lines: [
      ["09:01 demo login FAILED src=192.0.2.10", "يدعم وقوع محاولة دخول فاشلة من المصدر المسجل، ولا يثبت هوية الشخص أو نيته."],
      ["09:02 demo login FAILED src=192.0.2.10", "يدعم تكرار الفشل من المصدر نفسه، ولا يثبت هجوم تخمين كلمات مرور."],
      ["09:03 demo login SUCCESS src=192.0.2.10", "يدعم نجاح المصادقة بعد الفشل، ولا يثبت أن صاحب الحساب هو من دخل."],
      ["09:04 change CHG-104 approved training-login-test src=192.0.2.10 window=09:00-09:10", "يدعم وجود اختبار مجدول ومعتمد يطابق المصدر والوقت، لكنه لا يثبت وحده أن كل نشاط الحساب مشروع."]
    ],
    hint: "ابحث عن سطر يضيف سياقًا مستقلًا للوقت والمصدر، ولا تعتمد على عدد المحاولات وحده.",
    explanation: "نشاط مشروع مرجّح: سجل تغيير معتمد يطابق نافذة الاختبار والمصدر. راجع تنفيذ الاختبار مع مالكه قبل إغلاق التنبيه؛ نجاح المصادقة ليس إثباتًا قاطعًا لهوية المستخدم.",
    expected: "legitimate"
  },
  {
    title: "الحالة 2 — التنبيه على حساب التدريب",
    context: "بيئة خيالية أخرى، بالتنبيه نفسه. يوجد سجل تدقيق مستقل بعد المصادقة.",
    lines: [
      ["09:01 demo login FAILED src=198.51.100.22", "يدعم محاولة فاشلة من المصدر المسجل، ولا يثبت أن المصدر خبيث."],
      ["09:02 demo login FAILED src=198.51.100.22", "يدعم تكرار الفشل، ولا يثبت بمفرده اختراق الحساب."],
      ["09:03 demo login SUCCESS src=198.51.100.22", "يدعم نجاح المصادقة بعد الفشل، ولا يثبت شرعية الجلسة أو اختراقها."],
      ["09:04 audit demo recovery-email CHANGED session=login-0903 approved-change=not-found", "يدعم حدوث تغيير حساس مرتبط بالجلسة دون سجل تغيير معتمد متاح، ولا يثبت أن التغيير غير مصرح به قطعًا أو أن الحساب سُرق."]
    ],
    hint: "قارن التنبيه بالنشاط اللاحق للجلسة. غياب سجل الموافقة لا يعني تلقائيًا غياب الموافقة.",
    explanation: "حادث محتمل يستحق التحقيق: نجاح المصادقة تلاه تغيير حساس مرتبط بالجلسة دون موافقة موثقة متاحة. تحقق من صاحب الحساب وسجلات الجلسة والموافقة قبل الجزم أو اتخاذ إجراء.",
    expected: "suspect"
  }
];
export function validResponse(caseIndex, line, supports, limits, decision) {
  return Number.isInteger(caseIndex) && !!cases[caseIndex] &&
    Number.isInteger(line) && line >= 0 && line < cases[caseIndex].lines.length &&
    [supports, limits].every(value => typeof value === "string" && value.trim().length >= 5 && value.length <= 500) &&
    ["legitimate", "suspect", "uncertain"].includes(decision);
}
export function decisionText(caseIndex, decision) {
  return decision === cases[caseIndex].expected
    ? "قرارك الأولي يتوافق مع ترجيح الحالة، وليس حكمًا نهائيًا."
    : "قارن قرارك بترجيح الحالة أعلاه: قد تحتاج إلى دليل إضافي أو مراجعة السياق.";
}

/** Network extension: all addresses and domains are documentation-only. */
export const networkCases = [{
 title:"تحقيق الشبكة — مراجعة اتصال غير معتاد",
 context:"بيئة تدريب اصطناعية.",
 lines:[
  ["10:00 client=192.0.2.15 query=updates.example answer=198.51.100.20","استعلام DNS لا يثبت إنشاء جلسة."],
  ["10:01 client=192.0.2.15 query=sync-check.example answer=198.51.100.21","يحدد نتيجة الاستعلام المسجلة."],
  ["10:02 client=192.0.2.30 query=updates.example answer=198.51.100.20","حركة أخرى للمقارنة."],
  ["10:01 src=192.0.2.15 dst=198.51.100.21 port=443 bytes_out=48000 bytes_in=620","يصف حجم الحركة، لا محتواها."],
  ["10:03 src=192.0.2.15 dst=198.51.100.21 port=443 bytes_out=51000 bytes_in=640","تكرار التدفق في الالتقاط الاصطناعي."],
  ["10:02 src=192.0.2.30 dst=198.51.100.20 port=443 bytes_out=310 bytes_in=9200","تدفق آخر للمقارنة."],
  ["09:50 CHG-205 approved destination=updates.example purpose=software-update","نطاق تغيير مصرح به."],
  ["10:05 analyst-note destination=sync-check.example owner=unknown approval=not-found","غياب توثيق متاح لا يثبت غياب الموافقة."],
  ["10:06 asset=192.0.2.15 role=workstation inventory=managed","سياق الجهاز."],
  ["10:07 endpoint=192.0.2.15 process=unresolved telemetry=partial","بيانات الطرفية غير مكتملة."]
 ],
 explanation:"التدفقات المتكررة إلى 198.51.100.21 تستحق التحقيق؛ اربط استعلام DNS وحركة الشبكة وسجل التغيير وسجل الجهاز. ارتفاع bytes_out لا يثبت تسريبًا لأن المحتوى وهوية العملية غير متاحين. تحقّق من مالك الخدمة والعملية وسجلات الجلسة؛ أي احتواء يجب أن يكون مبررًا ومحدودًا دون تعطيل التحديثات المصرح بها."
}];
