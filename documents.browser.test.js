// Isolated read-only fixtures: no Firebase login, network or production writes.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
const require = createRequire(process.env.HANDIKOS_BROWSER_MODULES || new URL('./package.json', import.meta.url));
const { chromium } = require('playwright');
const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.HANDIKOS_QA_OUTPUT || '/tmp/handikos-document-qa';
mkdirSync(output, { recursive: true });
const member = { id: 'member-test', fullName: 'Anëtari Test', personalNumber: '0000000001', phone: '000', birthDate: '1990-01-01', gender: 'Femër', address: 'Adresa test', municipality: 'Ferizaj', registeredDate: '2026-01-01', start: '2026-01-01', end: '2026-12-31', fee: 20 };
const fixtures = { equipment: [{ id: 'equipment-test', name: 'Karrocë manuale', type: 'Karrocë manuale', quantity: 3, available: 1, inUse: 1, maintenance: 1, receivedDate: '2026-01-01', condition: 'E re', source: 'Test' }], loans: [{ id: 'loan-test', equipmentId: 'equipment-test', equipmentName: 'Karrocë manuale', quantity: 2, returnedQuantity: 1, fullName: member.fullName, personalNumber: member.personalNumber, phone: member.phone, loanDate: '2026-02-01', notes: 'Dorëzimi për përdorim.' }], returns: [{ id: 'return-test', loanId: 'loan-test', equipmentId: 'equipment-test', quantity: 1, date: '2026-03-01', condition: 'Ka nevojë për riparim', notes: 'Rrota kërkon riparim.' }], repairs: [], members: [member], payments: [{ id: 'payment-test', memberId: member.id, amount: 10, date: '2026-02-01', method: 'Para të gatshme', notes: 'Pagesë e pjesshme.' }], agreements: [], activities: [] };
const server = createServer((req, res) => {
  try {
    const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
    if (name.includes('..')) throw Error('Invalid path');
    res.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : name.endsWith('.png') ? 'image/png' : name.endsWith('.ttf') ? 'font/ttf' : 'text/html');
    res.end(readFileSync(root + name));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(4174, '127.0.0.1', resolve));
const browser = await chromium.launch({ executablePath: process.env.HANDIKOS_CHROMIUM || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 1050 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
let externalRequests = 0;
await context.route('**/*', route => {
  if (!route.request().url().startsWith('http://127.0.0.1:4174/')) { externalRequests++; return route.abort(); }
  return route.continue();
});
await page.route('**/data.js', route => route.fulfill({ contentType: 'text/javascript', body: `
  let callback;
  let fixtures=${JSON.stringify(fixtures)};
  export const emptyData=()=>Object.fromEntries(Object.keys(fixtures).map(k=>[k,[]]));
  export const watchSession=(cb)=>{queueMicrotask(()=>cb({email:'viewer@example.invalid',emailVerified:true,displayName:'Test Viewer'},'viewer'));return ()=>{};};
  export const getDocumentNumber=async()=>1;
  export const watchData=(cb)=>{callback=cb;queueMicrotask(()=>cb(fixtures,true));return ()=>{};};
  window.__updateFixture=(kind,id,changes)=>{fixtures[kind]=fixtures[kind].map(r=>r.id===id?{...r,...changes}:r);callback(fixtures,true);};
` }));
const click = name => page.getByRole('button', { name, exact: true }).first().click();
const navigate = async hash => { await page.goto('http://127.0.0.1:4174/#' + hash); await page.locator('#loadline').waitFor({ state: 'hidden' }); };
try {
  await navigate('equipment/loans');
  // Tabs use query hashes; follow the actual navigation link.
  await page.getByRole('link', { name: 'Në shfrytëzim / Dorëzimet', exact: true }).click();
  await click('Shiko'); await click('Dokumenti i dorëzimit dhe kthimit');
  const doc = page.locator('.document-preview');
  assert.match(await doc.innerText(), /DP-00001/);
  assert.match(await doc.innerText(), /Rrota kërkon riparim/);
  assert.equal(await doc.locator('.blank-return').count(), 2);
  await page.screenshot({ path: output + '/handover-desktop.png', fullPage: true });
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('.dialog-head').isVisible(), false);
  assert.equal(await page.locator('#root').isVisible(), false);
  await page.setViewportSize({ width: 704, height: 1040 });
  await page.pdf({ path: output + '/handover.pdf', preferCSSPageSize: true, printBackground: true });
  assert.equal((readFileSync(output + '/handover.pdf').toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length, 1, 'Both equipment copies must fit on one A4 sheet');
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.ok(await page.locator('dialog').evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.screenshot({ path: output + '/handover-mobile.png', fullPage: true });
  await click('Kthehu te regjistrimi');
  assert.equal(await page.locator('.document-dialog').count(), 0);
  await navigate('members'); await click('Shiko'); await click('Vauçer');
  assert.equal(await doc.locator('.payment-voucher').count(), 2);
  assert.match(await doc.innerText(), /10[,.]00/);
  let printCalls = 0;
  await page.exposeFunction('recordPrint', () => printCalls++);
  await page.evaluate(() => { window.print = () => window.recordPrint(); });
  await click('Printo / Ruaj PDF'); await page.waitForFunction(() => document.title.includes('Monitorimi'));
  assert.equal(printCalls, 1);
  await page.setViewportSize({ width: 1280, height: 1050 });
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: output + '/voucher.pdf', preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  await page.screenshot({ path: output + '/voucher-desktop.png', fullPage: true });
  await page.evaluate(() => window.__updateFixture('payments', 'payment-test', { voided: true, voidReason: 'Gabim në shumë' }));
  assert.equal(await doc.getByText('ANULUAR — Nuk vlen si dëshmi pagese', { exact: true }).count(), 2);
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: output + '/voucher-voided.pdf', preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  await click('Kthehu te regjistrimi'); await click('Mbyll');
  await page.getByRole('link', { name: 'Pagesat', exact: true }).click();
  await click('Shiko'); await click('Vauçeri i pagesës');
  assert.match(await doc.innerText(), /VP-00001/);
  await page.evaluate(() => window.__updateFixture('members', 'member-test', { fullName: '[Anonimizuar]', personalNumber: '' }));
  assert.ok(!(await doc.innerText()).includes('0000000001'));
  await page.emulateMedia({ media: 'screen' });
  await click('Kthehu te regjistrimi'); await click('Mbyll');
  await navigate('equipment'); await page.getByRole('link', { name: 'Kthimet', exact: true }).click();
  await click('Shiko'); await click('Dokumenti i dorëzimit dhe kthimit');
  assert.match(await doc.innerText(), /DP-00001/);
  await page.evaluate(() => window.__updateFixture('loans', 'loan-test', { returnedQuantity: 2 }));
  assert.equal(await doc.locator('.blank-return').count(), 0);
  assert.deepEqual(errors, []);
  assert.equal(externalRequests, 0);
  console.log(JSON.stringify({ passed: ['viewer access', 'linked returns', 'mobile overflow', 'print-only document', 'print action', 'two voucher copies', 'live cancellation', 'reopen saved payment', 'anonymization', 'return registry shortcut', 'completed return'], productionRequests: externalRequests, output }));
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
