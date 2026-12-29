import {sortResults, isDefending} from './model.js';
const $ = id => document.getElementById(id);
const buttons = [...document.querySelectorAll('[data-kind]')];
const medals = ['🥇', '🥈', '🥉'];
const number = value => Number(value).toLocaleString('en-US');
const date = value => new Date(value).toLocaleString();
let tabId, state = null, selected = 'gold', lowActivity = false, ready = {}, connected = false;
let lastLeaders = '', lastResults = '';

function row(body, values, style = '') {
  const tr = document.createElement('tr');
  for (const value of values) tr.insertCell().textContent = value;
  if (style) tr.lastElementChild.className = style;
  body.append(tr);
  return tr;
}
function emptyRow(message) {
  const cell = $('leader-rows').insertRow().insertCell();
  cell.colSpan = 3; cell.className = 'empty'; cell.textContent = message;
}
function renderResults() {
  const rivals = (state?.scan?.results || []).filter(r => !r.skipped && !isDefending(r));
  $('results').hidden = !rivals.length;
  const order = $('sort').value, signature = JSON.stringify([order, rivals]);
  if (lastResults === signature) return;
  lastResults = signature;
  $('war-rows').replaceChildren();
  for (const rival of sortResults(rivals, order)) {
    const p = rival.percent;
    const tr = row($('war-rows'), [String(rival.rank), rival.name, p == null ? '—' : `${p.toFixed(1)}%`], p == null || p === 50 ? 'equal' : p > 50 ? 'good' : 'low');
    if (rival.status?.includes('Attacking')) {
      const icon = document.createElement('img');
      icon.src = 'icons/attack.svg'; icon.alt = icon.title = 'Attacking'; icon.className = 'war-icon'; tr.cells[1].append(' ', icon);
    }
    tr.title = rival.error || (rival.matched ? `${rival.matched} matched members, highest level vs. highest. Estimated from levels only.` : 'Not analyzed.');
  }
}
function renderLeaders(data, gold) {
  const low = !gold && lowActivity;
  $('leader-table').classList.toggle('low-mode', low);
  $('leader-title').textContent = gold ? 'Gold Donated' : low ? 'Activity · Under 300' : 'Activity Today';
  $('value-title').textContent = gold ? 'Gold' : 'Points';
  $('frequency').textContent = low ? (Array.isArray(data.lowRows) ? `${data.lowRows.length} members` : '') : 'Manual';
  const filter = $('activity-filter');
  filter.hidden = gold;
  filter.setAttribute('aria-pressed', String(low));
  filter.title = low ? 'Show top three members' : 'Show members below 300 points';
  filter.setAttribute('aria-label', filter.title);
  const members = low ? data.lowRows : data.rows;
  const signature = JSON.stringify([low, members, low && data.loading]);
  if (lastLeaders === signature) return;
  lastLeaders = signature;
  $('leader-rows').replaceChildren();
  if (low) {
    if (!Array.isArray(members)) emptyRow(data.loading ? 'Checking activity…' : 'Use the refresh button to check activity.');
    else if (!members.length) emptyRow('No members below 300 points.');
    else for (const m of members) row($('leader-rows'), ['', m.name, number(m.value)]);
    return;
  }
  for (let i = 0; i < 3; i++) {
    const member = members?.[i];
    const tr = row($('leader-rows'), [member ? medals[i] : String(i + 1), member?.name ?? '—', member ? number(member.value) : '—']);
    if (member) { tr.firstElementChild.className = 'medal'; tr.firstElementChild.setAttribute('aria-label', `Rank ${i + 1}`); }
  }
}
function renderProgress(scan, running) {
  const known = Number.isInteger(scan.total) && scan.total >= 0 && !!scan.own;
  const visible = running || known && ['done', 'partial', 'error'].includes(scan.status);
  $('scan-progress').hidden = !visible;
  if (!visible) return;
  const progress = $('progress');
  if (!known) {
    progress.removeAttribute('value');
    $('progress-count').textContent = 'Finding opponents…';
    $('progress-percent').textContent = '';
    return;
  }
  const total = scan.total, checked = Math.min(total, Math.max(0, scan.processed ?? scan.done ?? 0));
  const percent = total ? Math.floor(checked * 100 / total) : 100;
  progress.max = total || 1;
  progress.value = total ? checked : 1;
  $('progress-count').textContent = `${checked}/${total} checked`;
  $('progress-percent').textContent = `${percent}%`;
}
function render() {
  const data = state?.[selected] || {}, gold = selected === 'gold';
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.kind === selected)));
  renderLeaders(data, gold);
  const notes = [];
  if (!connected) notes.push('Open the game.');
  else if (!ready[selected]) notes.push('Game data unavailable.');
  else if (data.loading) notes.push(data.message || 'Checking…');
  else if (data.error) notes.push(data.error);
  else if (!data.checkedAt) notes.push('Use the refresh button.');
  if (data.checkedAt) notes.push(`Last checked: ${date(data.checkedAt)}`);
  $('leader-status').textContent = notes.join(' ');
  const scan = state?.scan || {}, running = scan.status === 'running';
  const busy = !!state?.busy || !!state?.gold?.loading || !!state?.activity?.loading || running;
  $('refresh').disabled = !connected || !ready.gold || !ready.activity || busy;
  $('find').disabled = !connected || !ready.scan || busy;
  $('retry-scan').hidden = !connected || scan.status !== 'partial';
  $('retry-scan').disabled = busy;
  $('find').textContent = running ? 'Analyzing opponents…' : 'Analyze Opponents';
  $('war-status').textContent = !connected || !ready.scan ? '' : scan.message || '';
  renderProgress(scan, running);
  $('own').hidden = !scan.own;
  if (scan.own) {
    $('own-name').textContent = scan.own.name;
    $('own-rank').textContent = `#${number(scan.own.rank)}`;
    $('own-count').textContent = number(scan.own.count);
  }
  renderResults();
}
buttons.forEach(button => button.addEventListener('click', () => { selected = button.dataset.kind; render(); }));
$('activity-filter').addEventListener('click', () => { lowActivity = !lowActivity; render(); });
$('sort').addEventListener('change', renderResults);
async function start(type, button, status) {
  button.disabled = true;
  try {
    const r = await chrome.runtime.sendMessage({type: `family-analyzer:${type}`, tabId});
    if (!r?.ok) throw Error(r?.error || 'Check could not start.');
  } catch (e) { render(); $(status).textContent = e.message; }
}
$('find').addEventListener('click', () => start('scan', $('find'), 'war-status'));
$('refresh').addEventListener('click', () => start('refresh', $('refresh'), 'leader-status'));
$('retry-scan').addEventListener('click', () => start('retry-scan', $('retry-scan'), 'war-status'));
chrome.storage.onChanged.addListener((changes, area) => {
  const update = changes[`family-analyzer:${tabId}`];
  if (area !== 'session' || !update) return;
  state = update.newValue || null;
  connected = Boolean(state);
  render();
});
(async () => {
  try {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    tabId = tab?.id;
    connected = !!tab?.url?.startsWith('https://mafiareborn.com/game/');
    if (connected) {
      const r = await chrome.runtime.sendMessage({type: 'family-analyzer:status', tabId});
      if (!r?.ok || r.worker) throw Error(r?.error || 'Open the main game tab.');
      ready = r.ready || {};
      state = (await chrome.storage.session.get(`family-analyzer:${tabId}`))[`family-analyzer:${tabId}`] || r.state;
    }
    render();
  } catch (e) { connected = false; render(); $('war-status').textContent = e.message; }
})();
