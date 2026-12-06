import { state, emit, startWatching, stopWatching, setJoinedHandler } from './state.js';
import { loadBackend } from './backend.js';
import { closeAllSheets, toast, errorText, html, setHTML, icons } from './ui.js';
import { back } from './nav.js';
import { loginView } from './views/login.js';
import { homeView } from './views/home.js';
import { activityView } from './views/activity.js';
import { accountView } from './views/account.js';
import { groupView } from './views/group.js';
import { joinView } from './views/join.js';

const app = document.getElementById('app');
const chrome = document.getElementById('chrome');
const tabbar = document.getElementById('tabbar');
const VIEWS = { login: loginView, home: homeView, activity: activityView, account: accountView, group: groupView, join: joinView };
const TABS = [
  { id: 'home', path: '/', label: 'Putovanja', icon: icons.tabTrips },
  { id: 'activity', path: '/activity', label: 'Aktivnost', icon: icons.tabActivity },
  { id: 'account', path: '/account', label: 'Nalog', icon: icons.tabAccount },
];

let current = null;
let lastDepth = 0;
const scrollMemo = new Map();

function parseRoute() {
  if (!state.user) return { key: 'login', name: 'login', depth: 0 };
  const h = location.hash.replace(/^#/, '') || '/';
  let m;
  if ((m = h.match(/^\/g\/([\w-]+)$/))) return { key: h, name: 'group', id: m[1], depth: 1, tab: 'home' };
  if ((m = h.match(/^\/join\/([\w-]+)$/))) return { key: h, name: 'join', id: m[1], depth: 1, tab: null };
  if (h === '/activity') return { key: h, name: 'activity', depth: 0, tab: 'activity' };
  if (h === '/account') return { key: h, name: 'account', depth: 0, tab: 'account' };
  return { key: '/', name: 'home', depth: 0, tab: 'home' };
}

function renderTabbar(r) {
  const show = !!r.tab;
  document.documentElement.classList.toggle('has-tabbar', show);
  tabbar.hidden = !show;
  if (!show) return;
  setHTML(tabbar, html`<div class="tabbar-inner" role="tablist">${TABS.map(t => html`
    <button type="button" class="tab" role="tab" data-tab="${t.id}" aria-selected="${String(t.id === r.tab)}">${t.icon}<span>${t.label}</span></button>`)}</div>`);
}

tabbar.addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  const tab = TABS.find(t => t.id === b.dataset.tab);
  const r = parseRoute();
  if (r.tab === tab.id) {
    // ponovni tap: sa podekrana nazad na listu, sa liste na vrh
    if (r.depth > 0) back(tab.path);
    else window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  location.replace(`${location.pathname}${location.search}#${tab.path}`);
});

function render(force = false) {
  const r = parseRoute();
  renderTabbar(r);
  if (!force && current?.key === r.key) return;
  if (current) {
    scrollMemo.set(current.key, scrollY);
    current.view.unmount?.();
  }
  closeAllSheets();
  const tabSwitch = current && r.depth === 0 && lastDepth === 0;
  const anim = !current ? 'view-fade' : tabSwitch ? 'view-tab' : r.depth > lastDepth ? 'view-push' : r.depth < lastDepth ? 'view-pop' : 'view-fade';
  app.innerHTML = '';
  chrome.innerHTML = '';
  const el = document.createElement('div');
  el.className = `view ${anim}`;
  app.append(el);
  const view = VIEWS[r.name](r);
  view.mount(el, chrome);
  window.scrollTo(0, r.depth < lastDepth || tabSwitch ? scrollMemo.get(r.key) || 0 : 0);
  lastDepth = r.depth;
  current = { key: r.key, view };
}

async function boot() {
  try {
    state.be = await loadBackend();
  } catch (err) {
    console.error(err);
    app.innerHTML = '<div class="fatal">Ne mogu da učitam Conto. Proveri internet vezu i pokušaj ponovo.</div>';
    return;
  }
  state.be.setErrorHandler(err => { console.error(err); toast(errorText(err), 'error'); });
  setJoinedHandler(name => toast(`Dodat/a si u grupu „${name}”`));
  state.be.onUser(user => {
    const changed = state.user?.uid !== user?.uid;
    state.user = user;
    if (changed) {
      stopWatching();
      if (user) { startWatching(); state.be.refreshPush(user.uid); }
    }
    render(changed);
  });
  addEventListener('hashchange', () => render());
}

addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  state.installPrompt = e;
  emit();
});

if ('serviceWorker' in navigator && !location.search.includes('demo')) {
  navigator.serviceWorker.register('sw.js');
  // Tap na notifikaciju dok je aplikacija već otvorena: service worker javlja koju grupu da otvori.
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type === 'open' && e.data.hash) location.hash = e.data.hash;
  });
}

boot();
