// Deo troška po osobi — ista matematika kao js/money.js (allocate) i js/balance.js (expenseShares).
// Kopija (CommonJS) za Vercel funkciju api/notify.js. Test u test/push.test.mjs proverava da se slažu.

const DECIMALS = { EUR: 2, RSD: 0 };
const MINOR = { EUR: 100, RSD: 1 };

function allocate(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!(sum > 0) || !total) return weights.map(() => 0);
  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const raw = weights.map(w => (abs * w) / sum);
  const out = raw.map(Math.floor);
  let rest = abs - out.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => [r - out[i], i])
    .filter(([, i]) => weights[i] > 0)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; rest > 0 && order.length; k++, rest--) out[order[k % order.length][1]]++;
  return out.map(v => v * sign);
}

/** { memberId: iznos u minor jedinicama valute troška } */
function expenseShares(e) {
  const ids = e.split?.members || [];
  const mode = e.split?.mode || 'equal';
  const weights = ids.map(id => (mode === 'equal' ? 1 : Math.max(0, Number(e.split.values?.[id]) || 0)));
  const parts = allocate(e.amount, weights);
  const shares = {};
  ids.forEach((id, i) => { if (parts[i]) shares[id] = (shares[id] || 0) + parts[i]; });
  return shares;
}

function format(minor, cur) {
  const d = DECIMALS[cur] ?? 2;
  return new Intl.NumberFormat('sr-Latn-RS', {
    style: 'currency', currency: cur, minimumFractionDigits: d, maximumFractionDigits: d,
  }).format(minor / (MINOR[cur] ?? 100));
}

/**
 * Ko dobija notifikaciju za novi trošak/izmirenje i sa kojim tekstom.
 * Vraća [{ uid, title, body }]. Onaj ko je uneo trošak ne dobija ništa.
 */
function recipients(group, e) {
  const byId = new Map((group.members || []).map(m => [m.id, m]));
  const author = (group.members || []).find(m => m.uid && m.uid === e.createdBy);
  const who = author?.name || 'Neko';
  const out = [];
  const push = (memberId, body) => {
    const m = byId.get(memberId);
    if (m?.uid && m.uid !== e.createdBy && !out.some(x => x.uid === m.uid)) out.push({ uid: m.uid, title: group.name || 'Conto', body });
  };
  if (e.type === 'payment') {
    const from = byId.get(e.paidBy)?.name || 'Neko';
    push(e.to, `${from} ti je vratio/la ${format(e.amount, e.currency)}`);
    return out;
  }
  for (const [id, part] of Object.entries(expenseShares(e))) {
    if (part > 0) push(id, `${who} je dodao/la „${e.title || 'Trošak'}” ${format(e.amount, e.currency)} · tvoj deo ${format(part, e.currency)}`);
  }
  return out;
}

module.exports = { allocate, expenseShares, format, recipients };
