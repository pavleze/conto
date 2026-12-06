import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, query, where, onSnapshot, setDoc, updateDoc, deleteDoc, getDoc, getDocs,
  runTransaction, writeBatch, serverTimestamp, deleteField,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { shortId, normEmail } from './text.js';

// Web config nije tajna; podatke štite pravila u firestore.rules.
const app = initializeApp({
  apiKey: 'AIzaSyCi4x2HF3QIG-tn3RfUprfCc77Nm9q6NC0',
  authDomain: 'conto-73d0d.firebaseapp.com',
  projectId: 'conto-73d0d',
  storageBucket: 'conto-73d0d.firebasestorage.app',
  messagingSenderId: '619544302778',
  appId: '1:619544302778:web:e661fc7e02397281241e83',
});
const auth = getAuth(app);
// Offline: upisi rade bez neta i sinhronizuju se kad se veza vrati.
const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

let onError = err => console.error(err);
export function setErrorHandler(fn) { onError = fn; }
// Upise ne čekamo (offline bi visili), ali greške prijavljujemo.
const track = p => { p.catch(err => onError(err)); return p; };

// ——— Auth ———
const toUser = u => u && {
  uid: u.uid,
  name: u.displayName || u.email?.split('@')[0] || 'Ja',
  email: u.email || '',
  photo: u.photoURL || null,
};
export function onUser(cb) {
  return onAuthStateChanged(auth, u => {
    const user = toUser(u);
    if (user?.email) saveProfile(user);
    cb(user);
  });
}

// Javni profil po email-u, da bi drugi mogli da te dodaju u grupu preko mejla.
function saveProfile(user) {
  setDoc(doc(db, 'profiles', user.email), {
    uid: user.uid, name: user.name, photo: user.photo, updatedAt: serverTimestamp(),
  }).catch(() => {});
}
export async function findProfile(email) {
  const s = await getDoc(doc(db, 'profiles', normEmail(email)));
  return s.exists() ? s.data() : null;
}
getRedirectResult(auth).catch(err => onError(err));

export async function login() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    // Popup zna da bude blokiran (npr. iOS aplikacija sa početnog ekrana) -> redirect
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/web-storage-unsupported'].includes(e.code)) {
      await signInWithRedirect(auth, provider);
    } else if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) {
      throw e;
    }
  }
}
export const logout = () => signOut(auth);

// ——— Podaci ———
const withId = (d, opts = { serverTimestamps: 'estimate' }) => ({ id: d.id, ...d.data(opts) });
export const newId = () => doc(collection(db, 'groups')).id;

export function watchGroups(uid, cb) {
  const q = query(collection(db, 'groups'), where('memberUids', 'array-contains', uid));
  return onSnapshot(q, s => cb(s.docs.map(d => withId(d))), onError);
}
export function watchExpenses(gid, cb) {
  return onSnapshot(collection(db, 'groups', gid, 'expenses'), s => cb(s.docs.map(d => withId(d))), err => {
    if (err.code !== 'permission-denied') onError(err); // posle napuštanja grupe
  });
}
export async function fetchGroup(gid) {
  const s = await getDoc(doc(db, 'groups', gid));
  return s.exists() ? withId(s) : null;
}

export function createGroup(data, user) {
  const id = newId();
  track(setDoc(doc(db, 'groups', id), {
    ...data,
    memberUids: [...new Set([user.uid, ...(data.memberUids || [])])],
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
  return id;
}
export function updateGroup(gid, patch) {
  return track(updateDoc(doc(db, 'groups', gid), { ...patch, updatedAt: serverTimestamp() }));
}
export async function deleteGroup(gid) {
  const ex = await getDocs(collection(db, 'groups', gid, 'expenses'));
  const refs = ex.docs.map(d => d.ref);
  for (let i = 0; i < refs.length; i += 400) {
    const b = writeBatch(db);
    refs.slice(i, i + 400).forEach(r => b.delete(r));
    await b.commit();
  }
  await deleteDoc(doc(db, 'groups', gid));
}

export async function joinGroup(gid, memberId, user, name) {
  const ref = doc(db, 'groups', gid);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw Object.assign(new Error('Grupa ne postoji.'), { code: 'not-found' });
    const g = snap.data();
    if (g.memberUids.includes(user.uid)) return;
    const members = g.members.map(m => ({ ...m }));
    const target = memberId && members.find(m => m.id === memberId && !m.uid);
    const email = normEmail(user.email) || null;
    if (target) Object.assign(target, { uid: user.uid, photo: user.photo || target.photo || null, email: target.email || email });
    else members.push({ id: shortId(), name, uid: user.uid, email, photo: user.photo || null });
    tx.update(ref, {
      members,
      memberUids: [...g.memberUids, user.uid],
      invitedEmails: (g.invitedEmails || []).filter(e => e !== email),
    });
  });
}
// Grupe u koje je neko pozvao moj email (pre nego što sam imao nalog)
export function watchInvites(email, cb) {
  const q = query(collection(db, 'groups'), where('invitedEmails', 'array-contains', email));
  return onSnapshot(q, s => cb(s.docs.map(d => withId(d))), () => {});
}
export async function claimInvite(gid, user) {
  const ref = doc(db, 'groups', gid);
  const email = normEmail(user.email);
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return null;
    const g = snap.data();
    if (g.memberUids.includes(user.uid)) return null;
    const members = g.members.map(m => ({ ...m }));
    const target = members.find(m => m.email === email && !m.uid);
    if (target) Object.assign(target, { uid: user.uid, photo: user.photo || target.photo || null });
    else members.push({ id: shortId(), name: user.name.split(' ')[0], uid: user.uid, email, photo: user.photo || null });
    tx.update(ref, {
      members,
      memberUids: [...g.memberUids, user.uid],
      invitedEmails: (g.invitedEmails || []).filter(e => e !== email),
    });
    return g.name;
  });
}

