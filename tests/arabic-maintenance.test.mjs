import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("shared Arabic fallback and isolated command direction remain explicit",()=>{
 const tokens=read("src/styles/design-system.css");
 const investigation=read("src/pages/Investigation.css");
 assert.match(tokens,/--ct-font-mono:\s*"IBM Plex Mono",\s*"Cairo"/);
 assert.match(investigation,/\.inv-line\s*\{[^}]*direction:\s*ltr;[^}]*unicode-bidi:\s*isolate;/);
 assert.doesNotMatch(investigation,/font-family:\s*monospace;/);
 assert.doesNotMatch(read("src/components/InvestigationWorkspace.css"),/font-family:\s*monospace;/);
 assert.match(read("src/components/SiemSimulator.jsx"),/<bdi>DNS<\/bdi> و<bdi>Proxy<\/bdi>/);
});
test("maintenance retains optional font loading, development-only comparison and route scroll ownership",()=>{
 const css=read("src/App.css"),html=read("index.html"),app=read("src/App.jsx");
 assert.equal((css.match(/fonts\.googleapis\.com\/css2/g)||[]).length,1);
 assert.match(css,/family=IBM\+Plex\+Mono:[^"\n]+&display=optional/);
 assert.doesNotMatch(html,/rel="stylesheet" href="https:\/\/fonts\.googleapis\.com/);
 assert.match(read("src/pages/WelcomeTour.jsx"),/import\.meta\.env\?\.DEV && <a className="ct-tour-compare"/);
 assert.match(app,/if \(!window\.location\.hash\) window\.scrollTo\(\{ top: 0, behavior: "instant" \}\)/);
 assert.doesNotMatch(app,/trackPageView\(\);\s*window\.scrollTo/);
 assert.match(app,/setLibraryBrowse\(saved => \(\{ \.\.\.saved, scrollY: window\.scrollY/);
});
