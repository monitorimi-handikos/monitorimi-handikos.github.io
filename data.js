import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, setPersistence, browserSessionPersistence } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, getDocs, onSnapshot, runTransaction, writeBatch, serverTimestamp, query, orderBy, limit, Bytes } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';
import { OWNER, validate, loanChange, returnChange, today } from './model.js';
const app=initializeApp(firebaseConfig);
export const auth=getAuth(app),db=getFirestore(app);
export const collections=['equipment','loans','returns','repairs','members','payments','agreements','activities'];
export const emptyData=()=>Object.fromEntries(collections.map(k=>[k,[]]));
let role=null;
export const currentRole=()=>role;
export async function login() {await setPersistence(auth,browserSessionPersistence);const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account',login_hint:OWNER});return signInWithPopup(auth,p);}
export const logout=()=>signOut(auth);
export function watchSession(callback,error) {
  let unwatch=()=>{},generation=0;
  return onAuthStateChanged(auth,async user=>{
    const current=++generation;unwatch();role=null;
    if(!user){callback(null,null);return;}
    if(!user.emailVerified){callback(user,null);return;}
    if(user.email.toLowerCase()===OWNER){role='admin';callback(user,role);return;}
    unwatch=onSnapshot(doc(db,'access',user.email.toLowerCase()),snap=>{
      if(current!==generation)return;
      role=snap.exists()&&snap.data().active?snap.data().role:null;callback(user,role);
    },error);
  });
}
export function watchData(onData,onError) {
  const data=emptyData(),loaded=new Set();
  const stops=collections.map(k=>onSnapshot(collection(db,k),snap=>{data[k]=snap.docs.map(d=>({id:d.id,...d.data()}));loaded.add(k);onData({...data},loaded.size===collections.length);},onError));
  return ()=>stops.forEach(stop=>stop());
}
const stamp=()=>({updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});
const initial=()=>({...stamp(),createdAt:serverTimestamp(),createdBy:auth.currentUser.uid,version:1,archived:false});
function audit(tx,kind,id,action) {tx.set(doc(collection(db,'audit')),{kind,recordId:id,action,at:serverTimestamp(),actor:auth.currentUser.email,uid:auth.currentUser.uid});}
function writable() {if(!navigator.onLine)throw Error('Nuk ka lidhje me internetin. Provoni sërish pasi të lidheni.');if(!['admin','editor'].includes(role))throw Error('Nuk keni leje për të ndryshuar të dhënat.');}
export async function saveRecord(kind,data,existing=null,action='Përditësim') {
  writable();validate(kind,data);
  const ref=existing?doc(db,kind,existing.id):doc(collection(db,kind));
  await runTransaction(db,async tx=>{
    if(existing){const s=await tx.get(ref);if(!s.exists()||s.data().version!==existing.version)throw Error('Ky regjistrim ka ndryshuar. Mbyllni formularin dhe hapeni sërish.');
      let extra={};
      if(kind==='equipment'){
        const previous=s.data();
        if(previous.hasMovement && ['quantity','receivedDate','condition'].some(k=>data[k]!==previous[k]))throw Error('Sasia, data dhe gjendja e pranimit ruhen pasi të ketë lëvizje.');
        if(!previous.hasMovement){const repair=data.condition==='Ka nevojë për riparim';extra={available:repair?0:data.quantity,maintenance:repair?data.quantity:0,lastMovementDate:data.receivedDate};}
      }
      tx.update(ref,{...data,...extra,...stamp(),version:s.data().version+1});
    } else {
      let extra={};
      if(kind==='equipment'){const repair=data.condition==='Ka nevojë për riparim';extra={available:repair?0:data.quantity,inUse:0,maintenance:repair?data.quantity:0,hasMovement:false,lastMovementDate:data.receivedDate};}
      if(kind==='members')extra={previousTerms:[]};
      tx.set(ref,{...data,...extra,...initial()});
    }
    audit(tx,kind,ref.id,existing?action:'Regjistrim');
  });return ref.id;
}
export async function issue(data) {
  writable();validate('loans',data);
  const ref=doc(collection(db,'loans')),equipment=doc(db,'equipment',data.equipmentId);
  await runTransaction(db,async tx=>{
    const s=await tx.get(equipment);if(!s.exists())throw Error('Pajisja nuk ekziston.');
    const e=s.data(),change=loanChange(e,data.quantity);
    if(data.loanDate<(e.lastMovementDate||e.receivedDate)||data.loanDate>today())throw Error('Dorëzimi duhet të jetë pas lëvizjes së fundit të pajisjes dhe jo në të ardhmen.');
    tx.update(equipment,{...change,hasMovement:true,lastMovement:{type:'loan',id:ref.id},lastMovementDate:data.loanDate,...stamp(),version:e.version+1});
    tx.set(ref,{...data,equipmentName:e.name,returnedQuantity:0,...initial()});
    audit(tx,'loans',ref.id,'Dorëzim i pajisjes');
  });return ref.id;
}
export async function receiveReturn(loan,data) {
  writable();validate('returns',data);
  const lref=doc(db,'loans',loan.id),eref=doc(db,'equipment',loan.equipmentId),rref=doc(collection(db,'returns'));
  await runTransaction(db,async tx=>{
    const [ls,es]=await Promise.all([tx.get(lref),tx.get(eref)]);if(!ls.exists()||!es.exists())throw Error('Regjistrimi nuk ekziston.');
    const l=ls.data(),e=es.data(),change=returnChange(e,l,data.quantity,data.condition);
    if(data.date<l.loanDate||data.date<(e.lastMovementDate||e.receivedDate)||data.date>today())throw Error('Kthimi duhet të jetë pas lëvizjes së fundit të pajisjes dhe jo në të ardhmen.');
    tx.update(eref,{...change,hasMovement:true,lastMovement:{type:'return',id:rref.id},lastMovementDate:data.date,...stamp(),version:e.version+1});
    tx.update(lref,{returnedQuantity:l.returnedQuantity+data.quantity,lastReturnId:rref.id,...stamp(),version:l.version+1});
    tx.set(rref,{...data,loanId:loan.id,equipmentId:loan.equipmentId,...initial()});audit(tx,'returns',rref.id,'Kthim i pajisjes');
  });
}
export async function repairEquipment(equipment,data) {
  writable();if(!Number.isSafeInteger(data.quantity)||data.quantity<1)throw Error('Sasia duhet të jetë numër i plotë pozitiv.');
  const ref=doc(db,'equipment',equipment.id),event=doc(collection(db,'repairs'));
  await runTransaction(db,async tx=>{const s=await tx.get(ref),e=s.data();if(!s.exists()||data.quantity>e.maintenance)throw Error('Sasia tejkalon pajisjet për riparim.');if(data.date<(e.lastMovementDate||e.receivedDate)||data.date>today())throw Error('Data e riparimit nuk është e vlefshme.');tx.update(ref,{available:e.available+data.quantity,maintenance:e.maintenance-data.quantity,hasMovement:true,lastMovement:{type:'repair',id:event.id},lastMovementDate:data.date,...stamp(),version:e.version+1});tx.set(event,{...data,equipmentId:equipment.id,...initial()});audit(tx,'repairs',event.id,'Përfundim i riparimit');});
}
export async function addPayment(member,data) {
  writable();data={...data,memberId:member.id};validate('payments',data);
  if(![...(member.previousTerms||[]),member].some(t=>data.date>=t.start&&data.date<=t.end))throw Error('Data e pagesës duhet të jetë brenda një periudhe të anëtarësisë.');
  const ref=doc(collection(db,'payments'));
  await runTransaction(db,async tx=>{const s=await tx.get(doc(db,'members',member.id));if(!s.exists()||s.data().archived)throw Error('Anëtari nuk është aktiv në regjistër.');tx.set(ref,{...data,voided:false,...initial()});audit(tx,'payments',ref.id,'Regjistrim i pagesës');});
}
export async function renewMembership(member,data) {
  writable();if(!data.start||!data.end||data.start<=member.end||data.end<data.start||!Number.isFinite(data.fee)||data.fee<0)throw Error('Periudha e re duhet të fillojë pas përfundimit të periudhës aktuale.');
  const ref=doc(db,'members',member.id);
  await runTransaction(db,async tx=>{const s=await tx.get(ref);if(!s.exists()||s.data().version!==member.version)throw Error('Regjistrimi ka ndryshuar. Hapeni sërish.');const m=s.data();tx.update(ref,{...data,previousTerms:[...(m.previousTerms||[]),{start:m.start,end:m.end,fee:m.fee}],...stamp(),version:m.version+1});audit(tx,'members',member.id,'Rinovim i anëtarësisë');});
}
export async function setArchived(kind,record,archived) {
  writable();if(kind==='equipment'&&record.inUse>0)throw Error('Pajisjet në shfrytëzim duhet të kthehen para arkivimit.');
  const ref=doc(db,kind,record.id);
  await runTransaction(db,async tx=>{const s=await tx.get(ref);if(!s.exists()||s.data().version!==record.version)throw Error('Regjistrimi ka ndryshuar. Hapeni sërish.');if(kind==='equipment'&&s.data().inUse>0)throw Error('Pajisjet janë në shfrytëzim.');tx.update(ref,{archived,...stamp(),version:s.data().version+1});audit(tx,kind,record.id,archived?'Arkivim':'Rikthim nga arkivi');});
}
export async function anonymize(kind,record) {
  if(role!=='admin')throw Error('Kërkohet roli i administratorit.');
  const fields={fullName:'[Anonimizuar]',personalNumber:'',phone:'',anonymized:true};
  if(kind==='members')Object.assign(fields,{address:'',contact:'',birthDate:'',gender:'E padeklaruar',municipality:'',notes:''});
  if(kind==='loans')Object.assign(fields,{notes:''});
  const ref=doc(db,kind,record.id);
  await runTransaction(db,async tx=>{const s=await tx.get(ref);if(!s.exists()||s.data().version!==record.version)throw Error('Regjistrimi ka ndryshuar. Hapeni sërish.');tx.update(ref,{...fields,...stamp(),version:s.data().version+1});audit(tx,kind,record.id,'Anonimizim i të dhënave personale');});
}
export async function voidPayment(payment,reason) {
  writable();if(!reason.trim())throw Error('Shkruani arsyen e anulimit.');
  const ref=doc(db,'payments',payment.id);
  await runTransaction(db,async tx=>{const s=await tx.get(ref);if(!s.exists()||s.data().voided)throw Error('Pagesa është anuluar tashmë.');tx.update(ref,{voided:true,voidReason:reason,...stamp(),version:s.data().version+1});audit(tx,'payments',payment.id,'Anulim i pagesës');});
}
export async function uploadPDF(agreementId,file) {
  writable();if(file.size>5*1024*1024||file.size===0)throw Error('PDF duhet të ketë madhësi deri në 5 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('Skedari nuk është dokument PDF i vlefshëm.');
  const ref=doc(collection(db,'agreements',agreementId,'files')),batch=writeBatch(db),size=450000;
  const count=Math.ceil(bytes.length/size);
  batch.set(ref,{name:file.name.slice(0,180),size:file.size,chunks:count,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});
  for(let i=0;i<count;i++)batch.set(doc(ref,'chunks',String(i)),{index:i,content:Bytes.fromUint8Array(bytes.slice(i*size,(i+1)*size))});
  audit(batch,'agreements',agreementId,'Bashkëngjitje PDF');await batch.commit();
}
export async function listPDFs(id) {const s=await getDocs(collection(db,'agreements',id,'files'));return s.docs.map(d=>({id:d.id,...d.data()}));}
export async function readPDF(agreementId,file) {
  const s=await getDocs(collection(db,'agreements',agreementId,'files',file.id,'chunks'));
  const chunks=s.docs.map(d=>d.data()).sort((a,b)=>a.index-b.index);
  if(chunks.length!==file.chunks)throw Error('Dokumenti është i paplotë. Kontaktoni administratorin.');
  return new Blob(chunks.map(c=>c.content.toUint8Array()),{type:'application/pdf'});
}
export async function deletePDF(agreementId,file) {
  writable();const ref=doc(db,'agreements',agreementId,'files',file.id),snap=await getDocs(collection(ref,'chunks')),batch=writeBatch(db);
  snap.forEach(d=>batch.delete(d.ref));batch.delete(ref);audit(batch,'agreements',agreementId,'Heqje e PDF-së');await batch.commit();
}
export async function setAccess(email,accessRole,active=true) {
  if(role!=='admin')throw Error('Kërkohet roli i administratorit.');email=email.trim().toLowerCase();
  if(!/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(email)||email===OWNER)throw Error('Shkruani një email tjetër të vlefshëm.');
  const batch=writeBatch(db);batch.set(doc(db,'access',email),{role:accessRole,active,...stamp()});audit(batch,'access',email,active?'Autorizim i përdoruesit':'Heqje e qasjes');await batch.commit();
}
export async function getAccess() {const s=await getDocs(collection(db,'access'));return s.docs.map(d=>({id:d.id,...d.data()}));}
export async function getAudit() {const s=await getDocs(query(collection(db,'audit'),orderBy('at','desc'),limit(100)));return s.docs.map(d=>({id:d.id,...d.data()}));}
export async function backup(data) {
  if(role!=='admin')throw Error('Kërkohet roli i administratorit.');
  const files=[];
  for(const a of data.agreements)for(const f of await listPDFs(a.id)){const blob=await readPDF(a.id,f),bytes=new Uint8Array(await blob.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));files.push({agreementId:a.id,...f,base64:btoa(binary)});}
  const numbering={};
  const numbers=await getDocs(collection(db,'documentNumbers'));numbering.documentNumbers=numbers.docs.map(d=>({id:d.id,...d.data()}));
  const counters=await Promise.all(['loans','payments'].map(kind=>getDoc(doc(db,'documentCounters',kind))));
  numbering.documentCounters=counters.filter(d=>d.exists()).map(d=>({id:d.id,...d.data()}));
  return {numbering,format:'handikos-ferizaj-v1',exportedAt:new Date().toISOString(),records:data,files,access:await getAccess(),audit:await getAudit()};
}

// Print references are private, immutable metadata, separate from business records.
// Authorized readers may reserve a number without changing a loan or payment.
export async function getDocumentNumber(kind,id) {
  if(!['loans','payments'].includes(kind)||!auth.currentUser||!role)throw Error('Nuk keni qasje në dokument.');
  const ref=doc(db,'documentNumbers',`${kind}_${id}`),counter=doc(db,'documentCounters',kind);
  const existing=await getDoc(ref);
  if(existing.exists())return existing.data().number;
  if(!navigator.onLine)throw Error('Lidhuni me internetin për të numërtuar dokumentin.');
  for(let attempt=0;attempt<8;attempt++) {
    let attemptedNumber;
    try { return await runTransaction(db,async tx=>{
      const [numbered,sequence,record]=await Promise.all([tx.get(ref),tx.get(counter),tx.get(doc(db,kind,id))]);
      if(numbered.exists())return numbered.data().number;
      if(!record.exists())throw Error('Regjistrimi nuk ekziston.');
      const number=(sequence.exists()?sequence.data().lastNumber:0)+1;
      if(!Number.isSafeInteger(number)||number<1||number>999999999)throw Error('Numërtimi i dokumenteve nuk është i vlefshëm.');
      attemptedNumber=number;
      tx.set(counter,{lastNumber:number,recordId:id});
      tx.set(ref,{kind,recordId:id,number,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});
      return number;
    }); } catch(error) {
      // Rules may reject a stale proposed number before the SDK retries its
      // transaction. Retry only if another reservation advanced the counter.
      if(!String(error.code).endsWith('permission-denied')||!attemptedNumber||attempt===7)throw error;
      const [numbered,sequence]=await Promise.all([getDoc(ref),getDoc(counter)]);
      if(numbered.exists())return numbered.data().number;
      if(!sequence.exists()||sequence.data().lastNumber<attemptedNumber)throw error;
    }
  }
}
