import {RANGE, familyLevels, matchup, opponents, topThree, under300, isDefending} from './model.js';

const ORIGIN = 'https://mafiareborn.com';
const OWN = ORIGIN + '/game/family?view=home&search=&page=0';
const PREFIX = 'family-analyzer:', WORKER = 'family-analyzer-worker', WATCH = 'family-analyzer-watch', BACKOFF = 'family-analyzer-backoff';
const RETRY_AGE = 600000, NAV_DELAY = 650, MAX_RANK_PAGES = 24;
const ready = {gold:true, activity:true, scan:true};
const key = id => PREFIX + id;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const read = async k => (await chrome.storage.session.get(k))[k];
const load = id => read(key(id));
const tab = id => chrome.tabs.get(id).catch(() => null);
const errorText = e => e?.message || String(e);
const game = raw => {try {const u=new URL(raw);return u.origin===ORIGIN&&u.pathname.startsWith('/game/');}catch{return false;}};
const sameURL = (a,b) => {try{const x=new URL(a),y=new URL(b);x.searchParams.sort();y.searchParams.sort();return x.href===y.href;}catch{return false;}};
const ownRoute = u => u.pathname==='/game/family'&&!u.searchParams.get('familyId')&&(u.searchParams.get('view')||'home')==='home';
const rankRoute = start => u => u.pathname==='/game/ranking'&&u.searchParams.get('type')==='families'&&Number(u.searchParams.get('start')||1)===start;
const rivalRoute = u => u.pathname==='/game/family'&&/^\d+$/.test(u.searchParams.get('familyId')||'')&&(u.searchParams.get('view')||'home')==='home';
const pageStart = rank => 1+8*Math.floor((rank-1)/8);
const rankingURL = start => ORIGIN+'/game/ranking?type=families'+(start>1?`&start=${start}`:'');
function familyURL(raw) {
  if (!game(raw)) return null;
  const u=new URL(raw);
  return rivalRoute(u)?`${ORIGIN}/game/family?view=home&familyId=${u.searchParams.get('familyId')}&search=&page=0`:null;
}
const fresh = () => ({schema:4,session:crypto.randomUUID(),gold:{},activity:{},scan:{status:'idle',results:[]},routes:[]});
const payload = s => ({gold:s.gold,activity:s.activity,scan:s.scan,busy:s.busy,ready});
const limited = e => /^(RATE_LIMIT|SERVER_BUSY|ACCESS_DENIED):/.test(errorText(e));
const terminal = e => limited(e)||/Game session ended|Background tab|Background window|Background page changed|Ranking page unavailable|Main game tab|Game page changed|session unavailable|navigation timed out/i.test(errorText(e));
const channelLost = e => /receiving end does not exist|could not establish connection|message (?:port|channel) closed|frame was removed|context invalidated/i.test(errorText(e));
let job=null, worker=null;
const initializing=new Map();

