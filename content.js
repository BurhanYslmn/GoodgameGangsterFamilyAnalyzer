(() => {
  if (globalThis.MFA_OVERLAY) return;
  globalThis.MFA_OVERLAY = true;
  const DOM = globalThis.MFA_DOM, selector = '[data-mfa-power]';
  let state = null, frame = 0, drawn = false;
  const onRanking = () => location.pathname === '/game/ranking' && new URL(location.href).searchParams.get('type') === 'families';
  function remove() {
    if (drawn) document.querySelectorAll(selector).forEach(el => el.remove());
    drawn = false;
  }
  function write(row, before, value, color, tip) {
    let cell = [...row.children].find(el => el.hasAttribute('data-mfa-power'));
    if (!cell) {
      cell = document.createElement(before.localName);
      cell.setAttribute('data-mfa-power', ''); cell.className = before.className;
      cell.style.cssText = 'width:76px;min-width:60px;text-align:center;white-space:nowrap;padding:0 4px;font-weight:bold;font-size:12px;';
    }
    if (cell.nextElementSibling !== before) row.insertBefore(cell, before);
    if (cell.textContent !== value) cell.textContent = value;
    if (cell.style.color !== color) cell.style.color = color;
    if (cell.title !== tip) cell.title = tip;
  }
  function render() {
    frame = 0;
    const scan = state?.scan;
    if (!onRanking() || !scan?.results?.length || !['done', 'partial', 'error'].includes(scan.status)) { remove(); return; }
    const table = DOM.rankingTable();
    if (!table) { remove(); return; }
    for (const cell of document.querySelectorAll(selector)) if (!table.contains(cell)) cell.remove();
    const head = table.querySelector('thead tr'), h = DOM.cells(head);
    if (h.length !== 8) return;
    const tip = 'Highest level vs. highest, descending order; not actual battle odds.';
    write(head, h[7], 'Est. win %', '', tip); drawn = true;
    const byName = new Map(scan.results.map(x => [x.name, x]));
    for (const tr of table.querySelectorAll('tbody tr')) {
      const c = DOM.cells(tr); if (c.length !== 8) continue;
      const name = DOM.text(c[2]), leader = DOM.text(c[5]);
      const item = byName.get(name);
      const defending = c[7].querySelector('[aria-label="Defending"]');
      const result = !defending && !item?.skipped && !item?.status?.includes('Defending') && item?.godfather === leader ? item : null;
      const percent = result?.percent;
      const value = name === scan.own?.name ? 'Own' : percent == null ? '\u2014' : `${percent.toFixed(1)}%`;
      const color = percent == null || percent === 50 ? '#475569' : percent > 50 ? '#166534' : '#b91c1c';
      write(tr, c[7], value, color, result?.error || (result?.matched ? `${result.matched} matched members. ${tip}` : tip));
    }
  }
  const schedule = () => { if (!frame && (drawn || onRanking() && state?.scan?.results?.length)) frame = requestAnimationFrame(render); };
  const setState = s => { state = s; schedule(); };
  // The isolated worker only needs the DOM reader, not a ranking observer.
  chrome.runtime.sendMessage({type: 'family-analyzer:ready'}).then(r => {
    if (!r?.ok || r.worker) return;
    chrome.runtime.onMessage.addListener(m => { if (m?.type === 'family-analyzer:update') setState(m.state); });
    new MutationObserver(schedule).observe(document.documentElement, {childList: true, subtree: true, characterData: true});
    addEventListener('popstate', schedule);
    setState(r.state);
  }).catch(() => {});
})();
