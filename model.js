export const RANGE = 20;

export function integer(value, label = 'Number', min = 0) {
  const text = String(value ?? '').trim();
  if (!/^(?:\d+|\d{1,3}(?:[,.\s]\d{3})+)$/.test(text)) throw Error(`${label}: invalid number.`);
  const n = Number(text.replace(/[,.\s]/g, ''));
  if (!Number.isSafeInteger(n) || n < min) throw Error(`${label}: invalid number.`);
  return n;
}

function name(value) {
  if (typeof value !== 'string' || !value.trim()) throw Error('Missing name.');
  return value.trim();
}

function unique(rows, key) {
  if (new Set(rows.map(key)).size !== rows.length) throw Error('Duplicate data; list may be incomplete.');
  return rows;
}

function scores(rows) {
  return unique(rows.map(row => ({name: name(row.name), value: integer(row.value, 'Points')})), row => row.name);
}

export function topThree(rows) {
  return scores(rows).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)).slice(0, 3);
}

export function under300(rows) {
  return scores(rows).filter(row => row.value < 300)
    .sort((a, b) => a.value - b.value || a.name.localeCompare(b.name));
}

export function opponents(ownRank, rows) {
  return unique(rows, row => row.rank)
    .filter(row => row.rank !== ownRank && Math.abs(row.rank - ownRank) <= RANGE)
    .sort((a, b) => a.rank - b.rank);
}

export const isDefending = row => row?.status?.includes('Defending') === true;

const strongestFirst = levels => [...levels].sort((a, b) => b - a);

export function familyLevels(rows, expectedCount) {
  const members = unique(rows.map(row => ({name: name(row.name), level: integer(row.level, 'Member level', 1)})), row => row.name);
  if (!members.length || members.length !== expectedCount) throw Error('Incomplete family member list.');
  return strongestFirst(members.map(member => member.level));
}

// Sort both families independently, regardless of roster or family role order.
// Pair highest with highest, then second-highest with second-highest, etc.
// Exclude unmatched members. The mean level share is not a calibrated win rate.
export function matchup(own, rival) {
  if (!own.length || !rival.length || [...own, ...rival].some(n => !Number.isSafeInteger(n) || n < 1)) throw Error('Missing or invalid member levels.');
  const a = strongestFirst(own), b = strongestFirst(rival);
  const matched = Math.min(a.length, b.length);
  let share = 0;
  for (let i = 0; i < matched; i++) share += a[i] / (a[i] + b[i]);
  return {matched, percent: Math.round(1000 * share / matched) / 10};
}

export function sortResults(rows, order) {
  return [...rows].sort((a, b) => {
    if (order !== 'highest' && order !== 'lowest') return a.rank - b.rank;
    const av = Number.isFinite(a.percent), bv = Number.isFinite(b.percent);
    if (av !== bv) return av ? -1 : 1;
    return (av ? (order === 'highest' ? b.percent - a.percent : a.percent - b.percent) : 0) || a.rank - b.rank;
  });
}