// Close only the worker tab created by the extension, never the main game tab.
async function dispose(record=worker) {
  if (!record) return;
  const t=await tab(record.tabId);
  if(t&&t.id!==record.owner&&t.windowId===record.windowId&&(record.dedicated||!t.active)){
    try{await chrome.tabs.remove(t.id);}catch(e){if(await tab(t.id))throw e;}
  }
  if(worker?.tabId===record.tabId)worker=null;
  if((await read(WORKER))?.tabId===record.tabId)await chrome.storage.session.remove(WORKER);
}
const startup=(async()=>{
  const old=await read(WORKER);if(old){worker=old;await dispose(old).catch(()=>{});}
  for(const alarm of await chrome.alarms.getAll().catch(()=>[]))if(alarm.name.startsWith(PREFIX))await chrome.alarms.clear(alarm.name).catch(()=>{});
})();
async function init(id) {
  if(initializing.has(id))return initializing.get(id);
  const task=(async()=>{
    await startup;
    if(worker?.tabId===id||!game((await tab(id))?.url))return null;
    let s=await load(id);
    if(!s||s.schema!==4){s=fresh();await chrome.storage.session.set({[key(id)]:s});}
    return s;
  })();
  initializing.set(id,task);
  try{return await task;}finally{initializing.delete(id);}
}
async function owner(id,s) {
  const t=await tab(id);
  if(!game(t?.url)||(await load(id))?.session!==s.session)throw Error('Game session ended.');
  return t;
}
async function save(id,s,notify=false) {
  await owner(id,s);
  await chrome.storage.session.set({[key(id)]:s});
  if(notify)chrome.tabs.sendMessage(id,{type:'family-analyzer:update',state:payload(s)}).catch(()=>{});
}
async function clear(id){await chrome.storage.session.remove(key(id));await chrome.alarms.clear(key(id));}
async function recover(id,s){
  if(!s.busy&&!s.gold.loading&&!s.activity.loading&&s.scan.status!=='running')return;
  delete s.busy;
  for(const k of ['gold','activity'])if(s[k].loading){s[k].loading=false;s[k].error='Check interrupted. Use the refresh button.';}
  if(s.scan.status==='running'){s.scan.status='partial';s.scan.message='Scan interrupted. Retry failed rows.';}
  await save(id,s,true);
}
async function backoff(e){
  if(limited(e))await chrome.storage.session.set({[BACKOFF]:Date.now()+300000});
}
function friendly(e){
  if(limited(e))return 'Server unavailable, rate limited or access restricted. Checks paused for 5 minutes.';
  if(channelLost(e))return 'Game page connection changed during reading. Press Retry.';
  return errorText(e);
}
function launch(id,fn){
  if(job)return false;
  job={id};
  (async()=>{try{await chrome.alarms.create(WATCH,{periodInMinutes:1});await fn();}
    finally{try{await dispose();}finally{try{await chrome.alarms.clear(WATCH);}finally{job=null;}}}})().catch(()=>{});
  return true;
}

