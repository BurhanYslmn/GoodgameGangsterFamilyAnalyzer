(() => {
  if (globalThis.MFA_DOM) return;
  const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  // React may concatenate adjacent text nodes: Members22 / 25, for example.
  function text(el) {
    if (!el) return '';
    const parts = [];
    function walk(n) {
      if (n.nodeType === 3) parts.push(n.textContent);
      else if (n.nodeType === 1 && !n.matches('svg,img,script,style')) for (const child of n.childNodes) walk(child);
    }
    walk(el);
    return clean(parts.join(' '));
  }
  function number(value) {
    const s = clean(value);
    if (!/^(?:\d+|\d{1,3}(?:[,. ]\d{3})+)$/.test(s)) return null;
    const n = Number(s.replace(/[,. ]/g, ''));
    return Number.isSafeInteger(n) ? n : null;
  }
  const shown = el => !!el?.getClientRects().length && !['hidden','collapse'].includes(getComputedStyle(el).visibility) && getComputedStyle(el).display !== 'none';
  const params = () => new URL(location.href).searchParams;
  const familyPage = () => location.pathname === '/game/family' && (params().get('view') || 'home') === 'home';
  const ownPage = () => familyPage() && !params().get('familyId');
  const rankingPage = () => location.pathname === '/game/ranking' && params().get('type') === 'families';
  const rowSelector = 'button[class*="_memberRow_"]';
  const heading = el => text(el?.querySelector('h2')).match(/^Members\s*(\d+)\s*\/\s*(\d+)$/i);
  function memberPanel() {
    const panels = [...document.querySelectorAll('section[role="tabpanel"]')];
    return panels.find(p => p.querySelector(rowSelector) && heading(p)) || panels.find(p => heading(p));
  }
  function memberRows(panel) {
    return [...(panel?.querySelectorAll(rowSelector) || [])].map(el => {
      const label = el.querySelector('.ggbutton-label, .mantine-Button-label');
      const fields = [...(label?.children || [])].filter(n => n.localName === 'span').map(text).filter(Boolean);
      let name = '', level = null, rank = null;
      if (fields.length >= 2) {
        name = fields[0]; level = number(fields[1]); rank = number(fields[2]);
      }
      if (!name || !level) {
        const m = text(el).match(/^(.+?)\s+(\d+)\s+([\d,.]+|[—–-])$/);
        if (m) { name = m[1]; level = number(m[2]); rank = number(m[3]); }
      }
      return {el, name, level, rank};
    });
  }
  function members() {
    if (!familyPage()) return {complete:false, reason:'Not on family home page.'};
    const family = text(document.querySelector('aside h1'));
    const panel = memberPanel();
    if (!panel) {
      const button = document.querySelector('button[role="tab"][aria-label="Members"]');
      if (button && shown(button) && !button.disabled && button.getAttribute('aria-selected') === 'false') button.click();
      return {family, complete:false, reason:'Members panel not loaded.'};
    }
    const m = heading(panel), count = number(m?.[1]), capacity = number(m?.[2]);
    const rows = memberRows(panel).map(({el,...r}) => r);
    const names = new Set(rows.map(r => r.name));
    const valid = rows.filter(r => r.name && r.level > 0).length;
    const complete = !!family && count !== null && capacity !== null && count <= capacity && count <= 100 && rows.length === count && names.size === count && valid === count;
    // Player rank can be absent; it is not needed for level strength.
    return {family, count, capacity, complete, rows, own:ownPage(), reason:complete?'':`Members: ${valid}/${count ?? '?'} valid levels, ${rows.length} rows.`};
  }
  const headers = ['Rank','Country','Family','Members','Level','Godfather','Honor','Status'];
  function rankingTable() {
    return [...document.querySelectorAll('table')].find(t => {
      const h = [...t.querySelectorAll('thead th')].filter(c => !c.hasAttribute('data-mfa-power')).map(text);
      return h.length === headers.length && h.every((v,i) => v === headers[i]);
    });
  }
  const cells = tr => [...tr.cells].filter(c => !c.hasAttribute('data-mfa-power'));
  function ranking() {
    if (!rankingPage()) return {complete:false,reason:'Not on Family Ranking.'};
    const table = rankingTable();
    if (!table) return {complete:false,reason:'Family Ranking table not loaded.'};
    const rows = [...table.querySelectorAll('tbody tr')].map(tr => {
      const c = cells(tr);
      if (c.length !== 8) return null;
      const name = text(c[2]) || clean(c[7].querySelector('[aria-label$=" battle status"]')?.getAttribute('aria-label')?.replace(/ battle status$/,''));
      const rank = number(text(c[0])), count = number(text(c[3]));
      if (!name || !rank || count === null) return null;
      const status = [...c[7].querySelectorAll('[aria-label]')].map(el=>el.getAttribute('aria-label'))
        .filter(label=>label==='Attacking'||label==='Defending');
      const link = c[2].querySelector('a[href]');
      const url = link ? new URL(link.href, location.href) : null;
      return {rank,name,count,godfather:text(c[5]),honor:number(text(c[6])),status:[...new Set(status)],
        ...(url && url.origin===location.origin && url.pathname==='/game/family' && /^\d+$/.test(url.searchParams.get('familyId')||'') ? {url:url.href} : {})};
    });
    const complete = rows.length > 0 && rows.length <= 8 && rows.every((r,i) => r && (i === 0 || r.rank === rows[i-1].rank + 1));
    return {rows:rows.filter(Boolean),complete,reason:complete?'':`Ranking: ${rows.filter(Boolean).length}/${rows.length} valid rows.`};
  }
  function openRival(expected) {
    if (!rankingPage()) throw Error('Not on Family Ranking.');
    const table = rankingTable();
    const tr = [...(table?.querySelectorAll('tbody tr') || [])].find(r => {
      const c = cells(r);
      return c.length === 8 && number(text(c[0])) === expected.rank && text(c[2]) === expected.name && text(c[5]) === expected.godfather;
    });
    const rowCells = cells(tr || {cells:[]});
    if (rowCells[7]?.querySelector('[aria-label="Defending"]')) return {skipped:true,status:[...new Set([...rowCells[7].querySelectorAll('[aria-label]')].map(el=>el.getAttribute('aria-label')).filter(v=>v==='Attacking'||v==='Defending'))]};
    const button = rowCells[2]?.querySelector('button, a[href]');
    if (!button || !shown(button) || button.disabled || button.getAttribute('aria-disabled') === 'true' || text(button) !== expected.name) throw Error(`Family ${expected.name} not found on its ranking page.`);
    if (button.localName === 'a') {
      const u = new URL(button.href, location.href);
      if (u.origin !== location.origin || u.pathname !== '/game/family') throw Error('Unexpected family link.');
    }
    button.click();
    return true;
  }
  // Read the two labelled values in the visible tooltip, never player rank or level.
  function parseStats(value) {
    const s = clean(value);
    const gold = number(s.match(/\b(?:gold\s*donated|donated\s*gold)\s*:?\s*(\d+(?:[,. ]\d{3})*)(?![\d,.])/i)?.[1]);
    const activity = number(s.match(/\b(?:activity\s*today|today'?s?\s*activity)\s*:?\s*(\d+(?:[,. ]\d{3})*)(?![\d,.])/i)?.[1]);
    return gold === null || activity === null ? null : {gold,activity};
  }
  function visibleStats() {
    const values = new Map(), candidates = new Set();
    // Tooltip content can be rendered outside the member row (Mantine portal).
    const roots = document.querySelectorAll('[role="tooltip"], [class*="Tooltip-tooltip"]');
    for (const root of roots) candidates.add(root);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (!/gold|donated|activity/i.test(walker.currentNode.textContent)) continue;
      let el = walker.currentNode.parentElement;
      if (el?.closest('script,style,svg,form,[contenteditable]')) continue;
      for (let depth = 0; el && depth < 7 && el !== document.body; depth++, el = el.parentElement) {
        if (el.textContent.length > 500) break;
        candidates.add(el);
      }
    }
    for (const el of candidates) {
      if (!shown(el) || el.closest('[aria-hidden="true"], [hidden]') || Number(getComputedStyle(el).opacity) === 0 || (el.checkVisibility && !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) || el.textContent.length > 500) continue;
      const stats = parseStats(text(el)) || parseStats(el.innerText);
      if (stats) values.set(`${stats.gold}:${stats.activity}`, stats);
    }
    return [...values.values()];
  }
  // Use the same mouse enter/leave sequence as the working Data Collector.
  // No clicks, cursor movement, network hooks or game API requests.
  function hover(target, enter) {
    if (!target?.isConnected) return;
    const r = target.getBoundingClientRect();
    const opts = {bubbles:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,relatedTarget:null};
    if (enter) {
      target.dispatchEvent(new PointerEvent('pointerover',opts));
      target.dispatchEvent(new MouseEvent('mouseover',opts));
      target.dispatchEvent(new MouseEvent('mouseenter',{...opts,bubbles:false}));
    } else {
      target.dispatchEvent(new MouseEvent('mouseout',opts));
      target.dispatchEvent(new MouseEvent('mouseleave',{...opts,bubbles:false}));
      target.dispatchEvent(new PointerEvent('pointerout',opts));
    }
  }
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  let current = null, lastTarget = null, preferred = 0;
  function stopStat() {
    const task = current; current = null;
    if (task?.target) hover(task.target,false);
    if (lastTarget && lastTarget !== task?.target) hover(lastTarget,false);
    lastTarget = null;
    return true;
  }
  function assertStat(task) {
    if (current !== task || !ownPage() || !task.row.isConnected || text(document.querySelector('aside h1')) !== task.family) throw Error('Family page or member changed.');
    if (task.interrupted) throw Error('Mouse moved over another member. Retry when the list is idle.');
  }
  // Close an existing tooltip before each read so even identical consecutive
  // values cannot be attributed to the wrong player.
  async function clearTooltip(task) {
    if (lastTarget) hover(lastTarget,false);
    for (const el of document.querySelectorAll(`${rowSelector}:hover`)) {
      const leaf = [...el.querySelectorAll(':hover')].at(-1);
      if (leaf) hover(leaf,false);
      hover(el,false);
    }
    const end = Date.now()+2200;
    do {
      await sleep(150); assertStat(task);
      if (!visibleStats().length) return;
    } while (Date.now()<end);
    throw Error('Previous tooltip is still visible. Move the mouse off the member list and retry.');
  }
  async function readMember(task) {
    const row = task.row;
    row.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    await sleep(150); assertStat(task);
    const leaves = [...row.querySelectorAll('span,div')].filter(el=>shown(el)&&text(el)&&!el.children.length).slice(0,5);
    const targets = [row,...leaves];
    const indexes = [...new Set([preferred,...targets.keys()])].filter(i=>targets[i]);
    for (const index of indexes) {
      await clearTooltip(task); assertStat(task);
      task.target = targets[index]; lastTarget = task.target;
      hover(task.target,true);
      try {
        // Match the collector's 650 ms tooltip opening delay. Poll locally,
        // not over an asynchronous Chrome message channel.
        await sleep(650); assertStat(task);
        const end = Date.now()+1200;
        do {
          const values = visibleStats();
          if (values.length === 1) { preferred=index; return {name:task.name,...values[0]}; }
          if (Date.now()>=end) break;
          await sleep(100); assertStat(task);
        } while(true);
      } finally {
        if (current===task) {hover(task.target,false);task.target=null;}
      }
    }
    throw Error('Gold donated / Activity today tooltip unavailable.');
  }
  // Genuine mouse movement to another row during a synthetic hover can
  // invalidate the result. Stop instead of assigning another member's stats.
  document.addEventListener('mousemove',event=>{
    if (!event.isTrusted || !current?.target) return;
    const row = event.target.closest?.(rowSelector);
    if (row && row !== current.row) current.interrupted=true;
  },true);
  // Start a local bounded task and respond immediately. The caller polls the
  // result; an open Chrome response channel is never required for the hover.
  function memberStats({family,name}) {
    if (!ownPage() || text(document.querySelector('aside h1')) !== family) {stopStat();throw Error('Own family page changed.');}
    if (current?.name===name && current.family===family) {
      if (!current.result) return {pending:true};
      return current.result;
    }
    if (current) stopStat();
    const matches = memberRows(memberPanel()).filter(x=>x.name===name);
    if (matches.length !== 1) throw Error(`Member not found: ${name}`);
    const task={family,name,row:matches[0].el,target:null,result:null,interrupted:false};
    current=task;
    readMember(task).then(result=>{
      if (current===task) task.result=result;
    },error=>{
      if (current===task) task.result={failed:true,reason:error.message};
    });
    return {pending:true};
  }
  function pageError() {
    const labels=[document.title,...[...document.querySelectorAll('h1')].map(text)];
    if (labels.some(t=>/^(?:\s*429\b|too many requests|rate limit(?:ed| exceeded)?)/i.test(t))) return 'RATE_LIMIT: Server requested a pause.';
    if (labels.some(t=>/^(?:\s*50[234]\b|service unavailable|bad gateway|gateway timeout)/i.test(t))) return 'SERVER_BUSY: Server unavailable.';
    if (labels.some(t=>/^(?:\s*403\b|access denied|forbidden|verify you are human|captcha required)/i.test(t))) return 'ACCESS_DENIED: Server restricted access.';
    return '';
  }
  globalThis.MFA_DOM={text,number,members,ranking,rankingTable,cells,openRival,memberStats,stopStat};
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    if (sender.id!==chrome.runtime.id || !['members','ranking','open-rival','stat','stat-cancel'].includes(message?.mfaRead)) return;
    const url=location.href;
    try {
      const error=pageError();if(error)throw Error(error);
      let data;
      if(message.mfaRead==='members')data=members();
      else if(message.mfaRead==='ranking')data=ranking();
      else if(message.mfaRead==='open-rival')data=openRival(message.family);
      else if(message.mfaRead==='stat-cancel')data=stopStat();
      else data=memberStats(message.member);
      respond({ok:true,data,url});
    }catch(error){respond({ok:false,error:error.message,url});}
    // Synchronous response only: navigation cannot orphan a long-lived reply.
  });
})();
