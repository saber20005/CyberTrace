const scenarios=Object.freeze({auth:"auth",network:"network",linux:"forensics",web:"web"});
export function acceptInstitutionalAttempt(record){
 if(record?.schemaVersion!==1||record.role!=="student"||record.provenance!=="student-authored-unverified-execution"||!Object.hasOwn(scenarios,record.scenario)||!["blackbox_submitted","submitted","graded"].includes(record.state)||!Number.isSafeInteger(record.deadlineMs)||record.blackbox?.executionVerified!==false)throw Error("attempt unavailable");
 if(record.state!=="blackbox_submitted"&&record.cybertrace?.executionVerified!==false)throw Error("receipt unavailable");
 return {...record,terminalScenario:scenarios[record.scenario]};
}
export function joinInstitutionalReports(reports){
 if(!Array.isArray(reports)||!reports.length||reports.length>2||reports.some(r=>typeof r!=="string"||r.trim().length<30||r.length>1900))throw Error("incomplete reports");
 const result=reports.map((r,i)=>"الحالة "+(i+1)+"\n"+r.trim()).join("\n\n");
 if(result.length>4000)throw Error("report too large");
 return result;
}