export async function leaveGroup(gid, uid) {
  const ref = doc(db, 'groups', gid);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const g = snap.data();
    tx.update(ref, {
      members: g.members.map(m => (m.uid === uid ? { ...m, uid: null } : m)),
      memberUids: g.memberUids.filter(u => u !== uid),
      updatedAt: serverTimestamp(),
    });
  });
}

export function saveExpense(gid, expense) {
  const { id, createdAt, updatedAt, ...data } = expense;
  if (id) {
    // update zamenjuje ceo split objekat (setDoc merge bi zadržao stare ključeve)
    track(updateDoc(doc(db, 'groups', gid, 'expenses', id), { ...data, to: data.to ?? null, updatedAt: serverTimestamp() }));
    return id;
  }
  const newRef = doc(collection(db, 'groups', gid, 'expenses'));
  // kad upis stigne do servera (i posle rada bez interneta), javi ostalima
  track(setDoc(newRef, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }))
    .then(() => notifyNew(gid, newRef.id), () => {});
  return newRef.id;
}
export function deleteExpense(gid, id) {
  return track(deleteDoc(doc(db, 'groups', gid, 'expenses', id)));
}

// ——— Push notifikacije ———
// Javni VAPID ključ (nije tajna): Firebase konzola → Project settings → Cloud Messaging →
// Web Push certificates → Generate key pair. Dok je prazan, opcija se ne prikazuje.
const VAPID_KEY = 'BJUWPWGqb0MJ5A937zz7s1jYb3oHb84SIYYyDULMv5lytK_hlbwroPbRXDRmC-zB84PkmB8Z6oJtSD-vvLyohik';
const TOKEN_KEY = 'conto-push-token';

export const pushSupported = () =>
  !!VAPID_KEY && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const pushEnabled = () =>
  pushSupported() && Notification.permission === 'granted' && !!localStorage.getItem(TOKEN_KEY);

async function messaging() {
  const m = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging.js');
  return { m, msg: m.getMessaging(app) };
}
// pushUsers/{uid}.devices: { [deviceId]: true } — po tome članovi grupe vide ko ima uključene notifikacije
// (sami tokeni ostaju skriveni u pushTokens). deviceId = prvih 16 hex znakova SHA-256 tokena, isto kao api/notify.js.
async function deviceId(token) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}
const pushUser = uid => doc(db, 'pushUsers', uid);
async function forgetDevice(uid, token) {
  await deleteDoc(doc(db, 'pushTokens', token)).catch(() => {});
  await updateDoc(pushUser(uid), { [`devices.${await deviceId(token)}`]: deleteField() }).catch(() => {});
}

async function saveToken(uid) {
  const { m, msg } = await messaging();
  const reg = await navigator.serviceWorker.ready;
  const token = await m.getToken(msg, { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
  const old = localStorage.getItem(TOKEN_KEY);
  if (old && old !== token) await forgetDevice(uid, old);
  await setDoc(doc(db, 'pushTokens', token), { uid, ua: navigator.userAgent.slice(0, 200), updatedAt: serverTimestamp() });
  await setDoc(pushUser(uid), { devices: { [await deviceId(token)]: true }, updatedAt: serverTimestamp() }, { merge: true });
  localStorage.setItem(TOKEN_KEY, token);
}
/** Traži dozvolu (mora iz tapa) i registruje uređaj. Vraća false ako korisnik odbije. */
export async function enablePush(uid) {
  if ((await Notification.requestPermission()) !== 'granted') return false;
  await saveToken(uid);
  return true;
}
export async function disablePush() {
  const token = localStorage.getItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  const uid = auth.currentUser?.uid;
  if (!token || !uid) return;
  await forgetDevice(uid, token);
  const { m, msg } = await messaging();
  await m.deleteToken(msg).catch(() => {});
}
/** Ko od ovih ljudi ima notifikacije uključene na bar jednom uređaju: { uid: true/false } */
export async function pushStatus(uids) {
  const out = {};
  await Promise.all(uids.map(async uid => {
    const s = await getDoc(pushUser(uid)).catch(() => null);
    out[uid] = !!s?.exists() && Object.keys(s.data().devices || {}).length > 0;
  }));
  return out;
}
/** Pri pokretanju: token zna da se promeni, pa ga osvežavamo. */
export function refreshPush(uid) {
  if (pushEnabled()) saveToken(uid).catch(err => console.warn('push', err));
}

// Push ostalim članovima: Vercel funkcija api/notify.js (odlučuje ko dobija i šalje samo jednom)
async function notifyNew(gid, eid) {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return;
    await fetch('/api/notify', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ gid, eid }),
      keepalive: true,
    });
  } catch (err) {
    console.warn('notify', err);
  }
}
