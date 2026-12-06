// Demo backend (samo lokalno, ?demo): isti API kao Firebase, podaci u memoriji.
import { shortId, todayStr } from './text.js';

const ME = { uid: 'demo-me', name: 'Pavle Zečević', email: 'pavle@primer.rs', photo: null };
const params = new URLSearchParams(location.search);
let signedIn = params.get('demo') !== 'login';
let userCb = () => {};
const groups = new Map();
const expenses = new Map();
const listeners = new Set();
const clone = o => structuredClone(o);
const notify = () => queueMicrotask(() => listeners.forEach(l => l()));
let onError = () => {};
export function setErrorHandler(fn) { onError = fn; }

const day = n => todayStr(new Date(Date.now() - n * 864e5));
let clock = Date.now() - 10 * 864e5;
const tick = () => (clock += 60000);

function seed() {
  const m = (id, name, uid = null) => ({ id, name, uid });
  const kop = {
    id: 'kopaonik', name: 'Kopaonik 2026', icon: 'ski', base: 'EUR', rate: 117.2, smart: true,
    members: [m('p', 'Pavle', ME.uid), m('mk', 'Marko'), m('an', 'Ana'), m('jv', 'Jovana'), m('st', 'Stefan')],
    createdBy: ME.uid, createdAt: tick(), updatedAt: tick(),
  };
  const all = ['p', 'mk', 'an', 'jv', 'st'];
  const ex = (o) => ({ id: shortId(), type: 'expense', rate: 117.2, createdBy: ME.uid, createdAt: tick(), updatedAt: clock, ...o });
  const kopEx = [
    ex({ title: 'Apartman 4 noći', category: 'lodging', amount: 48000, currency: 'EUR', paidBy: 'p', date: day(3), split: { mode: 'equal', members: all } }),
    ex({ title: 'Skipas 3 dana', category: 'ski', amount: 64800, currency: 'RSD', paidBy: 'mk', date: day(3), split: { mode: 'equal', members: ['p', 'mk', 'an', 'st'] } }),
    ex({ title: 'Gorivo', category: 'fuel', amount: 8400, currency: 'RSD', paidBy: 'an', date: day(3), split: { mode: 'equal', members: ['p', 'an'] } }),
    ex({ title: 'Market', category: 'groceries', amount: 6230, currency: 'RSD', paidBy: 'st', date: day(2), split: { mode: 'equal', members: all } }),
    ex({ title: 'Večera u Vikend naselju', category: 'food', amount: 15650, currency: 'EUR', paidBy: 'jv', date: day(1), split: { mode: 'exact', members: all, values: { p: 3500, mk: 4250, an: 2500, jv: 3000, st: 2400 } } }),
    ex({ title: 'Kuvano vino', category: 'drinks', amount: 2400, currency: 'RSD', paidBy: 'p', date: day(0), split: { mode: 'shares', members: ['p', 'mk', 'jv'], values: { p: 2, mk: 1, jv: 1 } } }),
    { id: shortId(), type: 'payment', category: 'payment', amount: 4000, currency: 'EUR', rate: 117.2, paidBy: 'an', to: 'p', date: day(0), createdBy: ME.uid, createdAt: tick(), updatedAt: clock },
  ];
  const bud = {
    id: 'budimpesta', name: 'Budimpešta', icon: 'city', base: 'EUR', rate: 117.2, smart: true,
    members: [m('p', 'Pavle', ME.uid), m('ni', 'Nikola'), m('mi', 'Milica')],
    createdBy: ME.uid, createdAt: tick(), updatedAt: tick(),
  };
  const budEx = [
    ex({ title: 'Hostel', category: 'lodging', amount: 21000, currency: 'EUR', paidBy: 'ni', date: day(40), split: { mode: 'equal', members: ['p', 'ni', 'mi'] } }),
    ex({ title: 'Termalno kupatilo', category: 'tickets', amount: 9600, currency: 'EUR', paidBy: 'p', date: day(39), split: { mode: 'equal', members: ['p', 'ni', 'mi'] } }),
  ];
  const rod = {
    id: 'rodjendan', name: 'Rođendan Ane', icon: 'cake', base: 'RSD', rate: 117.2, smart: true,
    members: [m('p', 'Pavle', ME.uid), m('an', 'Ana'), m('mk', 'Marko')],
    createdBy: 'other', createdAt: tick(), updatedAt: tick(),
  };
  const rodEx = [
    ex({ title: 'Torta', category: 'dessert', amount: 4500, currency: 'RSD', paidBy: 'mk', date: day(12), split: { mode: 'equal', members: ['p', 'mk'] } }),
    ex({ title: 'Poklon', category: 'gift', amount: 9000, currency: 'RSD', paidBy: 'p', date: day(12), split: { mode: 'equal', members: ['p', 'mk'] } }),
  ];
  for (const [g, list] of [[kop, kopEx], [bud, budEx], [rod, rodEx]]) {
    g.memberUids = g.members.filter(x => x.uid).map(x => x.uid);
    groups.set(g.id, g);
    expenses.set(g.id, new Map(list.map(e => [e.id, e])));
  }
  // grupa u koju demo korisnik nije član (za test pozivnice: #/join/pozivnica)
  groups.set('pozivnica', {
    id: 'pozivnica', name: 'Zlatibor vikend', icon: 'mountain', base: 'EUR', rate: 117.2, smart: true,
    members: [m('x1', 'Luka', 'other'), m('x2', 'Pavle'), m('x3', 'Teodora')],
    memberUids: ['other'], createdBy: 'other', createdAt: tick(), updatedAt: tick(),
  });
  expenses.set('pozivnica', new Map());
}
seed();

