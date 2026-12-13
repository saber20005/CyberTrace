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

export const extendedCases = {
 forensics: [{
  title:"تحقيق جنائي رقمي — سلامة ملف الأدلة",
  lines:[
   ["08:10 artifact=weekly.csv source=host-07 snapshot=S1 mode=0640","خط أساس اصطناعي."],
   ["08:16 artifact=weekly.csv source=host-07 snapshot=S2 mode=0666","تغير الصلاحية لا يثبت تغير المحتوى."],
   ["08:16 session=svc-maint action=mode-change artifact=weekly.csv","سجل حدث مرتبط بالجلسة."],
   ["08:25 approval=not-found artifact=weekly.csv","لا تتوفر موافقة موثقة."],
   ["09:00 copy=A artifact=weekly.csv sha256=8a1bc34f38b182ff31aaad018b51ab39a013ea7c6bd88159fa8c74e418d24f03","قيمة تجزئة مسجلة اصطناعيًا."],
   ["09:10 copy=B artifact=weekly.csv sha256=8a1bc34f38b182ff31aaad018b51ab39a013ea7c6bd88159fa8c74e418d24f03","تطابق القيم المسجلة."],
   ["09:00 custody copy=A from=collector to=analyst record=C01","سجل نقل."],
   ["09:10 custody copy=B from=unknown to=analyst record=missing","فجوة في سلسلة الحيازة."]
  ],
  explanation:"تغير صلاحيات الملف يزيد خطر الوصول غير المصرح به لكنه لا يثبت تغير المحتوى. تطابق قيم التجزئة المسجلة لا يكفي لإثبات سلامة سلسلة الحيازة؛ تحقق من مصدر النسخ وطريقة حساب التجزئة وسجل النقل المفقود. لا تتعامل مع القيم الاصطناعية كقياس حقيقي."
 }],
 web: [{
  title:"تحقيق الويب — مراجعة قرار التحكم في الوصول",
  lines:[
   ["11:00 request=R101 user=alice resource=17 status=200","استجابة ناجحة."],
   ["11:01 request=R102 user=alice resource=18 status=200","استجابة ناجحة تحتاج سياقًا."],
   ["11:02 request=R103 user=alice resource=19 status=403","رفض مسجل."],
   ["R101 owner=alice decision=allow","تطابق المالك."],
   ["R102 owner=bob decision=missing","غياب قرار التحقق."],
   ["R103 owner=carol decision=deny","رفض واضح."],
   ["R102 records_returned=1 response-content=not-retained","لا يتوفر محتوى الاستجابة."],
   ["11:05 change=CHG-410 approved route=report-list scope=layout-only","تغيير معتمد محدود النطاق."]
  ],
  explanation:"تشير مطابقة R102 بين سجلات الطلب والمالك والتطبيق إلى خلل محتمل في التحقق من صلاحية الوصول إلى الكائن. لا يثبت رمز 200 وحده إفشاء محتوى بعينه. راجع سجلات التطبيق وفرض التحقق الخادمي من الملكية لكل طلب واختبر المنع في بيئة مصرح بها."
 }]
};
