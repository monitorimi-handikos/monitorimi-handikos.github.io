import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(process.env.HANDIKOS_TEST_MODULES||new URL('./package.json',import.meta.url));
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,serverTimestamp,writeBatch,runTransaction,Bytes}=require('firebase/firestore');
let env,owner,editor,viewer,outsider,anonymous;
const person={fullName:'Test Person',personalNumber:'0000000001',phone:'000'};
const stamp=(uid)=>({createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:uid,updatedBy:uid,version:1,archived:false});
const equipment=(uid='owner',q=2)=>({name:'Test equipment',type:'Shtrat',source:'Test',receivedDate:'2026-01-01',condition:'E mirë',quantity:q,available:q,inUse:0,maintenance:0,hasMovement:false,lastMovementDate:'2026-01-01',...stamp(uid)});
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-handikos-ferizaj',firestore:{host:'127.0.0.1',port:8088,rules:readFileSync(new URL('./firestore.rules',import.meta.url),'utf8')}});owner=env.authenticatedContext('owner',{email:'monitorimihandikos@gmail.com',email_verified:true}).firestore();editor=env.authenticatedContext('editor',{email:'editor@example.com',email_verified:true}).firestore();viewer=env.authenticatedContext('viewer',{email:'viewer@example.com',email_verified:true}).firestore();outsider=env.authenticatedContext('outsider',{email:'outsider@example.com',email_verified:true}).firestore();anonymous=env.unauthenticatedContext().firestore();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{await setDoc(doc(c.firestore(),'access','editor@example.com'),{role:'editor',active:true});await setDoc(doc(c.firestore(),'access','viewer@example.com'),{role:'viewer',active:true});});});
after(async()=>{if(env)await env.cleanup();});
test('anonymous and unapproved users cannot read private records or PDFs',async()=>{for(const db of [anonymous,outsider]){await assertFails(getDocs(collection(db,'members')));await assertFails(getDocs(collection(db,'agreements','a','files')));await assertFails(getDocs(collection(db,'agreements','a','files','f','chunks')));}});
test('verified owner may write and approved viewer can only read',async()=>{await assertSucceeds(setDoc(doc(owner,'equipment','e'),equipment()));await assertSucceeds(getDoc(doc(viewer,'equipment','e')));await assertFails(setDoc(doc(viewer,'equipment','v'),equipment('viewer')));});
test('unverified email cannot access owner data',async()=>{const unverified=env.authenticatedContext('fake',{email:'monitorimihandikos@gmail.com',email_verified:false}).firestore();await assertFails(getDocs(collection(unverified,'members')));});
test('editor cannot grant access or change audit history',async()=>{await assertFails(setDoc(doc(editor,'access','outsider@example.com'),{role:'admin',active:true,updatedAt:serverTimestamp(),updatedBy:'editor'}));await assertFails(setDoc(doc(editor,'audit','a'),{actor:'forged',uid:'editor',at:serverTimestamp(),kind:'members',recordId:'m',action:'Test'}));});
test('revocation blocks later reads even with an existing login',async()=>{await assertSucceeds(getDocs(collection(editor,'members')));await setDoc(doc(owner,'access','editor@example.com'),{role:'editor',active:false,updatedAt:serverTimestamp(),updatedBy:'owner'});await assertFails(getDocs(collection(editor,'members')));});
test('equipment invariants and unpaired stock changes are rejected',async()=>{await setDoc(doc(owner,'equipment','e'),equipment());await assertFails(updateDoc(doc(owner,'equipment','e'),{available:-1,updatedAt:serverTimestamp(),updatedBy:'owner',version:2}));await assertFails(updateDoc(doc(owner,'equipment','e'),{available:1,inUse:1,hasMovement:true,updatedAt:serverTimestamp(),updatedBy:'owner',version:2}));});
async function issue(db,uid,id,quantity){const e=doc(db,'equipment','e'),l=doc(db,'loans',id);return runTransaction(db,async tx=>{const s=await tx.get(e),v=s.data();if(v.available<quantity)throw Error('insufficient stock');tx.update(e,{available:v.available-quantity,inUse:v.inUse+quantity,hasMovement:true,lastMovement:{type:'loan',id},lastMovementDate:'2026-02-01',updatedAt:serverTimestamp(),updatedBy:uid,version:v.version+1});tx.set(l,{...person,equipmentId:'e',equipmentName:v.name,quantity,returnedQuantity:0,loanDate:'2026-02-01',...stamp(uid)});});}
test('loan and partial damaged return commit atomically',async()=>{await setDoc(doc(owner,'equipment','e'),equipment());await assertSucceeds(issue(editor,'editor','l',2));const batch=writeBatch(editor);batch.update(doc(editor,'equipment','e'),{inUse:1,maintenance:1,lastMovement:{type:'return',id:'r'},lastMovementDate:'2026-03-01',updatedAt:serverTimestamp(),updatedBy:'editor',version:3});batch.update(doc(editor,'loans','l'),{returnedQuantity:1,lastReturnId:'r',updatedAt:serverTimestamp(),updatedBy:'editor',version:2});batch.set(doc(editor,'returns','r'),{equipmentId:'e',loanId:'l',date:'2026-03-01',quantity:1,condition:'Ka nevojë për riparim',...stamp('editor')});await assertSucceeds(batch.commit());assert.equal((await getDoc(doc(owner,'equipment','e'))).data().maintenance,1);});
test('simultaneous loans cannot allocate the last item twice',async()=>{await setDoc(doc(owner,'equipment','e'),equipment('owner',1));const r=await Promise.allSettled([issue(owner,'owner','l1',1),issue(editor,'editor','l2',1)]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);const e=(await getDoc(doc(owner,'equipment','e'))).data();assert.equal(e.available,0);assert.equal(e.inUse,1);});
test('receipt correction is allowed before any movements, then locked',async()=>{await setDoc(doc(owner,'equipment','e'),equipment());await assertSucceeds(updateDoc(doc(owner,'equipment','e'),{quantity:3,available:3,updatedAt:serverTimestamp(),updatedBy:'owner',version:2}));await issue(owner,'owner','l',1);await assertFails(updateDoc(doc(owner,'equipment','e'),{quantity:4,available:3,updatedAt:serverTimestamp(),updatedBy:'owner',version:4}));});
test('PDF chunks are private and validated, with atomic metadata creation',async()=>{await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),'agreements','a'),{institution:'Test'}));const batch=writeBatch(owner);batch.set(doc(owner,'agreements','a','files','f'),{name:'test.pdf',size:5,chunks:1,createdAt:serverTimestamp(),createdBy:'owner'});batch.set(doc(owner,'agreements','a','files','f','chunks','0'),{index:0,content:Bytes.fromUint8Array(new TextEncoder().encode('%PDF-'))});await assertSucceeds(batch.commit());await assertSucceeds(getDocs(collection(viewer,'agreements','a','files','f','chunks')));await assertFails(setDoc(doc(viewer,'agreements','a','files','g'),{name:'test.pdf'}));await assertFails(setDoc(doc(owner,'agreements','a','files','missing','chunks','0'),{index:0,content:Bytes.fromUint8Array(new Uint8Array(5))}));});

