import { login, logout, onAuthStateChanged, auth, addItem, removeItem, watchItems } from "./firebase.js";

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

const $ = id => document.getElementById(id);
let unsub = null;

$("login").onclick = () => login().catch(e => alert("Login nije uspeo: " + e.message));
$("logout").onclick = () => logout();
$("form").onsubmit = async e => {
  e.preventDefault();
  const text = $("text").value.trim();
  if (!text) return;
  $("text").value = "";
  addItem(auth.currentUser.uid, text); // radi i offline, ne čekamo server
};

onAuthStateChanged(auth, user => {
  if (unsub) { unsub(); unsub = null; }
  $("signed-out").hidden = !!user;
  $("signed-in").hidden = !user;
  if (!user) return;
  $("who").textContent = user.displayName || user.email;
  unsub = watchItems(user.uid, items => {
    const ul = $("list");
    ul.replaceChildren(...items.map(it => {
      const li = document.createElement("li");
      const span = document.createElement("span");
      span.textContent = it.text;
      const b = document.createElement("button");
      b.textContent = "✕";
      b.setAttribute("aria-label", "Obriši");
      b.onclick = () => removeItem(user.uid, it.id);
      li.append(span, b);
      return li;
    }));
  });
});
