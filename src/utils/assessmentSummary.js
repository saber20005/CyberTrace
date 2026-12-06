export function assessmentSummary(cases,results,completedIds){
 const known=new Set(cases.map(item=>item.id));
 const completed=new Set(completedIds.filter(id=>known.has(id)));
 const scored=[...known].filter(id=>Object.hasOwn(results,id));
 for(const id of scored)completed.add(id);
 return {total:known.size,completed:completed.size,scored:scored.length,historical:completed.size-scored.length,verified:null};
}
