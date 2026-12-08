import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("Cairo is preferred without a late font swap",()=>{
 const css=readFileSync(new URL("../src/App.css",import.meta.url),"utf8");
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 assert.match(css,/fonts\.googleapis\.com\/css2\?family=Cairo:[^"\n]+&display=optional/);
 assert.doesNotMatch(css,/family=Cairo[^"\n]+&display=swap/);
 assert.match(html,/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com"\s*\/>/);
 assert.match(html,/<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin\s*\/>/);
});