class Pages {
  constructor(id,s){this.id=id;this.s=s;this.last='about:blank';this.navAt=0;this.returnTo=null;this.normalWorker=false;}
  async open(){
    if(worker)await dispose();
    const main=await owner(this.id,this.s);
    const w=await chrome.windows.create({url:'about:blank',focused:false,state:'minimized',type:'normal'});
    const t=w.tabs?.[0]||(await chrome.tabs.query({windowId:w.id}))[0];
    if(!t||t.id===this.id||t.windowId!==w.id||w.id===main.windowId){
      if(w.id!==main.windowId)await chrome.windows.remove(w.id).catch(()=>{});
      throw Error('Background window could not be opened.');
    }
    this.workerId=t.id;worker={tabId:t.id,windowId:w.id,owner:this.id,dedicated:true};
    await chrome.storage.session.set({[WORKER]:worker});
    await this.ensureMinimized();
  }
  async check(){
    await owner(this.id,this.s);
    const t=await tab(this.workerId);
    if(!t||worker?.tabId!==this.workerId||t.windowId!==worker.windowId)throw Error('Background tab was closed or moved.');
    // The only tab of a minimized window is normally active in that window.
    if(t.discarded||t.frozen)throw Error('Background tab was suspended by Chrome. Press Retry.');
    return t;
  }
  async ensureMinimized(){
    for(let attempt=0;attempt<3;attempt++){
      const t=await this.check();
      const w=await chrome.windows.get(t.windowId,{populate:true});
      if(w.state==='minimized')return;
      if(w.tabs?.some(x=>x.id!==t.id))break;
      try{await chrome.windows.update(t.windowId,{state:'minimized'});}catch{}
      for(let poll=0;poll<3;poll++){
        await sleep(250);await this.check();
        if((await chrome.windows.get(t.windowId)).state==='minimized')return;
      }
    }
    throw Error('Background window could not be minimized. Retry.');
  }
  async pace(){const ms=NAV_DELAY-(Date.now()-this.navAt);if(ms>0)await sleep(ms);if(this.normalWorker)await this.check();else await this.ensureMinimized();this.navAt=Date.now();}
  async go(url){
    const t=await this.check();
    const first=this.last==='about:blank'&&(!t.url||t.url==='about:blank');
    if(!game(url)||(!first&&!sameURL(t.url,this.last)&&!sameURL(t.pendingUrl,this.last)))throw Error('Background page changed unexpectedly. Retry.');
    if(sameURL(t.url,url)&&!t.pendingUrl){this.last=t.url;return;}
    this.returnTo=null;
    await this.pace();this.last=url;
    await chrome.tabs.update(this.workerId,{url});
  }
  async ask(command,fields={},timeout=4500){
    await this.check();let timer;
    const send=()=>chrome.tabs.sendMessage(this.workerId,{mfaRead:command,...fields},{frameId:0});
    const request=async()=>{
      try{return await send();}catch(e){
        if(!/receiving end does not exist|could not establish connection/i.test(errorText(e)))throw e;
        // Rebind once, locally, without a page reload or extra game request.
        await this.check();
        await chrome.scripting.executeScript({target:{tabId:this.workerId},files:['dom.js']});
        await this.check();return send();
      }
    };
    try{
      const r=await Promise.race([request(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(`${command}: local read timed out.`)),timeout);})]);
      if(!r?.ok)throw Error(r?.error||'No response from game page.');
      if(command!=='open-rival'&&r.url&&!sameURL(r.url,(await this.check()).url))throw Error('Old page response ignored.');
      return r.data;
    }finally{clearTimeout(timer);}
  }
  async wait(command,route,accept,timeout=30000){
    const end=Date.now()+timeout;let detail='Waiting for game page.';
    do{
      const t=await this.check();
      if(game(t.url)&&!t.pendingUrl&&t.status!=='loading'&&route(new URL(t.url))){
        try{const d=await this.ask(command);if(accept(d)){this.last=(await this.check()).url;return d;}detail=d?.reason||'Unexpected family or rank data.';}
        catch(e){if(terminal(e))throw e;detail=friendly(e);}
      }else if(t.status!=='loading'&&!t.pendingUrl&&t.url&&t.url!=='about:blank'&&!game(t.url))throw Error('Background game session unavailable. Log in and retry.');
      if(Date.now()>=end)break;
      await sleep(350);
    }while(true);
    throw Error(`${command}: ${detail}`);
  }
  async own(){await this.go(OWN);return this.wait('members',ownRoute,d=>d?.complete&&d.own&&d.count>0);}
  async readRanking(start){
    const read=(timeout=30000)=>this.wait('ranking',rankRoute(start),d=>d?.complete&&d.rows[0]?.rank===start,timeout);
    const empty=e=>/^ranking: (?:Ranking: 0\/0 valid rows\.|Family Ranking table not loaded\.)$/.test(errorText(e));
    const current=async()=>{
      const t=await this.check();
      if(t.pendingUrl||t.status==='loading'||!game(t.url)||!rankRoute(start)(new URL(t.url))||!sameURL(t.url,this.last))throw Error('Background page changed unexpectedly. Retry.');
      return t;
    };
    try{return await read();}catch(e){if(!empty(e))throw e;}
    // A minimized game window may leave the ranking table empty. Give the
    // existing page a chance to load in the same unfocused worker window.
    const t=await current();
    const w=await chrome.windows.get(t.windowId,{populate:true});
    if(w.tabs?.length!==1||w.tabs[0].id!==t.id)throw Error('Background window contains other tabs. Retry.');
    if(w.state==='minimized'){
      await chrome.windows.update(w.id,{state:'normal',focused:false});
      if((await chrome.windows.get(w.id)).state==='minimized')throw Error('Background window could not be restored. Retry.');
    }
    this.normalWorker=true;
    try{return await read(10000);}catch(e){if(!empty(e))throw e;}
    // Retry the same ranking page once, without touching the main game tab.
    await this.pace();await chrome.tabs.reload((await current()).id);
    try{return await read();}catch(e){
      if(!empty(e))throw e;
      throw Error(`Ranking page unavailable (${start}-${start+7}): no rows after retry. Open Family Ranking and retry.`);
    }
  }
  async ranks(start){
    const url=rankingURL(start),t=await this.check();
    if(this.returnTo&&sameURL(this.returnTo,url)&&game(t.url)&&rivalRoute(new URL(t.url))&&sameURL(t.url,this.last)&&chrome.tabs.goBack){
      this.returnTo=null;await this.pace();
      const from=t.url;
      try{await chrome.tabs.goBack(this.workerId);}catch{}
      // A SPA history return may reuse the ranking data without reloading.
      const end=Date.now()+3000;
      while(Date.now()<end){const x=await this.check();if(game(x.url)&&rankRoute(start)(new URL(x.url))){this.last=x.url;return this.readRanking(start);}
        if(!sameURL(x.url,from)&&!x.pendingUrl&&x.status!=='loading')throw Error('Background page changed during ranking return.');
        await sleep(250);}
      const x=await this.check();if(!sameURL(x.url,from)||x.pendingUrl)throw Error('Background navigation timed out.');
      this.last=from;
    }
    await this.go(url);
    return this.readRanking(start);
  }
  async stat(member){
    const end=Date.now()+20000;
    let reconnects=0;
    try{
      while(Date.now()<end){
        let result;
        try{result=await this.ask('stat',{member});}
        catch(e){if(!channelLost(e)||reconnects++>=1)throw e;await sleep(350);continue;}
        if(!result?.pending){if(result?.failed||!result)throw Error(result?.reason||'Tooltip unavailable.');return result;}
        await sleep(350);
      }
      throw Error('Tooltip read timed out.');
    }catch(e){if(!terminal(e))await this.ask('stat-cancel',{},1500).catch(()=>{});throw e;}
  }
  async rival(row,cached){
    const direct=familyURL(row.url)||familyURL(cached);
    if(direct){await this.go(direct);}
    else{
      const start=pageStart(row.rank);await this.ranks(start);
      this.returnTo=rankingURL(start);await this.pace();
      try{const result=await this.ask('open-rival',{family:row});if(result?.skipped){this.returnTo=null;return result;}}catch(e){if(!channelLost(e))throw e;}
    }
    try{
      const roster=await this.wait('members',rivalRoute,d=>d?.complete&&!d.own&&d.family===row.name&&d.count>0&&d.rows.some(m=>m.name===row.godfather));
      return {roster,url:familyURL(this.last)};
    }catch(e){
      const t=await this.check();if(game(t.url)&&rivalRoute(new URL(t.url)))this.last=t.url;
      throw e;
    }
  }
}

