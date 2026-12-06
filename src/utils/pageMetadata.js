import { getCaseDetails } from "../data/caseCatalog.js";
import { getSocShift, isSocShiftId } from "../data/socShiftCatalog.js";

export const SITE_ORIGIN = "https://www.cybertracelab.dev";
const HOME_TITLE = "CyberTrace | منصة التحقيقات الأمنية";
const HOME_DESCRIPTION = "CyberTrace منصة تدريب تفاعلية على التحقيق في الحوادث الأمنية وتحليل الأدلة الرقمية.";

export function describePage(route, cases = []) {
  if (route?.view === "investigation") {
    const caseData = Array.isArray(cases) ? cases.find(item => item?.id === route.caseId) : null;
    if (!caseData) return describePage({ view: "library" }, cases);
    const details = getCaseDetails(caseData);
    const url = new URL("/", SITE_ORIGIN);
    url.searchParams.set("case", caseData.id);
    return {
      title: `${details.title} | CyberTrace`,
      description: `تحقيق ${details.difficultyLabel} في ${details.categoryLabel}: ${caseData.brief}`.slice(0, 180),
      url: url.href,
      noindex: false,
    };
  }
  if (route?.view === "soc") {
    const shift = getSocShift(route.shiftId);
    return {
      title: route.shiftId ? shift.title + " | CyberTrace" : "مناوبات SOC التفاعلية | CyberTrace",
      description: "تجارب مجانية من ثلاثة مستويات لفرز تنبيهات أمنية وقرارات الاستجابة وربط الأدلة. التقييم محلي وغير موثق.",
      url: `${SITE_ORIGIN}/?view=soc${isSocShiftId(route.shiftId) ? "&shift=" + route.shiftId : ""}`,
      noindex: false,
    };
  }
  if (route?.view === "verified-soc") {
    return {
      title: "التقييم الخادمي SOC | قيد التجهيز | CyberTrace",
      description: "واجهة اختبار لمحرك تصحيح مستقل يتطلب هوية BLACKBOX وApp Check، وليست خدمة نتائج موثقة منشورة بعد.",
      url: `${SITE_ORIGIN}/?view=verified-soc`,
      noindex: true,
    };
  }
  if (route?.view === "verify-certificate") {
    return { title: "التحقق من شهادة صادرة | CyberTrace", description: "تحقق عام من سجل شهادات الخادم، وليس من الإفادات التعليمية الذاتية.", url: `${SITE_ORIGIN}/?view=verify-certificate`, noindex: true };
  }
  if (route?.view === "welcome") return {
    title: "تعرّف إلى CyberTrace | جولة تفاعلية",
    description: "جولة تعريفية اختيارية لتعلم التحقيقات ومناوبات SOC ومزايا CyberTrace.",
    url: `${SITE_ORIGIN}/?view=welcome`,
    noindex: true,
  };
  if (route?.view === "journeys") return { title:"المسارات التعليمية المشتركة | CyberTrace × BLACKBOX", description:"أربع رحلات بين التحقيقات والتدريب داخل المختبر دون نقل الحسابات أو إصدار شهادات.", url:`${SITE_ORIGIN}/?view=journeys`, noindex:false };
  if (route?.view === "certificates") {
    return { title: "مركز الشهادات | CyberTrace", description: "إفادات إتمام تدريب غير موثّقة من سجل المتصفح.", url: `${SITE_ORIGIN}/?view=certificates`, noindex: true };
  }
  if (route?.view === "joint-certificate") {
    return { title: "نموذج الشهادة المشتركة | CyberTrace × BLACKBOX", description: "معاينة تصميم فقط للشهادة المشتركة؛ ليست شهادة صادرة أو موثّقة.", url: `${SITE_ORIGIN}/?view=joint-certificate`, noindex: true };
  }
  if (route?.view === "pro") {
    return {
      title: "CyberTrace × BLACKBOX Pro | قيد التطوير",
      description: "رؤية مستقبلية لاشتراك موحد بين CyberTrace وBLACKBOX. لا توجد مدفوعات أو اشتراكات مفعّلة حاليًا.",
      url: `${SITE_ORIGIN}/?view=pro`,
      noindex: false,
    };
  }
  if (route?.view === "operations") return {title:"مركز العمليات الأمنية | CyberTrace",description:"مناوبة تدريبية ديناميكية على فرز الحوادث والاحتواء والتسليم.",url:`${SITE_ORIGIN}/?view=operations`,noindex:false};
  if (route?.view === "labs") return {title:"مكتبة المختبرات | CyberTrace",description:"محاكيات مجانية للتحقيق الجنائي وتحليل السجلات والاستجابة للحوادث.",url:`${SITE_ORIGIN}/?view=labs`,noindex:false};
  if (route?.view === "library") {
    const count = Array.isArray(cases) ? cases.length : 0;
    return {
      title: "مكتبة التحقيقات | CyberTrace",
      description: `اختر من ${count} تحقيقًا أمنيًا بالعربية، وابحث حسب المستوى والمجال، وتابع محاولاتك وأفضل نتائجك.`,
      url: `${SITE_ORIGIN}/?view=library`,
      noindex: false,
    };
  }
  return {
    title: route?.view === "auth" ? "تسجيل الدخول | CyberTrace" : HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: `${SITE_ORIGIN}/`,
    noindex: route?.view === "auth",
  };
}

export function applyPageMetadata(metadata) {
  if (typeof document === "undefined") return;
  const setMeta = (attribute, key, value) => {
    let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
    if (!element) {
      element = document.createElement("meta");
      element.setAttribute(attribute, key);
      document.head.append(element);
    }
    element.setAttribute("content", value);
  };
  document.title = metadata.title;
  setMeta("name", "description", metadata.description);
  setMeta("name", "robots", metadata.noindex ? "noindex,follow" : "index,follow");
  for (const [key, value] of Object.entries({ title: metadata.title, description: metadata.description, url: metadata.url })) {
    setMeta("property", `og:${key}`, value);
    if (key !== "url") setMeta("name", `twitter:${key}`, value);
  }
  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.setAttribute("rel", "canonical");
    document.head.append(canonical);
  }
  canonical.setAttribute("href", metadata.url);
}
