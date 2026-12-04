import { state, emit, startWatching, stopWatching } from './state.js';
import { loadBackend } from './backend.js';
import { closeAllSheets, toast, errorText } from './ui.js';
import { loginView } from './views/login.js';
import { homeView } from './views/home.js';
import { groupView } from './views/group.js';
import { joinView } from './views/join.js';

const app = document.getElementById('app');
const chrome = document.getElementById('chrome');
const VIEWS = { login: loginView, home: homeView, group: groupView, join: joinView };

let current = null;
let lastDepth = 0;
const scrollMemo = new Map();

function parseRoute() {
  if (!state.user) return { key: 'login', name: 'login', depth: 0 };
  const h = location.hash.replace(/^#/, '') || '/';
  let m;
  if ((m = h.match(/^\/g\/([\w-]+)$/))) return { key: h, name: 'group', id: m[1], depth: 1 };
  if ((m = h.match(/^\/join\/([\w-]+)$/))) return { key: h, name: 'join', id: m[1], depth: 1 };
  return { key: '/', name: 'home', depth: 0 };
}

function render(force = false) {
  const r = parseRoute();
  if (!force && current?.key === r.key) return;
  if (current) {
    scrollMemo.set(current.key, scrollY);
    current.view.unmount?.();
  }
  closeAllSheets();
  const anim = !current ? 'view-fade' : r.depth > lastDepth ? 'view-push' : r.depth < lastDepth ? 'view-pop' : 'view-fade';
  app.innerHTML = '';
  chrome.innerHTML = '';
  const el = document.createElement('div');
  el.className = `view ${anim}`;
  app.append(el);
  const view = VIEWS[r.name](r);
  view.mount(el, chrome);
  window.scrollTo(0, r.depth < lastDepth ? scrollMemo.get(r.key) || 0 : 0);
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
  state.be.onUser(user => {
    const changed = state.user?.uid !== user?.uid;
    state.user = user;
    if (changed) {
      stopWatching();
      if (user) startWatching();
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
}

boot();
