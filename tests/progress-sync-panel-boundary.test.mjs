import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL(path,import.meta.url),"utf8");
test("sync presentation uses caller actions, while App retains owner and confirmation gates",()=>{
 const panel=read("../src/components/ProgressSyncPanel.jsx"),app=read("../src/App.jsx");
 assert.match(panel,/onClick=\{enableSync\}/);
 assert.match(panel,/disabled=\{syncBusy\}/);
 assert.match(panel,/void syncNow\(\)/);
 assert.doesNotMatch(panel,/firebase|localStorage|sessionStorage|startCloudSync|setProgressOwner/);
 assert.match(app,/showSyncPrompt\(user, syncVerified\) \? <ProgressSyncPanel/);
 assert.match(app,/user \? <ProgressSyncPanel settings/);
 assert.match(app,/setProgressOwner\(firebaseUser\?\.uid \?\? null\)/);
});
