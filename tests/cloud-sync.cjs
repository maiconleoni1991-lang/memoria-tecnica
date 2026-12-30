'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const app=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(app);
new vm.Script(fs.readFileSync('sw.js','utf8'));
assert.match(fs.readFileSync('sw.js','utf8'),/memoria-tecnica-pwa-v12/);
const syncCode=app.slice(app.indexOf('const CLOUD_URL='),app.indexOf('function refreshPlantNav('));
assert(syncCode.includes('CLOUD_POLL_MS=30000'));
const clone=x=>x===undefined?undefined:structuredClone(x);
function demoDb(){
 const tables={machines:new Map(),incidents:new Map(),meta:new Map()};
 return {tables,transaction(){
  let pending=0,finished=false;const tx={error:null};
  const request=fn=>{pending++;const req={};queueMicrotask(()=>{try{req.result=fn();req.onsuccess?.()}catch(e){tx.error=e;tx.onerror?.()}finally{pending--;if(!pending&&!finished){finished=true;queueMicrotask(()=>tx.oncomplete?.())}}});return req};
  tx.objectStore=name=>{const t=tables[name];return {get:id=>request(()=>clone(t.get(id))),put:r=>request(()=>t.set(r.id,clone(r))),add:r=>request(()=>{assert(!t.has(r.id));t.set(r.id,clone(r))})}};return tx;
 }};
}
const db=demoDb(), state={db,view:'incidents'};
const localStorage=new Map([['mt-cloud-session-v1',JSON.stringify({access_token:'token',refresh_token:'refresh',expires_at:Math.floor(Date.now()/1000)+3600,userId:'demo',remember:true})]]);
const timers=new Map(), events={}, intervals=[], statuses=[], calls=[];
let timerId=0,refreshes=0,networkFailure=false,once401=false,always401=false,invalidRefresh=false,timeoutMode=false;
const remote={machines:[{id:'m-avs',codigo:'DEMO-AVS',planta:'AVS',dados:{name:'Demonstração AVS'}},{id:'m-mso',codigo:'DEMO-MSO',planta:'MSO',dados:{name:'Demonstração MSO'}}],incidents:[{id:'i-avs',planta:'AVS',equipamento_id:'m-avs',titulo:'Ocorrência inicial',alarme:'DEMO',dados:{date:'2026-12-28',diagnosis:'Inicial'}}]};
function reply(body,status=200){return {ok:status>=200&&status<300,status,json:async()=>clone(body)}}
async function fetch(url,opts){
 calls.push([url,opts.method]);
 if(timeoutMode)return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>{const e=new Error('aborted');e.name='AbortError';reject(e)}));
 if(networkFailure)throw new TypeError('offline');
 if(url.includes('grant_type=refresh_token'))return invalidRefresh?reply({message:'Invalid refresh token'},400):reply({access_token:'fresh',refresh_token:'fresh-r',expires_in:3600,user:{id:'demo'}});
 if(url.includes('/usuarios?')){if(always401||once401){once401=false;return reply({},401)}return reply([{id:'demo',ativo:true}])}
 if(url.includes('/equipamentos?'))return reply(remote.machines);
 if(url.includes('/manutencoes?'))return reply(remote.incidents);
 throw Error('unexpected path '+url);
}
const context=vm.createContext({state,navigator:{onLine:true},document:{hidden:false,addEventListener:(e,f)=>events[e]=f},window:{addEventListener:(e,f)=>events[e]=f},localStorage:{getItem:k=>localStorage.get(k)||null,setItem:(k,v)=>localStorage.set(k,v),removeItem:k=>localStorage.delete(k)},$:id=>id==='#cloudStatus'?{set textContent(v){statuses.push(v)}}:null,fetch,AbortController,TypeError,setTimeout:(f,ms)=>{const id=++timerId;timers.set(id,{f,ms});return id},clearTimeout:id=>timers.delete(id),setInterval:(f,ms)=>intervals.push({f,ms}),toast:()=>{},render:()=>{},refresh:async()=>{refreshes++},h:x=>x,console});
vm.runInContext(syncCode+'\nthis.test={cloudSync,cloudFetch,cloudAuto,cloudHasLocalDifferences,session:()=>cloudSession,last:()=>cloudLastSuccess,backoff:()=>cloudRetryTimer};',context);
const test=context.test, drain=async()=>{for(let i=0;i<3;i++)await new Promise(setImmediate)};
(async()=>{
 db.tables.incidents.set('local-only',{id:'local-only',title:'Registro local preservado'});
 assert.equal(intervals[0].ms,30000);
 await test.cloudSync();
 assert.equal(db.tables.machines.get('m-avs').plant,'AVS');assert.equal(db.tables.machines.get('m-mso').plant,'MSO');
 assert.equal(db.tables.incidents.get('i-avs').machineId,'m-avs');
 assert.equal(db.tables.incidents.get('i-avs').diagnosis,'Inicial');assert(db.tables.incidents.has('local-only'));assert(test.last());assert.equal(refreshes,1);
 remote.incidents[0].dados.diagnosis='Atualizado na nuvem';await test.cloudSync();
 assert.equal(db.tables.incidents.get('i-avs').diagnosis,'Atualizado na nuvem');
 db.tables.incidents.get('i-avs').diagnosis='Editado localmente';remote.incidents[0].dados.diagnosis='Nova correção na nuvem';await test.cloudSync();
 assert.equal(db.tables.incidents.get('i-avs').diagnosis,'Editado localmente');assert.match(statuses.at(-1),/1 divergente/);
 remote.incidents.push({id:'i-new',planta:'AVS',equipamento_id:'m-avs',titulo:'Nova corretiva',alarme:'',dados:{date:'2026-12-29'}});
 intervals[0].f();await drain();assert.equal(db.tables.incidents.get('i-new').machineId,'m-avs');await test.cloudSync();assert.equal(db.tables.incidents.size,3);
 const n=calls.length;context.navigator.onLine=false;events.offline();await test.cloudSync();assert.equal(calls.length,n);assert.match(statuses.at(-1),/Offline/);
 context.navigator.onLine=true;events.online();await drain();assert(calls.length>n);
 context.document.hidden=true;const h=calls.length;intervals[0].f();await drain();assert.equal(calls.length,h);
 context.document.hidden=false;events.visibilitychange();await drain();assert(calls.length>h);
 networkFailure=true;await test.cloudSync();assert(test.session());assert.match(statuses.at(-1),/nova tentativa automática/);assert.equal(timers.get(test.backoff()).ms,5000);
 const retry=test.backoff();networkFailure=false;const cb=timers.get(retry).f;timers.delete(retry);cb();await drain();assert.equal(test.backoff(),null);assert.match(statuses.at(-1),/Cloud • \d/);
 once401=true;await test.cloudSync();assert.equal(test.session().access_token,'fresh');assert(calls.some(([u])=>u.includes('refresh_token')));
 timeoutMode=true;const timed=test.cloudFetch('/timeout-demo');const abort=[...timers.entries()].find(([,t])=>t.ms===15000);assert(abort);abort[1].f();await assert.rejects(timed,/Tempo limite/);timeoutMode=false;
 always401=true;invalidRefresh=true;await test.cloudSync();assert.equal(test.session(),null);assert(db.tables.incidents.has('i-avs'));assert(db.tables.incidents.has('local-only'));assert.match(statuses.at(-1),/Sessão expirada/);
 console.log('OK: polling, AVS/MSO, refresh, no duplicates, conflict preservation, offline/resume, transient retry, session recovery and timeout.');
})().catch(e=>{console.error(e);process.exitCode=1});
