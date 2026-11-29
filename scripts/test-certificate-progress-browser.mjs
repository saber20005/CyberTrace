import assert from 'node:assert/strict';
import process from 'node:process';
import { mkdir, writeFile } from 'node:fs/promises';
import { CASES } from '../src/data/cases.js';
import { createPresentationServer } from './test-support/presentation-fixture.mjs';

const { chromium } = await import(process.env.CYBERTRACE_PLAYWRIGHT_MODULE || 'playwright');
const artifacts = process.env.CYBERTRACE_CERTIFICATE_ARTIFACTS || '/tmp/cybertrace-certificate-progress';
const server = await createPresentationServer();
let browser;
const report = [];

async function finishCase(page, origin, id, decisionPoints = 40) {
  const item = CASES.find(item => item.id === id);
  await page.goto(origin + '/?case=' + id, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /ابدأ التحليل/ }).click();
  await page.getByRole('button', { name: item.evidenceOptions.find(option => option.correct).label, exact: true }).click();
  await page.getByRole('button', { name: /تأكيد الاختيار/ }).click();
  await page.getByRole('button', { name: /المتابعة إلى القرار/ }).click();
  await page.getByRole('button', { name: item.decisions.find(option => option.points === decisionPoints).label, exact: true }).click();
  await page.getByRole('button', { name: /تنفيذ القرار/ }).click();
  await page.locator('.inv-result').waitFor();
}

async function expectEmailCount(page, count) {
  await page.waitForFunction(count => document.querySelector('.ct-cert-controls option[value="email"]')?.textContent.includes(`${count} من 3`), count);
  assert.equal(await page.locator('.ct-cert-controls select').inputValue(), 'email');
  assert.equal(await page.getByPlaceholder('اسم المتدرّب').inputValue(), 'محلل الاختبار');
}

