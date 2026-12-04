import { allocate, convert } from './money.js';

// Trošak:    { type:'expense', amount, currency, rate, paidBy, split:{ mode, members:[id], values:{id:n} } }
//            mode 'equal'  -> svi izabrani jednako
//            mode 'exact'  -> values su tačni iznosi (minor jedinice valute troška)
//            mode 'shares' -> values su udeli (npr. par = 2)
// Izmirenje: { type:'payment', amount, currency, rate, paidBy: od koga, to: kome }

function weightsOf(e) {
  const ids = e.split?.members || [];
  const mode = e.split?.mode || 'equal';
  const weights = ids.map(id => (mode === 'equal' ? 1 : Math.max(0, Number(e.split.values?.[id]) || 0)));
  return { ids, weights };
}

/** Delovi troška u traženoj valuti (podrazumevano u valuti troška). Zbir je tačno ukupan iznos. */
export function expenseShares(e, currency = e.currency) {
  const total = convert(e.amount, e.currency, currency, e.rate);
  const { ids, weights } = weightsOf(e);
  const parts = allocate(total, weights);
  const shares = {};
  ids.forEach((id, i) => { if (parts[i]) shares[id] = (shares[id] || 0) + parts[i]; });
  return { total, shares };
}

/**
 * Neto stanje po osobi u osnovnoj valuti grupe.
 * net > 0: osobi se duguje; net < 0: osoba duguje. Zbir svih net je uvek 0.
 */
export function computeBalances(expenses, base) {
  const net = {}, paid = {}, consumed = {};
  let spent = 0;
  const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
  for (const e of expenses) {
    if (e.type === 'payment') {
      const amt = convert(e.amount, e.currency, base, e.rate);
      add(net, e.paidBy, amt);
      add(net, e.to, -amt);
      continue;
    }
    const { total, shares } = expenseShares(e, base);
    if (!Object.keys(shares).length) continue;
    spent += total;
    add(net, e.paidBy, total);
    add(paid, e.paidBy, total);
    for (const [id, s] of Object.entries(shares)) {
      add(net, id, -s);
      add(consumed, id, s);
    }
  }
  return { net, paid, consumed, spent };
}

/** Bez Smart Conta: svako vraća direktno onome ko je platio (prebijeno po paru osoba). */
export function pairwiseDebts(expenses, base) {
  const owe = new Map();
  const key = (a, b) => `${a}\u0000${b}`;
  const add = (debtor, creditor, v) => {
    if (debtor === creditor || !v) return;
    owe.set(key(debtor, creditor), (owe.get(key(debtor, creditor)) || 0) + v);
  };
  for (const e of expenses) {
    if (e.type === 'payment') {
      add(e.to, e.paidBy, convert(e.amount, e.currency, base, e.rate));
      continue;
    }
    const { shares } = expenseShares(e, base);
    for (const [id, s] of Object.entries(shares)) add(id, e.paidBy, s);
  }
  const out = [];
  const seen = new Set();
  for (const k of owe.keys()) {
    const [a, b] = k.split('\u0000');
    const pair = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (seen.has(pair)) continue;
    seen.add(pair);
    const d = (owe.get(key(a, b)) || 0) - (owe.get(key(b, a)) || 0);
    if (d > 0) out.push({ from: a, to: b, amount: d });
    else if (d < 0) out.push({ from: b, to: a, amount: -d });
  }
  return out.sort((x, y) => y.amount - x.amount || x.from.localeCompare(y.from));
}

/**
 * Smart Conto: najmanji mogući broj uplata da se svi izmire.
 *
 * Ako se ljudi mogu podeliti u k grupica čiji je zbir stanja 0, svaka grupica od m ljudi
 * se izmiri sa m-1 uplata, pa je ukupno n-k uplata. Maksimalan broj takvih grupica
 * tražimo dinamičkim programiranjem po podskupovima (tačan optimum do 16 osoba
 * sa otvorenim dugom); iznad toga koristimo pohlepni algoritam (najviše n-1 uplata).
 */
export function simplify(net) {
  const people = Object.entries(net)
    .filter(([, v]) => v !== 0)
    .sort((a, b) => a[0].localeCompare(b[0]));
  if (!people.length) return [];
  const total = people.reduce((s, [, v]) => s + v, 0);
  const groups = people.length <= 16 && total === 0
    ? zeroSumPartition(people.map(([, v]) => v)).map(g => g.map(i => people[i]))
    : [people];
  return groups.flatMap(settleGreedy).sort((x, y) => y.amount - x.amount || x.from.localeCompare(y.from));
}

function zeroSumPartition(vals) {
  const n = vals.length;
  const size = 1 << n;
  const sum = new Float64Array(size);
  const dp = new Int8Array(size);
  for (let mask = 1; mask < size; mask++) {
    const low = 31 - Math.clz32(mask & -mask);
    sum[mask] = sum[mask ^ (1 << low)] + vals[low];
    let best = 0;
    for (let m = mask; m; m &= m - 1) {
      const bit = m & -m;
      if (dp[mask ^ bit] > best) best = dp[mask ^ bit];
    }
    dp[mask] = best + (sum[mask] === 0 ? 1 : 0);
  }
  // Rekonstrukcija: idemo od punog skupa ka praznom; svaki put kad ostatak ima zbir 0,
  // izbačeni elementi od prethodne granice čine jednu grupicu.
  const groups = [];
  let mask = size - 1;
  let current = [];
  while (mask) {
    const target = dp[mask] - (sum[mask] === 0 ? 1 : 0);
    let pick = -1;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i) && dp[mask ^ (1 << i)] === target) { pick = i; break; }
    }
    current.push(pick);
    mask ^= 1 << pick;
    if (sum[mask] === 0) { groups.push(current); current = []; }
  }
  return groups;
}

function settleGreedy(group) {
  const cred = group.filter(([, v]) => v > 0).map(([id, v]) => [id, v]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const debt = group.filter(([, v]) => v < 0).map(([id, v]) => [id, -v]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const out = [];
  let i = 0, j = 0;
  while (i < cred.length && j < debt.length) {
    const amount = Math.min(cred[i][1], debt[j][1]);
    if (amount > 0) out.push({ from: debt[j][0], to: cred[i][0], amount });
    cred[i][1] -= amount;
    debt[j][1] -= amount;
    if (cred[i][1] === 0) i++;
    if (debt[j][1] === 0) j++;
  }
  return out;
}
