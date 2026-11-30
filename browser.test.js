// Runs only against demo-handikos-ferizaj in the local Firestore emulator.
// The signed-in test identity is injected into this browser's intercepted response;
// the production application contains no test login or emulator bypass.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
const require=createRequire(process.env.HANDIKOS_BROWSER_MODULES||new URL('./package.json',import.meta.url));
const {chromium}=require('playwright');
const root=fileURLToPath(new URL('.',import.meta.url)),out=process.env.HANDIKOS_QA_OUTPUT||'/tmp/handikos-qa';mkdirSync(out,{recursive:true});
const server=createServer((req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;const name=path==='/'?'index.html':path.slice(1);if(name.includes('..'))throw Error('path');let body=readFileSync(root+name);if(name==='index.html')body=Buffer.from(body.toString().replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:8088"));res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':name.endsWith('.svg')?'image/svg+xml':'text/html');res.end(body);}catch{res.writeHead(404);res.end();}});
await new Promise(resolve=>server.listen(4174,'127.0.0.1',resolve));
const browser=await chromium.launch({executablePath:process.env.HANDIKOS_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1440,height:1050}}),page=await context.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));
let source=readFileSync(root+'data.js','utf8');
source=source.replace('getFirestore, collection','getFirestore, connectFirestoreEmulator, collection');
source=source.replace('const app=initializeApp(firebaseConfig);',"const app=initializeApp({...firebaseConfig,projectId:'demo-handikos-ferizaj'});");
source=source.replace('export const auth=getAuth(app),db=getFirestore(app);',"export const auth=getAuth(app),db=getFirestore(app);const testUser={uid:'owner',email:'monitorimihandikos@gmail.com',emailVerified:true,displayName:'Test Admin'};connectFirestoreEmulator(db,'127.0.0.1',8088,{mockUserToken:{sub:'owner',email:testUser.email,email_verified:true}});");
source=source.replace(/export function watchSession\(callback,error\) \{[\s\S]*?\nexport function watchData/,"export function watchSession(callback,error){role='admin';queueMicrotask(()=>callback(testUser,role));return ()=>{};}\nexport function watchData");
source=source.replaceAll('auth.currentUser','testUser');
await page.route('**/data.js',route=>route.fulfill({body:source,contentType:'text/javascript'}));
const click=label=>page.getByRole('button',{name:label,exact:true}).first().click();
const fill=async(values)=>{for(const [key,value]of Object.entries(values)){const e=page.locator(`[name="${key}"]`);if(await e.evaluate(el=>el.tagName==='SELECT'))await e.selectOption(value);else await e.fill(String(value));}};
const save=async()=>{await click('Ruaj regjistrimin');await page.locator('dialog').waitFor({state:'hidden',timeout:15000});};
const navigate=async(hash)=>{await page.goto('http://127.0.0.1:4174/#'+hash);await page.locator('#loadline').waitFor({state:'hidden',timeout:20000});};
try{
 await navigate('equipment');await click('Prano pajisje');await fill({name:'QA Karrocë',type:'Karrocë manuale',quantity:3,receivedDate:'2026-01-01',source:'QA Donacion',condition:'E re'});await save();await page.getByText('QA Karrocë',{exact:true}).waitFor();
 await page.getByRole('link',{name:'Në shfrytëzim / Dorëzimet',exact:true}).click();await click('Dorëzo pajisje');const eq=await page.locator('[name="equipmentId"] option').nth(1).getAttribute('value');await fill({equipmentId:eq,quantity:2,fullName:'QA Përfitues',personalNumber:'0000000001',phone:'000',loanDate:'2026-02-01'});await save();await click('Shiko');await click('Regjistro kthimin');await fill({quantity:1,date:'2026-03-01',condition:'Ka nevojë për riparim'});await save();
 await navigate('equipment');await click('Shiko');await click('Regjistro riparimin');await fill({quantity:1,date:'2026-04-01',notes:'Riparimi QA'});await save();
 await navigate('members');await click('Shto anëtar');await fill({fullName:'QA Anëtar',personalNumber:'0000000002',birthDate:'1990-01-01',gender:'Femër',address:'Adresa QA',municipality:'Ferizaj',phone:'000',registeredDate:'2026-01-01',start:'2026-01-01',end:'2026-12-31',fee:20});await save();await click('Shiko');await click('Shto pagesë');await fill({amount:20,date:'2026-02-01',method:'Para të gatshme'});await save();await page.locator('td .badge').filter({hasText:/^Aktive$/}).waitFor();
 await click('Shiko');await click('Ndrysho');await fill({phone:'111'});await save();await page.getByText('111',{exact:true}).waitFor();
 await click('Shiko');await click('Rinovo anëtarësinë');await fill({start:'2027-01-01',end:'2027-12-31',fee:30});await save();
 await navigate('agreements');await click('Shto marrëveshje');await fill({institution:'QA Partner',type:'Bashkëpunim',reference:'QA-001',responsible:'QA Staf',signedDate:'2026-01-01',start:'2026-01-01',end:'2026-12-31',value:100,purpose:'Qëllimi QA'});await save();await click('Shiko');
 const pdf=Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF');await page.locator('#pdf-upload').setInputFiles({name:'qa.pdf',mimeType:'application/pdf',buffer:pdf});await page.getByText('qa.pdf',{exact:true}).waitFor({timeout:15000});
 const downloaded=page.waitForEvent('download');await click('Shkarko');const dl=await downloaded;await dl.saveAs(out+'/qa.pdf');assert.deepEqual(readFileSync(out+'/qa.pdf'),pdf);
 await navigate('activities');await click('Shto aktivitet');await fill({name:'QA Aktivitet',type:'Edukativ',date:'2026-05-01',location:'Ferizaj',targetGroup:'Komuniteti',participants:12,responsible:'QA Staf',status:'Realizuar',purpose:'Qëllimi QA',results:'Rezultatet QA'});await save();
 await page.locator('#search').fill('nuk-ekziston');await page.getByText('Nuk u gjet asnjë regjistrim',{exact:true}).waitFor();await page.locator('#search').fill('QA Aktivitet');await page.getByText('QA Aktivitet',{exact:true}).waitFor();
 const csvDownload=page.waitForEvent('download');await click('Eksporto CSV');const c=await csvDownload;await c.saveAs(out+'/activities.csv');assert.ok(readFileSync(out+'/activities.csv','utf8').includes('QA Aktivitet'));
 await navigate('reports');await page.locator('#report-from').fill('2026-01-01');await page.locator('#report-to').fill('2026-05-31');await click('Zbato periudhën');
 const metric=label=>page.locator('.report-card').filter({has:page.getByText(label,{exact:true})}).locator('strong').innerText();assert.equal(await metric('Pajisje të disponueshme në fund të periudhës'),'2');assert.equal(await metric('Pajisje në shfrytëzim në fund të periudhës'),'1');assert.equal(await metric('Pajisje për riparim në fund të periudhës'),'0');assert.equal(await metric('Pjesëmarrje në aktivitete'),'12');assert.equal(await metric('Anëtarësi aktive në fund të periudhës'),'1');
 await navigate('dashboard');await page.screenshot({path:out+'/dashboard-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:out+'/dashboard-mobile.png',fullPage:true});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await click('Hap menynë');await page.locator('nav').getByRole('link',{name:'Anëtarësia',exact:true}).click();await page.getByRole('heading',{name:'Anëtarësia',exact:true}).waitFor();
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:['receipt','loan','partial damaged return','repair','member','payment','edit','PDF upload/download byte match','activity','search','CSV','historical report','mobile navigation'],pageErrors:errors,screenshots:out}));
}catch(error){await page.screenshot({path:out+'/failure.png',fullPage:true});writeFileSync(out+'/failure.txt',await page.locator('body').innerText());console.error('FAILURE URL',page.url());console.error(await page.locator('body').innerText());throw error;}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