class MainPages extends Pages {
  async open(){
    const t=await owner(this.id,this.s);
    if(!t.active||t.pendingUrl||t.status==='loading')throw Error('Main game tab is not ready. Return to it and use the refresh button.');
    this.workerId=this.id;this.original=t.url;this.last=t.url;
  }
  async check(){
    const t=await owner(this.id,this.s);
    if(!t.active)throw Error('Main game tab is inactive. Return to it and use the refresh button.');
    if(t.pendingUrl?!sameURL(t.pendingUrl,this.last):!sameURL(t.url,this.last))throw Error('Game page changed manually. Use the refresh button.');
    return t;
  }
  async go(url){
    const t=await this.check();
    if(!game(url))throw Error('Invalid game page.');
    if(sameURL(t.url,url)&&!t.pendingUrl)return;
    this.last=url;
    await chrome.tabs.update(this.id,{url});
  }
  async own(){
    const t=await this.check();
    if(!ownRoute(new URL(t.url)))await this.go(OWN);
    return this.wait('members',ownRoute,d=>d?.complete&&d.own&&d.count>0);
  }
  async restore(){
    if(!this.original)return;
    const t=await owner(this.id,this.s).catch(()=>null);
    // Never override a page the user selected during a check.
    if(!t||(t.pendingUrl?!sameURL(t.pendingUrl,this.last):!sameURL(t.url,this.last)))return;
    if(t.active&&!t.pendingUrl)await this.ask('stat-cancel',{},1500).catch(()=>{});
    const latest=await owner(this.id,this.s).catch(()=>null);
    if(latest&&(latest.pendingUrl?sameURL(latest.pendingUrl,this.last):sameURL(latest.url,this.last))&&!sameURL(this.original,this.last))await chrome.tabs.update(this.id,{url:this.original});
  }
}

