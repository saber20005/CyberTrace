package dev.education.pilot;
final class MobileContent {
 static final String WEBSITE="https://cybertracelab.dev/";
 static final String LIBRARY="التحقيقات";
 static final String TRACK="مسار أساسيات التحقيق الرقمي";
 static final String HERO="حلّل الأدلة. اربط الأحداث.";
 static final String INTRO="تدرّب على قراءة الأدلة وبناء فرضيات مدعومة بسيناريوهات اصطناعية.";
 static final String TITLE="غرفة التحقيق: الخط الزمني";
 static final String BRIEF="أعد بناء الخط الزمني للحادثة الخيالية. أضف الأحداث من الأقدم إلى الأحدث ثم راجع ترتيبك.";
 static final String REASON="الترتيب الصحيح E01 ثم E02 ثم E03. ترتيب الزمن وحده لا يثبت سبب الحادثة.";
 static final String[] TAGS={"تحليل الخط الزمني","حفظ الأدلة","الاستجابة للحوادث","بصمة الدليل","ربط السجلات","التقرير الرقمي"};
 static final String[] DESCRIPTIONS={"ترتيب الأحداث حسب وقت وقوعها","توثيق المصدر والحفاظ على الأصل","فصل الفرضيات عن الحقائق","مقارنة بصمات النسخ","التحقق من السياق والمعرفات","توثيق الوقائع وحدود الاستنتاج"};
 static final String[] EVENTS={"09:05  •  E03  •  مراجعة التنبيه","09:01  •  E01  •  تسجيل حدث","09:03  •  E02  •  إنشاء تنبيه"};
 static final int[] EXPECTED={1,2,0};
}

// Fixed local lesson actions; no system execution, file IO or network.
final class GuidedLab {
 static final String TITLE="غرفة فرز الأدلة",BRIEF="صنّف ثلاث عبارات من حادثة اصطناعية إلى واقعة أو فرضية أو ادعاء غير مدعوم.";
 static final String[] PROMPTS={"E01: يظهر في سجل التدريب دخول فاشل عند 09:01.","E02: قد تكون المحاولة مرتبطة باستخدام حساب دون تصريح.","E03: تم تسريب كل البيانات؛ لا توجد قرينة على نقلها."},EXPECTED={"واقعة","فرضية","غير مدعوم"},OUTPUTS={"السجل يدعم وقوع محاولة فاشلة.","هذا احتمال يحتاج إلى قرائن أخرى.","لا دليل على نقل البيانات."};
 private int step;
 int step(){return step;}
 boolean complete(){return step==EXPECTED.length;}
 void restore(int value){step=value>=0&&value<=EXPECTED.length?value:0;}
 String submit(String input){if(complete()||input==null||input.length()>80||!EXPECTED[step].equals(input.trim()))return null;return OUTPUTS[step++];}
}
