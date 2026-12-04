// Static fictional logs; local field filtering only, no eval, network, or live SIEM.
const row=(id,time,source,host,actor,action,severity,detail)=>Object.freeze({id,time,source,host,actor,action,severity,detail});
export const EVENTS=Object.freeze([
 row('E01','09:00','auth','WS-12','mona','login-ok','low','Known workstation; MFA satisfied'),
 row('E02','09:01','auth','WS-17','analyst-17','login-fail','medium','Repeated failures from 198.51.100.21'),
 row('E03','09:02','auth','WS-17','analyst-17','login-ok','high','Unusual source 198.51.100.21; MFA approved'),
 row('E04','09:03','edr','WS-17','analyst-17','process-alert','high','Unexpected document child process'),
 row('E05','09:03','edr','FINANCE-02','backup','scheduled-job','low','Approved backup window'),
 row('E06','09:04','dns','WS-17','system','dns-query','medium','sync-check.example'),
 row('E07','09:05','proxy','WS-17','analyst-17','outbound-transfer','high','Destination sync-check.example; 8192 bytes'),
 row('E08','09:05','proxy','FINANCE-02','backup','outbound-transfer','low','Approved backup.example; 16384 bytes'),
 row('E09','09:06','iam','WS-17','analyst-17','mail-rule','high','Unexpected forwarding rule'),
 row('E10','09:07','auth','WS-12','mona','logout','low','Normal session end'),
 row('E11','09:08','dns','WS-12','system','dns-query','low','docs.example'),
 row('E12','09:09','edr','FINANCE-02','backup','job-complete','low','Backup completed')
]);
const fields=['source','host','actor','action','severity','id'];
export function searchEvents(query){
 if(typeof query!=='string'||query.length>160)throw Error('invalid-query');
 const tokens=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 if(tokens.length>8)throw Error('invalid-query');
 const terms=tokens.map(t=>{if(!t.includes('='))return [null,t];const [k,v,...rest]=t.split('=');if(rest.length||!fields.includes(k)||!v)throw Error('invalid-query');return [k,v];});
 return EVENTS.filter(r=>terms.every(([k,v])=>k?r[k].toLowerCase()===v:Object.values(r).some(x=>x.toLowerCase().includes(v))));
}
export function eventHistogram(rows){
 const bins=Object.fromEntries(['09:00','09:01','09:02','09:03','09:04','09:05','09:06','09:07','09:08','09:09'].map(t=>[t,0]));
 for(const r of rows)if(Object.hasOwn(bins,r.time))bins[r.time]++;
 return Object.entries(bins);
}
export function assessCorrelation(selected){
 if(!Array.isArray(selected)||selected.length>EVENTS.length||new Set(selected).size!==selected.length||selected.some(id=>!EVENTS.some(e=>e.id===id)))throw Error('invalid-evidence');
 const targets=['E02','E03','E04','E06','E07','E09'];
 const found=targets.filter(id=>selected.includes(id)).length;
 const noise=selected.length-found;
 return {found,total:targets.length,noise,score:Math.max(0,Math.round(found/targets.length*100)-noise*10),complete:found===targets.length&&noise===0};
}
