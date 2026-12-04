// Izvedeni podaci za prikaz: ko sam ja u grupi, stanja, Smart Conto uplate.
import { computeBalances, pairwiseDebts, simplify } from './balance.js';
import { convert, CURRENCIES } from './money.js';
import { ms } from './text.js';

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
