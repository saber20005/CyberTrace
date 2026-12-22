import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("desktop navigation rail applies across all non-focus routes including auth", () => {
  const css = read("../src/components/AppNavigation.css");
  assert.match(css, /\.ct-site-shell\[data-app-navigation\]\s*\{padding-inline-start:14rem\}/);
  assert.match(css, /\.ct-site-shell\[data-app-navigation\]\s+\.ct-app-dock\s*\{/);
  assert.doesNotMatch(css, /\.ct-site-shell\[data-ct-view=home\]\s+\.ct-app-dock/);
});

test("RTL/Bidi isolation and accessible heading fixes stay in place", () => {
  const auth = read("../src/pages/Auth.jsx");
  const authCss = read("../src/pages/Auth.css");
  const tour = read("../src/pages/WelcomeTour.jsx");
  const inv = read("../src/pages/Investigation.jsx");
  const invCss = read("../src/pages/Investigation.css");
  assert.match(auth, /<p className="auth-line" dir="ltr">/);
  assert.match(authCss, /\.auth-line\s*\{[^}]*direction:\s*ltr;/);
  assert.match(tour, /<strong dir="ltr">\{step\+1\} \/ 5<\/strong>/);
  assert.match(inv, /<span className="inv-header-uri" dir="ltr">cybertrace:\/\/investigation\/\{caseData\.id\}<\/span>/);
  assert.match(inv, /<h1 className="inv-question" id="evidence-task">/);
  assert.match(invCss, /\.inv-header-uri\s*\{[^}]*white-space:\s*nowrap;/);
});
