import test from "node:test";
import assert from "node:assert/strict";
import {HUNTS,huntSearch,assessHunt} from "../src/data/threatHunting.js";
test("each scenario yields a distinct evidence chain and perfect score for a bounded conclusion",()=>{
 for(const h of HUNTS){
  assert.equal(huntSearch(h.id).length,12);
  const filtered=huntSearch(h.id,{host:h.asset});
  assert.deepEqual(filtered.map(r=>r.id),h.chain);
  const answer={asset:h.asset,verdict:"investigate",evidence:h.chain};
  assert.equal(assessHunt(h.id,answer).score,100);
  assert.equal(assessHunt(h.id,{...answer,verdict:"confirmed"}).score,80);
  assert.equal(assessHunt(h.id,{...answer,evidence:[...h.chain].reverse()}).score,85);
  assert.equal(assessHunt(h.id,{...answer,evidence:[...h.chain,h.events.find(r=>!h.chain.includes(r.id)).id]}).score,77);
  assert.throws(()=>assessHunt(h.id,{...answer,evidence:[...h.chain,h.chain[0]]}));
  assert.throws(()=>assessHunt(h.id,{...answer,evidence:["unknown"]}));
 }
});
test("scope, text matching and combined filters are deterministic; invalid filters rejected",()=>{
 assert.deepEqual(huntSearch("TH-01",{host:"ws-24",text:"session=s24"}).map(r=>r.id),["H103","H105","H107","H110"]);
 assert.deepEqual(huntSearch("TH-02",{source:"proxy",host:"WS-36"}).map(r=>r.id),["H207","H209","H211"]);
 assert.equal(huntSearch("TH-01",{text:"H201"}).length,0);
 assert.throws(()=>huntSearch("unknown"));
 assert.throws(()=>huntSearch("TH-01",{eval:"anything"}));
 assert.throws(()=>huntSearch("TH-01",{text:"x".repeat(121)}));
 assert.throws(()=>assessHunt("TH-02",{asset:"WS-36",verdict:"investigate",evidence:["H103"]}));
});