try {
  await mkdir(artifacts, { recursive: true });
  await server.listen();
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await chromium.launch({ executablePath: process.env.CYBERTRACE_CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  for (const width of [390, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    const external = [], mutations = [], errors = [];
    await context.route('**/*', route => {
      const request = route.request();
      if (new URL(request.url()).origin !== origin) { external.push(new URL(request.url()).hostname); return route.abort('blockedbyclient'); }
      if (!['GET', 'HEAD'].includes(request.method())) { mutations.push(request.method()); return route.abort('blockedbyclient'); }
      return route.continue();
    });
    await context.addInitScript(origin => {
      if (location.origin === origin) localStorage.setItem('cybertrace.first-visit-tour.v1', 'done');
    }, origin);
    context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
    const center = await context.newPage();
    const training = await context.newPage();
    center.setDefaultTimeout(15000); training.setDefaultTimeout(15000);
    await center.goto(origin + '/?view=certificates', { waitUntil: 'domcontentloaded' });
    await center.locator('.ct-cert-controls select').selectOption('email');
    await center.getByPlaceholder('اسم المتدرّب').fill('محلل الاختبار');
    await expectEmailCount(center, 0);
    assert.equal(await center.locator('.ct-cert-action').isDisabled(), true);

    const first = CASES.find(item => item.id === 'INC-0512');
    const lower = first.decisions.find(option => option.points < 40).points;
    await finishCase(training, origin, first.id, lower);
    await expectEmailCount(center, 1);
    assert.match(await center.locator('[data-certificate-case="INC-0512"]').innerText(), new RegExp(`${30 + lower} / 70`));
    assert.equal(await center.locator('.ct-cert-action').isDisabled(), true);

    await finishCase(training, origin, first.id);
    await expectEmailCount(center, 1);
    await center.waitForFunction(() => document.querySelector('[data-certificate-case="INC-0512"]')?.textContent.includes('70 / 70'));
    await finishCase(training, origin, 'INC-1202');
    await expectEmailCount(center, 2);
    assert.equal(await center.locator('.ct-cert-action').isDisabled(), true);
    assert.match(await center.locator('[data-certificate-case="INC-1208"]').innerText(), /لم تُسجّل نتيجة/);
    await finishCase(training, origin, 'INC-1208');
    await expectEmailCount(center, 3);
    assert.equal(await center.locator('.ct-cert-action').isDisabled(), false, 'the final distinct investigation unlocks the group folio');
    assert.equal(await center.locator('.ct-cert-paper').count(), 1);
    assert.match(await center.locator('.ct-cert-paper').innerText(), /210 \/ 210/);
    await center.locator('.ct-cert-controls').scrollIntoViewIfNeeded();
    await center.screenshot({ path: `${artifacts}/email-complete-${width}.png` });

    // Reopening through the actual result -> library -> certificate controls
    // must read the same complete group, without the previous tab's DOM state.
    await training.locator('.inv-back').click();
    await training.locator('.ct-app-dock [data-dock-view="certificates"]').click();
    await training.locator('.ct-cert-controls select').selectOption('email');
    await training.getByPlaceholder('اسم المتدرّب').fill('محلل الاختبار');
    await expectEmailCount(training, 3);
    assert.equal(await training.locator('.ct-cert-action').isDisabled(), false);

    // Local notifications also refresh a mounted center, without remounting
    // its group selection/name. This calls the real completion persistence API.
    await center.evaluate(async () => {
      const { recordCaseResult } = await import('/src/utils/caseProgress.js');
      recordCaseResult('INC-0417', 60);
    });
    await center.waitForFunction(() => document.querySelector('.ct-cert-controls option[value="identity"]')?.textContent.includes('1 من 6'));
    await expectEmailCount(center, 3);
    const progress = await center.evaluate(() => localStorage.getItem('cybertrace_case_results:v2:guest'));
    assert.equal(JSON.parse(progress)['INC-0512'].attempts, 2);
    assert.equal(JSON.parse(progress)['INC-0512'].bestScore, 70);

    await center.evaluate(() => { window.__certificatePrints = 0; window.print = () => window.__certificatePrints++; });
    await center.locator('.ct-cert-action').click();
    assert.equal(await center.evaluate(() => window.__certificatePrints), 1);
    await center.emulateMedia({ media: 'print' });
    assert.equal(await center.locator('.ct-cert-paper').isVisible(), true);
    assert.equal(await center.locator('.ct-cert-controls').isVisible(), false);
    const pdf = await center.pdf({ path: `${artifacts}/email-complete-${width}.pdf`, format: 'A4', printBackground: true });
    assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length, 1, 'the complete folio and its footer fit one A4 page');
    await center.emulateMedia({ media: 'screen' });
    assert.equal(await center.evaluate(() => localStorage.getItem('cybertrace_case_results:v2:guest')), progress, 'printing never mutates results');

    await training.evaluate(() => localStorage.setItem('cybertrace_case_results:v2:another-owner', JSON.stringify({ 'INC-1208': { attempts: 9, lastScore: 0, bestScore: 0, lastCompletedAt: '2026-11-29T10:00:00Z' } })));
    await expectEmailCount(center, 3);
    await center.evaluate(() => window.__pagePresentation.setUser('another-owner'));
    await center.waitForFunction(() => !document.querySelector('.ct-cert-paper'));
    assert.equal(await center.locator('.ct-cert-controls select').inputValue(), '', 'account change resets the previous owner selection');
    assert.equal(await center.getByPlaceholder('اسم المتدرّب').inputValue(), '', 'account change resets the previous owner printable name');
    await center.locator('.ct-cert-controls select').selectOption('email');
    assert.equal(await center.locator('.ct-cert-action').isDisabled(), true);
    assert.match(await center.locator('.ct-cert-controls option[value="email"]').innerText(), /1 من 3/);
    assert.equal(await center.evaluate(() => localStorage.getItem('cybertrace_case_results:v2:guest')), progress);
    assert.deepEqual(external, []); assert.deepEqual(mutations, []); assert.deepEqual(errors, []);
    report.push({ width, emailInvestigations: 3, score: 210, crossTabRefresh: true, localRefresh: true, replayCountStable: true, pdfRendered: true, ownerIsolation: true });
    console.log(`PASS certificate progress ${width}px: 0 -> 3 real email completions, replay, cross-tab/local refresh, PDF and owner isolation`);
    await context.close();
  }
  await writeFile(artifacts + '/report.json', JSON.stringify(report, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
