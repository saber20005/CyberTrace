// Synthetic, read-only incident. No OS/network integration or browser persistence.
const sources = {
  "auth.log": [
    "1 | 10:41 login SUCCESS user=training src=192.0.2.17",
    "2 | 10:42 mfa DENIED user=training src=198.51.100.23",
    "3 | 10:43 mfa DENIED user=training src=198.51.100.23",
    "4 | 10:44 mfa SUCCESS user=training src=198.51.100.23 session=LAB-44",
    "5 | 10:44 login SUCCESS user=training src=198.51.100.23 session=LAB-44"
  ],
  "audit.log": [
    "6 | 10:46 file DOWNLOAD artifact=training-payroll.csv session=LAB-44",
    "7 | 10:47 change approval=not-found session=LAB-44",
    "8 | 10:48 owner-confirmation=pending session=LAB-44"
  ]
};
const reference = "تكرار رفض المصادقة متعددة العوامل ثم نجاحها من مصدر آخر، وارتباط تنزيل ملف التدريب بالجلسة نفسها، يدعمان الاشتباه في الاستيلاء على الحساب. غياب موافقة موثقة وتأكيد المالك يزيدان الحاجة للتحقق، لكن السجل وحده لا يثبت هوية المهاجم أو أن الملف سُرّب. راجع المالك وسجلات الجلسة والتفويض، واحفظ الأدلة قبل احتواء متناسب.";
const files = Object.keys(sources);
const lineNumber = line => Number(line.split(" | ")[0]);
export function createFallback() {
  const inspected = new Set();
  let submitted = false;
  const complete = () => files.every(name => sources[name].every(line => inspected.has(lineNumber(line))));
  const state = () => ({inspected: [...inspected].sort((a,b)=>a-b), complete: complete(), submitted});
  function read(lines) {
    for (const line of lines) inspected.add(lineNumber(line));
    return lines.join("\n") || "لا توجد أسطر مطابقة.";
  }
  function run(raw) {
    const command = typeof raw === "string" ? raw.trim() : "";
    if (command.length > 200) return "الأمر طويل جدًا.";
    if (command === "help") return "help | ls | cat <file> | grep <literal> <file> | clear";
    if (command === "ls") return files.join("  ");
    const cat = /^cat\s+(\S+)$/.exec(command);
    if (cat) return files.includes(cat[1]) ? read(sources[cat[1]]) : "الملف غير موجود.";
    const grep = /^grep\s+(.+?)\s+(\S+)$/.exec(command);
    if (grep) {
      if (!files.includes(grep[2])) return "الملف غير موجود.";
      const term = grep[1].replace(/^(['"])(.*)\1$/, "$2");
      if (!term.trim()) return "اكتب كلمة بحث حرفية.";
      return read(sources[grep[2]].filter(line => line.includes(term)));
    }
    return "الأمر غير مدعوم في المحاكاة. اكتب help.";
  }
  function submit(report) {
    if (submitted) return {ok:false,message:"تم تسليم التقرير بالفعل."};
    if (!complete()) return {ok:false,message:"افحص جميع أسطر السجلين أولًا."};
    if (typeof report !== "string" || report.trim().length < 30 || report.length > 2000) return {ok:false,message:"اكتب تقريرًا من 30 إلى 2000 محرف."};
    const cited = [...report.matchAll(/\[([0-9]+)\]/g)].map(match=>Number(match[1]));
    if (cited.some(n=>!inspected.has(n)) || !files.every(name=>sources[name].some(line=>cited.includes(lineNumber(line))))) {
      return {ok:false,message:"أدرج مرجعًا مفحوصًا من كل سجل بصيغة [رقم]."};
    }
    submitted = true;
    return {ok:true,message:"تم استلام تقريرك محليًا. راجع المرجع التحليلي.",reference};
  }
  return {run,submit,state};
}