// Printing allocates only immutable identifier metadata; business records stay unchanged.
const numberSource=readFileSync(new URL('./data.js',import.meta.url),'utf8').split('export async function getDocumentNumber')[1];
function numberDocument(db,kind,id) {
  const uid=db===viewer?'viewer':'owner';
  const allocate=new Function('doc','getDoc','db','auth','role','navigator','runTransaction','serverTimestamp',
    'return async function getDocumentNumber'+numberSource)(doc,getDoc,db,{currentUser:{uid}},db===viewer?'viewer':'admin',{onLine:true},runTransaction,serverTimestamp);
  return allocate(kind,id);
}
async function seedDocuments(){await env.withSecurityRulesDisabled(async c=>{for(const [kind,id] of [['loans','a'],['loans','b'],['payments','a']])await setDoc(doc(c.firestore(),kind,id),{fixture:true});});}
test('document references are sequential, stable and independent for each document kind',async()=>{
  await seedDocuments();assert.equal(await numberDocument(owner,'loans','a'),1);assert.equal(await numberDocument(owner,'loans','b'),2);assert.equal(await numberDocument(owner,'loans','a'),1);assert.equal(await numberDocument(owner,'payments','a'),1);
});
test('concurrent numbering never assigns the same number to different records',async()=>{
  await seedDocuments();const assigned=await Promise.all([numberDocument(owner,'loans','a'),numberDocument(viewer,'loans','b')]);assert.deepEqual(assigned.sort(),[1,2]);
});
test('concurrent requests for the same document return the same number',async()=>{
  await seedDocuments();assert.deepEqual(await Promise.all([numberDocument(owner,'loans','a'),numberDocument(viewer,'loans','a')]),[1,1]);assert.equal((await getDoc(doc(owner,'documentCounters','loans'))).data().lastNumber,1);
});
test('viewer may reserve print metadata but cannot edit the underlying record',async()=>{
  await seedDocuments();await assertSucceeds(numberDocument(viewer,'loans','a'));await assertFails(updateDoc(doc(viewer,'loans','a'),{fixture:false}));await assertFails(updateDoc(doc(viewer,'documentNumbers','loans_a'),{number:2}));await assertFails(deleteDoc(doc(owner,'documentNumbers','loans_a')));
});
test('numbering rejects counter resets, skips, missing records and unattached writes',async()=>{
  await seedDocuments();await assertFails(setDoc(doc(owner,'documentCounters','loans'),{lastNumber:1,recordId:'a'}));await assert.rejects(numberDocument(owner,'loans','missing'),/nuk ekziston/);await numberDocument(owner,'loans','a');await assertFails(updateDoc(doc(owner,'documentCounters','loans'),{lastNumber:0}));
  const batch=writeBatch(owner);batch.set(doc(owner,'documentCounters','loans'),{lastNumber:10,recordId:'b'});batch.set(doc(owner,'documentNumbers','loans_b'),{kind:'loans',recordId:'b',number:10,createdAt:serverTimestamp(),createdBy:'owner'});await assertFails(batch.commit());
});
test('numbering metadata is private and revoked access cannot allocate references',async()=>{
  for(const db of [anonymous,outsider]){await assertFails(getDoc(doc(db,'documentCounters','loans')));await assertFails(getDocs(collection(db,'documentNumbers')));}
  await seedDocuments();await setDoc(doc(owner,'access','viewer@example.com'),{active:false,role:'viewer',updatedAt:serverTimestamp(),updatedBy:'owner'});await assertFails(numberDocument(viewer,'loans','a'));
});

test('backup retains immutable numbers and sequence counters',async()=>{
  await seedDocuments();await numberDocument(owner,'loans','a');
  const source=readFileSync(new URL('./data.js',import.meta.url),'utf8');
  const body=source.slice(source.indexOf('export async function backup'),source.indexOf('// Print references')).replace('export async function backup','return async function backup');
  const backup=new Function('role','db','doc','collection','getDoc','getDocs','getAccess','getAudit',body)('admin',owner,doc,collection,getDoc,getDocs,async()=>[],async()=>[]);
  const result=await backup({agreements:[]});
  assert.equal(result.numbering.documentNumbers[0].number,1);
  assert.equal(result.numbering.documentCounters[0].lastNumber,1);
});
