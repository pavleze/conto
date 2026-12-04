// Globalno stanje: korisnik, grupe i troškovi (žive Firestore pretplate).
export const state = {
  be: null,
  user: null,
  groups: new Map(),
  groupsLoaded: false,
  expenses: new Map(),   // groupId -> [trošak]
  installPrompt: null,   // Android/Chrome "Instaliraj"
};

const subs = new Set();
let queued = false;
export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
export function emit() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => { queued = false; subs.forEach(fn => fn()); });
}

let unGroups = null;
let unInvites = null;
const unExp = new Map();
const claiming = new Set();
let onJoined = () => {};
export function setJoinedHandler(fn) { onJoined = fn; }

export function stopWatching() {
  unGroups?.();
  unGroups = null;
  unInvites?.();
  unInvites = null;
  unExp.forEach(un => un());
  unExp.clear();
  state.groups = new Map();
  state.expenses = new Map();
  state.groupsLoaded = false;
}

export function startWatching() {
  stopWatching();
  if (!state.user) return;
  unGroups = state.be.watchGroups(state.user.uid, list => {
    state.groups = new Map(list.map(g => [g.id, g]));
    state.groupsLoaded = true;
    for (const id of state.groups.keys()) {
      if (!unExp.has(id)) {
        unExp.set(id, state.be.watchExpenses(id, items => { state.expenses.set(id, items); emit(); }));
      }
    }
    for (const [id, un] of unExp) {
      if (!state.groups.has(id)) { un(); unExp.delete(id); state.expenses.delete(id); }
    }
    emit();
  });
  // Pozivi preko email-a: čim se pojavi grupa koja me čeka, uključujem se automatski.
  const email = state.user.email;
  if (email && state.be.watchInvites) {
    unInvites = state.be.watchInvites(email, groups => {
      for (const g of groups) {
        if (g.memberUids?.includes(state.user.uid) || claiming.has(g.id)) continue;
        claiming.add(g.id);
        state.be.claimInvite(g.id, state.user)
          .then(name => { if (name) onJoined(name); })
          .catch(() => {})
          .finally(() => claiming.delete(g.id));
      }
    });
  }
}