function resetFamily(s,family){
  if(s.family&&s.family!==family){s.gold={};s.activity={};s.scan={status:'idle',results:[]};s.routes=[];delete s.statsDraft;s.family=family;return true;}
  s.family=family;return false;
}
async function tick(id){
  const s=await init(id);if(!s)return;await recover(id,s);
  const kinds=['gold','activity'],now=Date.now();
  s.busy='stats';
  const mark=k=>{s[k]={...s[k],attemptedAt:now,loading:true,error:'',message:'Reading family members...'};};
  kinds.forEach(mark);await save(id,s);
  const p=new MainPages(id,s);
  try{
    await p.open();const own=await p.own();
    if(resetFamily(s,own.family)){kinds.forEach(mark);await save(id,s,true);}
    const signature=JSON.stringify(own.rows.map(m=>m.name).sort());
    delete s.statsDraft;
    const rows=new Map();
    let failures=0,detail='';
    for(const [i,m] of own.rows.entries()){
      if(rows.has(m.name))continue;
      if(i%3===0){for(const k of kinds)s[k].message=`Reading members (${rows.size}/${own.count})...`;await save(id,s);}
      try{
        const r=await p.stat({name:m.name,family:own.family});
        if(r?.name!==m.name||!Number.isSafeInteger(r.gold)||r.gold<0||!Number.isSafeInteger(r.activity)||r.activity<0)throw Error('Invalid tooltip values.');
        rows.set(m.name,r);failures=0;
      }catch(e){if(terminal(e))throw e;detail=friendly(e);if(++failures>=3)break;}
    }
    if(rows.size!==own.count)throw Error(`${rows.size}/${own.count} members read. ${detail||'Incomplete data.'} Use the refresh button.`);
    const latest=await p.ask('members');
    if(!latest?.complete||latest.family!==own.family||latest.count!==own.count||JSON.stringify(latest.rows.map(m=>m.name).sort())!==signature){throw Error('Family roster changed. Use the refresh button.');}
    for(const k of kinds){
      const scores=[...rows.values()].map(r=>({name:r.name,value:r[k]}));
      s[k]={...s[k],rows:topThree(scores),checkedAt:Date.now(),loading:false,error:'',message:''};
      if(k==='activity')s[k].lowRows=under300(scores);
    }
  }catch(e){await backoff(e);for(const k of kinds)s[k]={...s[k],loading:false,error:friendly(e).replace(/Press Retry\./g,'Use the refresh button.'),message:''};}
  finally{await p.restore().catch(()=>{});delete s.busy;await save(id,s,true).catch(()=>{});}
}

