// Šalje push notifikaciju kad neko doda trošak koji se deli i na tebe (ili ti vrati novac).
// Deploy: firebase deploy --only functions,firestore:rules   (vidi README)
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');
const { recipients } = require('./shares');

initializeApp();
const db = getFirestore();

// Mora da odgovara lokaciji Firestore baze (Firebase konzola → Firestore → lokacija).
const REGION = 'europe-west1';

const DEAD = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument']);

exports.notifyExpense = onDocumentCreated({ document: 'groups/{gid}/expenses/{eid}', region: REGION }, async event => {
  const e = event.data?.data();
  if (!e) return;
  const { gid, eid } = event.params;
  const g = (await db.doc(`groups/${gid}`).get()).data();
  if (!g) return;

  const list = recipients(g, e);
  if (!list.length) return;

  // tokeni svih primalaca ('in' prima najviše 30 vrednosti)
  const uids = list.map(r => r.uid);
  const tokens = new Map(); // uid -> [token]
  for (let i = 0; i < uids.length; i += 30) {
    const snap = await db.collection('pushTokens').where('uid', 'in', uids.slice(i, i + 30)).get();
    snap.forEach(d => tokens.set(d.data().uid, [...(tokens.get(d.data().uid) || []), d.id]));
  }

  const dead = [];
  await Promise.all(list.map(async r => {
    const t = tokens.get(r.uid);
    if (!t?.length) return;
    const res = await getMessaging().sendEachForMulticast({
      tokens: t,
      // samo data: notifikaciju prikazuje naš service worker (sw.js)
      data: { title: r.title, body: r.body, hash: `/g/${gid}`, tag: eid },
      webpush: { headers: { Urgency: 'high', TTL: String(24 * 3600) } },
    });
    res.responses.forEach((x, i) => { if (!x.success && DEAD.has(x.error?.code)) dead.push(t[i]); });
  }));
  // uređaji koji više ne postoje
  await Promise.all(dead.map(t => db.doc(`pushTokens/${t}`).delete().catch(() => {})));
});
