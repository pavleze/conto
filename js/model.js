// Izvedeni podaci za prikaz: ko sam ja u grupi, stanja, Smart Conto uplate.
import { computeBalances, pairwiseDebts, simplify, expenseShares } from './balance.js';
import { convert, format, CURRENCIES } from './money.js';
import { ms, nPeople } from './text.js';

export const TOL = 1; // 1 cent / 1 dinar se smatra izmirenim (ostatak od konverzije)

export const meIn = (group, uid) => group?.members?.find(m => m.uid && m.uid === uid) || null;
export const memberById = (group, id) => group.members.find(m => m.id === id) || { id, name: 'Bivši član', uid: null, gone: true };
export const isMe = (group, id, uid) => memberById(group, id).uid === uid && !!uid;
export const nameOf = (group, id, uid) => (isMe(group, id, uid) ? 'Ti' : memberById(group, id).name);

const cache = new WeakMap();
export function summarize(group, expenses = [], uid) {
  const hit = cache.get(expenses);
  if (hit && hit.group === group && hit.uid === uid) return hit.res;
  const base = CURRENCIES[group.base] ? group.base : 'EUR';
  const { net, paid, consumed, spent } = computeBalances(expenses, base);
  const all = {};
  for (const m of group.members) all[m.id] = net[m.id] || 0;
  for (const [id, v] of Object.entries(net)) if (!(id in all)) all[id] = v;
  const me = meIn(group, uid);
  const smart = simplify(all).filter(t => t.amount > TOL);
  const pair = pairwiseDebts(expenses, base).filter(t => t.amount > TOL);
  const res = {
    base, net: all, paid, consumed, spent, me,
    myNet: me ? all[me.id] || 0 : 0,
    myShare: me ? consumed[me.id] || 0 : 0,
    smart, pair,
    smartOn: group.smart !== false,
    transfers: group.smart !== false ? smart : pair,
    lastActivity: Math.max(ms(group.updatedAt), ...expenses.map(e => ms(e.createdAt))),
  };
  cache.set(expenses, { group, uid, res });
  return res;
}

/** Iznos iz osnovne valute grupe u valutu prikaza. */
export const toDisplay = (group, minor, base, display) => convert(minor, base, display, group.rate);

export function sortedExpenses(list = []) {
  return [...list].sort((a, b) => (b.date || '').localeCompare(a.date || '') || ms(b.createdAt) - ms(a.createdAt));
}

export function inviteUrl(gid) {
  return `${location.origin}${location.pathname}#/join/${gid}`;
}

/** Kako se trošak odnosi na mene: { cls, text } za sitni red ispod iznosa. */
export function myEffect(e, meId) {
  if (!meId) return null;
  if (e.type === 'payment') {
    if (e.paidBy === meId) return { cls: '', text: 'ti si dao/la' };
    if (e.to === meId) return { cls: '', text: 'ti si primio/la' };
    return { cls: 'muted', text: 'ne odnosi se na tebe' };
  }
  const mine = expenseShares(e).shares[meId] || 0;
  if (e.paidBy === meId) {
    const lent = e.amount - mine;
    return lent > 0 ? { cls: 'pos', text: `dobijaš ${format(lent, e.currency)}` } : { cls: 'muted', text: 'samo tvoje' };
  }
  if (mine > 0) return { cls: 'neg', text: `duguješ ${format(mine, e.currency)}` };
  return { cls: 'muted', text: 'ne učestvuješ' };
}

/** Naslov i podnaslov reda troška. */
export function expenseLines(g, e, uid, { withGroup = false } = {}) {
  const me = meIn(g, uid);
  const label = id => nameOf(g, id, uid);
  if (e.type === 'payment') {
    return { title: `${label(e.paidBy)} → ${label(e.to)}`, sub: withGroup ? `${g.name} · izmirenje` : 'Izmirenje' };
  }
  const n = e.split?.members?.length || 0;
  const who = `Platio/la ${e.paidBy === me?.id ? 'ti' : label(e.paidBy)}`;
  const scope = n === g.members.length ? 'svi' : nPeople(n);
  return { title: e.title, sub: withGroup ? `${g.name} · ${who}` : `${who} · ${scope}` };
}

/**
 * Spaja izmenjene članove iz podešavanja sa najnovijim stanjem grupe.
 * Dok je sheet otvoren, neko može da uđe preko linka ili mejla (ili da napusti grupu);
 * bez ovoga bi čuvanje starog spiska tu osobu tiho izbacilo iz grupe.
 *   original: članovi kad je sheet otvoren, latest: članovi sada, edited: izmene korisnika
 */
export function mergeMembers(original, latest, edited) {
  const orig = new Map(original.map(m => [m.id, m]));
  const now = new Map(latest.map(m => [m.id, m]));
  const keep = new Set(edited.map(m => m.id));
  const out = edited.map(m => {
    const o = orig.get(m.id), l = now.get(m.id);
    // uid menja samo ulazak/izlazak; ako ga korisnik u sheetu nije dirao, važi najnovije stanje
    if (!o || !l || (m.uid || null) !== (o.uid || null)) return m;
    return { ...m, uid: l.uid || null, photo: m.photo || l.photo || null, email: m.email || l.email || null };
  });
  for (const l of latest) {
    if (keep.has(l.id)) continue;
    const o = orig.get(l.id);
    // novi član u međuvremenu, ili uklonjeno mesto koje je neko u međuvremenu preuzeo
    if (!o || (l.uid && !o.uid)) out.push({ ...l });
  }
  return out;
}