export function onUser(cb) { userCb = cb; setTimeout(() => cb(signedIn ? ME : null), 150); return () => {}; }
export async function login() { signedIn = true; userCb(ME); }
export async function logout() { signedIn = false; userCb(null); }

export const newId = () => shortId(20);
export function watchGroups(uid, cb) {
  const l = () => cb([...groups.values()].filter(g => g.memberUids.includes(uid)).map(clone));
  listeners.add(l); l();
  return () => listeners.delete(l);
}
export function watchExpenses(gid, cb) {
  const l = () => cb([...(expenses.get(gid)?.values() || [])].map(clone));
  listeners.add(l); l();
  return () => listeners.delete(l);
}
export async function fetchGroup(gid) { const g = groups.get(gid); return g ? clone(g) : null; }

const PROFILES = { 'marko@primer.rs': { uid: 'demo-marko', name: 'Marko Marković', photo: null } };
export async function findProfile(email) { await new Promise(r => setTimeout(r, 300)); return PROFILES[email] || null; }
export function watchInvites() { return () => {}; }
export async function claimInvite() { return null; }

export function createGroup(data) {
  const id = newId();
  groups.set(id, { ...clone(data), id, memberUids: [...new Set([ME.uid, ...(data.memberUids || [])])], createdBy: ME.uid, createdAt: tick(), updatedAt: clock });
  expenses.set(id, new Map());
  notify();
  return id;
}
export function updateGroup(gid, patch) {
  const g = groups.get(gid);
  if (g) Object.assign(g, clone(patch), { updatedAt: tick() });
  notify();
  return Promise.resolve();
}
export async function deleteGroup(gid) { groups.delete(gid); expenses.delete(gid); notify(); }
export async function joinGroup(gid, memberId, user, name) {
  const g = groups.get(gid);
  if (!g) throw Object.assign(new Error('Grupa ne postoji.'), { code: 'not-found' });
  if (g.memberUids.includes(user.uid)) return;
  const target = memberId && g.members.find(m => m.id === memberId && !m.uid);
  if (target) target.uid = user.uid;
  else g.members.push({ id: shortId(), name, uid: user.uid });
  g.memberUids.push(user.uid);
  notify();
}
export async function leaveGroup(gid, uid) {
  const g = groups.get(gid);
  g.members.forEach(m => { if (m.uid === uid) m.uid = null; });
  g.memberUids = g.memberUids.filter(u => u !== uid);
  notify();
}
export function saveExpense(gid, e) {
  const map = expenses.get(gid);
  const id = e.id || shortId();
  const prev = map.get(id);
  map.set(id, { ...clone(e), id, createdAt: prev?.createdAt || tick(), updatedAt: tick() });
  notify();
  return id;
}
export function deleteExpense(gid, id) { expenses.get(gid)?.delete(id); notify(); return Promise.resolve(); }
void onError;

export const pushSupported = () => false;
export const pushEnabled = () => false;
export async function enablePush() { return false; }
export async function disablePush() {}
export function refreshPush() {}
export async function pushStatus(uids) { return Object.fromEntries(uids.map((u, i) => [u, i % 2 === 0])); }