async function rankHint(id,own,previous){
  const t=await tab(id);
  if(game(t?.url)&&new URL(t.url).pathname==='/game/ranking'&&new URL(t.url).searchParams.get('type')==='families'){
    // Passive read only; no navigation, clicks or scrolling in the user's tab.
    try{const r=await chrome.tabs.sendMessage(id,{mfaRead:'ranking'},{frameId:0});const match=r?.data?.rows?.find(x=>x.name===own.family&&own.rows.some(m=>m.name===x.godfather));if(match)return match.rank;}catch{}
  }
  return previous?.own?.name===own.family?previous.own.rank:null;
}
async function findRanks(p,own,hint,progress){
  const pages=new Map();let ownRank=null;
  const get=async start=>{
    if(pages.has(start))return pages.get(start);
    if(pages.size>=MAX_RANK_PAGES)throw Error('Rank search limit reached. Open your family in Family Ranking and analyze again.');
    await progress(start);const page=await p.ranks(start);pages.set(start,page.rows);
    const row=page.rows.find(r=>r.name===own.family);
    if(row){if(!own.rows.some(m=>m.name===row.godfather))throw Error('Own family identity could not be verified.');ownRank=row.rank;}
    return page.rows;
  };
  if(Number.isSafeInteger(hint)&&hint>0){
    for(const start of [pageStart(hint),pageStart(hint)-8,pageStart(hint)+8]){
      if(start<1)continue;
      await get(start);
      if(ownRank)break;
    }
  }
  if(!ownRank){for(let start=1;!ownRank;start+=8){const rows=await get(start);if(rows.length<8)break;}}
  if(!ownRank)throw Error('Own family not found. Open your family in Family Ranking and analyze again.');
  const min=Math.max(1,ownRank-RANGE),max=ownRank+RANGE,all=[];
  for(let start=pageStart(min);start<=max;start+=8){const rows=await get(start);all.push(...rows);if(rows.length<8)break;}
  if(new Set(all.map(r=>r.rank)).size!==all.length||new Set(all.map(r=>r.name)).size!==all.length)throw Error('Ranking changed during scan. Try again.');
  return {ownRank,rivals:opponents(ownRank,all)};
}
async function scan(id,retry=false){
  const s=await init(id);if(!s)return;await recover(id,s);
  const previous=s.scan;
  s.busy='scan';s.scan={status:'running',results:[],done:0,processed:0,total:null,message:'Reading own family...',startedAt:Date.now()};
  await save(id,s,true);const p=new Pages(id,s);
  try{
    await p.open();const own=await p.own(),levels=familyLevels(own.rows,own.count);
    if(s.family&&s.family!==own.family){s.gold={};s.activity={};s.routes=[];delete s.statsDraft;}
    s.family=own.family;
    const {ownRank,rivals}=await findRanks(p,own,await rankHint(id,own,previous),async start=>{s.scan.message=`Reading ranks ${start}-${start+7}...`;await save(id,s);});
    const signature=JSON.stringify(levels),reuse=retry&&previous.own?.name===own.family&&previous.signature===signature&&Date.now()-(previous.checkedAt||previous.startedAt)<RETRY_AGE;
    const old=new Map((reuse?previous.results:[]).filter(r=>Number.isFinite(r.percent)).map(r=>[r.name,r]));
    const routes=new Map((s.routes||[]).map(r=>[r.name,r]));
    s.scan.own={name:own.family,rank:ownRank,count:levels.length};s.scan.signature=signature;
    const eligible=rivals.filter(r=>!isDefending(r));
    s.scan.skipped=rivals.length-eligible.length;
    s.scan.results=eligible.map(r=>{
      const prior=old.get(r.name);
      return prior?.godfather===r.godfather&&prior.count===r.count?{...r,percent:prior.percent,matched:prior.matched,measuredAt:prior.measuredAt}:{...r,percent:null};
    });
    s.scan.total=s.scan.results.length;
    s.scan.done=s.scan.results.filter(r=>Number.isFinite(r.percent)).length;
    s.scan.processed=s.scan.done;
    await save(id,s);
    let failures=0;
    for(let i=0;i<s.scan.results.length;i++){
      const rival=s.scan.results[i];
      if(Number.isFinite(rival.percent))continue;
      s.scan.message=`Reading ${rival.name}...`;await save(id,s);
      let stop=false;
      try{
        const cached=routes.get(rival.name);
        const visit=await p.rival(rival,cached?.godfather===rival.godfather?cached.url:null);
        if(visit.skipped){
          s.scan.results.splice(i--,1);
          s.scan.skipped++;s.scan.total--;await save(id,s);continue;
        }
        const {roster,url}=visit,other=familyLevels(roster.rows,roster.count);
        s.scan.results[i]={...rival,count:other.length,...matchup(levels,other),measuredAt:Date.now()};
        if(url){routes.set(rival.name,{name:rival.name,godfather:rival.godfather,url});s.routes=[...routes.values()].slice(-90);}
        s.scan.done++;failures=0;
      }catch(e){
        routes.delete(rival.name);s.routes=[...routes.values()];
        s.scan.results[i]={...rival,percent:null,error:friendly(e)};
        if(terminal(e)){s.scan.processed++;throw e;}
        stop=++failures>=3;
      }
      s.scan.processed++;
      if(stop)break;
    }
    const ok=s.scan.done;
    s.scan.status=ok===s.scan.total?'done':'partial';
    s.scan.message=s.scan.total===0?'No eligible opponents.':`${ok}/${s.scan.total} analyzed.`+(s.scan.status==='partial'?' Retry failed families.':'');
    s.scan.checkedAt=Date.now();
  }catch(e){await backoff(e);s.scan.status=s.scan.results.length?'partial':'error';s.scan.message=friendly(e);}
  finally{await dispose().catch(()=>{});delete s.busy;await save(id,s,true).catch(()=>{});}
}

