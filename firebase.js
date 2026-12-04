import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, addDoc, deleteDoc, doc, query, orderBy, onSnapshot, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

// Web config nije tajna; zaštitu daju Firestore security rules (firestore.rules).
const firebaseConfig = {
  apiKey: "AIzaSyCi4x2HF3QIG-tn3RfUprfCc77Nm9q6NC0",
  authDomain: "conto-73d0d.firebaseapp.com",
  projectId: "conto-73d0d",
  storageBucket: "conto-73d0d.firebasestorage.app",
  messagingSenderId: "619544302778",
  appId: "1:619544302778:web:e661fc7e02397281241e83",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
// Offline podrška: upisi rade bez neta i sinhronizuju se kasnije.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

export async function login() {
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    // Popup zna da bude blokiran (npr. iOS standalone PWA) -> redirect
    if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"].includes(e.code)) {
      await signInWithRedirect(auth, provider);
    } else if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") {
      throw e;
    }
  }
}
export const logout = () => signOut(auth);
export { onAuthStateChanged };

const itemsCol = uid => collection(db, "users", uid, "items");
export const addItem = (uid, text) => addDoc(itemsCol(uid), { text, createdAt: serverTimestamp() });
export const removeItem = (uid, id) => deleteDoc(doc(db, "users", uid, "items", id));
export const watchItems = (uid, cb) =>
  onSnapshot(query(itemsCol(uid), orderBy("createdAt", "desc")), s =>
    cb(s.docs.map(d => ({ id: d.id, ...d.data() }))));
