import {DIFFICULTIES,getCaseDetails} from "../data/caseCatalog.js";
const goals={beginner:"تمييز الأحداث المشبوهة وقراءة الأدلة الأساسية.",intermediate:"ربط السجلات واختيار إجراءات الاستجابة المناسبة.",advanced:"تحليل الحوادث المركّبة ومراجعة حدود الاستنتاج."};
export function curriculumLevels(cases,completedIds){
 const completed=new Set(completedIds);
 return DIFFICULTIES.map(level=>{
  const items=cases.filter(item=>getCaseDetails(item).difficulty===level.id);
  return {...level,goal:goals[level.id],total:items.length,done:items.filter(item=>completed.has(item.id)).length,next:items.find(item=>!completed.has(item.id))??null};
 });
}