async function consider(id){
  await startup;if(worker?.tabId===id)return;
  const t=await tab(id);if(!game(t?.url)){await clear(id);return;}
  if(job?.id===id||t.status==='loading')return;
  let s=await load(id);if(!s&&!t.active)return;s=s||await init(id);if(!s)return;
  if(!job)await recover(id,s);
}
chrome.tabs.onUpdated.addListener((id,change)=>{if(change.url||change.status==='complete')consider(id).catch(()=>{});});
chrome.tabs.onActivated.addListener(({tabId})=>consider(tabId).catch(()=>{}));
chrome.tabs.onRemoved.addListener(id=>{if(worker?.tabId!==id)clear(id).catch(()=>{});});
chrome.alarms.onAlarm.addListener(a=>{
  if(a.name.startsWith(PREFIX))chrome.alarms.clear(a.name).catch(()=>{});
  if(a.name===WATCH&&!job)startup.then(async()=>{await chrome.alarms.clear(WATCH);const entries=await chrome.storage.session.get(null);for(const k of Object.keys(entries))if(k.startsWith(PREFIX)&&entries[k]?.busy)await consider(Number(k.slice(PREFIX.length)));}).catch(()=>{});
});
chrome.runtime.onMessage.addListener((m,sender,respond)=>{
  if(sender.id!==chrome.runtime.id||!['family-analyzer:ready','family-analyzer:status','family-analyzer:scan','family-analyzer:retry-scan','family-analyzer:refresh'].includes(m?.type))return;
  const page=m.type==='family-analyzer:ready';
  if(page?sender.frameId!==0||!game(sender.url):sender.url!==chrome.runtime.getURL('popup.html'))return;
  const id=page?sender.tab?.id:m.tabId;if(!Number.isInteger(id))return;
  (async()=>{
    await startup;if(worker?.tabId===id)return {ok:true,worker:true};
    const s=await init(id);if(!s)throw Error('Open the game first.');
    if(['family-analyzer:scan','family-analyzer:retry-scan','family-analyzer:refresh'].includes(m.type)){
      if((await read(BACKOFF))>Date.now())throw Error('Server pause in progress. Try again later.');
      if(m.type==='family-analyzer:refresh'&&!(await owner(id,s)).active)throw Error('Return to your main game tab and use the refresh button.');
      if(!launch(id,()=>m.type==='family-analyzer:refresh'?tick(id):scan(id,m.type==='family-analyzer:retry-scan')))throw Error('Another background check is running.');
      return {ok:true};
    }
    if(!job)consider(id).catch(()=>{});return {ok:true,state:payload(s),ready};
  })().then(respond,e=>respond({ok:false,error:friendly(e)}));return true;
});
