// Push notifikacija za novi trošak ili izmirenje: obaveštava one na koje se deli (i primaoca uplate).
// Aplikacija zove posle upisa: POST /api/notify { gid, eid }, header Authorization: Bearer <Firebase ID token>.
// Vercel env: FIREBASE_SERVICE_ACCOUNT (JSON ključ service naloga iz Firebase konzole).
const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const crypto = require('crypto');
const { getMessaging } = require('firebase-admin/messaging');
const { recipients } = require('./_shares');

function admin() {
  if (!getApps().length) {
    const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
    if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT nije podešen');
    const sa = JSON.parse(raw);
    sa.private_key = String(sa.private_key).replace(/\\n/g, '\n');
    initializeApp({ credential: cert(sa) });
  }
  return { auth: getAuth(), db: getFirestore(), fcm: getMessaging() };
}

const DEAD = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']);
const ID = /^[\w-]{1,64}$/;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const { auth, db, fcm } = admin();
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const uid = await auth.verifyIdToken(token).then(t => t.uid).catch(() => null);
    if (!uid) return res.status(401).json({ error: 'unauthorized' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const gid = String(body.gid || ''), eid = String(body.eid || '');
    if (!ID.test(gid) || !ID.test(eid)) return res.status(400).json({ error: 'bad request' });

    const g = (await db.doc(`groups/${gid}`).get()).data();
    if (!g || !(g.memberUids || []).includes(uid)) return res.status(404).json({ error: 'not found' });
    let e = null;
    for (let i = 0; i < 4 && !e; i++) { // upis iz aplikacije zna da stigne trenutak kasnije
      e = (await db.doc(`groups/${gid}/expenses/${eid}`).get()).data();
      if (!e) await new Promise(r => setTimeout(r, 700));
    }
    // samo autor, i samo jednom po trošku (pushLog/{gid}_{eid}; create pada ako već postoji)
    if (!e || e.createdBy !== uid) return res.status(404).json({ error: 'not found' });
    const list = recipients(g, e);
    if (!list.length) return res.status(200).json({ sent: 0 });
    try {
      await db.doc(`pushLog/${gid}_${eid}`).create({ at: new Date(), to: list.map(r => r.uid) });
    } catch {
      return res.status(200).json({ sent: 0, duplicate: true });
    }

    // tokeni primalaca ('in' prima najviše 30 vrednosti)
    const uids = list.map(r => r.uid);
    const tokens = new Map();
    for (let i = 0; i < uids.length; i += 30) {
      const snap = await db.collection('pushTokens').where('uid', 'in', uids.slice(i, i + 30)).get();
      snap.forEach(d => tokens.set(d.data().uid, [...(tokens.get(d.data().uid) || []), d.id]));
    }

    let sent = 0;
    const dead = [];
    await Promise.all(list.map(async r => {
      const t = tokens.get(r.uid);
      if (!t?.length) return;
      const out = await fcm.sendEachForMulticast({
        tokens: t,
        // samo data: notifikaciju prikazuje naš service worker (sw.js)
        data: { title: r.title, body: r.body, hash: `/g/${gid}`, tag: eid },
        webpush: { headers: { Urgency: 'high', TTL: String(24 * 3600) } },
      });
      sent += out.successCount;
      out.responses.forEach((x, i) => { if (!x.success && DEAD.has(x.error?.code)) dead.push([r.uid, t[i]]); });
    }));
    // uređaji koji više ne postoje (deviceId kao u js/backend-firebase.js)
    const devId = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 16);
    await Promise.all(dead.map(async ([u, t]) => {
      await db.doc(`pushTokens/${t}`).delete().catch(() => {});
      await db.doc(`pushUsers/${u}`).update({ [`devices.${devId(t)}`]: FieldValue.delete() }).catch(() => {});
    }));
    res.status(200).json({ sent });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err.message || err) });
  }
};
