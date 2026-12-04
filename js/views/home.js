import { html, setHTML, delegate, navbar, trackNavbar, avatar, icons } from '../ui.js';
import { format, convert } from '../money.js';
import { tileColor } from '../text.js';
import { state, subscribe } from '../state.js';
import { summarize, TOL } from '../model.js';
import { go } from '../nav.js';
import { openGroupSheet } from '../sheets/group.js';
import { openAccount } from '../sheets/account.js';
import { isStandalone, isIOS } from '../platform.js';

const HIDE_INSTALL = 'conto.hideInstall';

export function homeView() {
  let root, unsub, nav, off;

  function groupRow(g) {
    const s = summarize(g, state.expenses.get(g.id) || [], state.user.uid);
    const names = [...g.members].sort((a, b) => (b.id === s.me?.id) - (a.id === s.me?.id)).map(m => (m.id === s.me?.id ? 'Ti' : m.name));
    let status;
    if (s.myNet > TOL) status = html`<span class="st-label pos">dobijaš</span><span class="st-amt amount-pos">${format(s.myNet, s.base)}</span>`;
    else if (s.myNet < -TOL) status = html`<span class="st-label neg">duguješ</span><span class="st-amt amount-neg">${format(-s.myNet, s.base)}</span>`;
    else status = html`<span class="st-label">izmireno</span>`;
    return html`<button type="button" class="row tappable group-row" data-act="open" data-id="${g.id}">
      <div class="tile" style="--c:${tileColor(g.id)}"><span>${g.emoji || '✈️'}</span></div>
      <div class="row-main"><div class="row-title">${g.name}</div><div class="row-sub">${names.join(', ')}</div></div>
      <div class="row-end">${status}</div>
      <span class="chev">${icons.chevron}</span>
    </button>`;
  }

  function installCard() {
    if (isStandalone() || localStorage.getItem(HIDE_INSTALL)) return '';
    if (!state.installPrompt && !isIOS()) return '';
    return html`<div class="card install-card">
      <img src="icons/icon-192.png" alt="">
      <div class="row-main"><strong>Dodaj Conto na početni ekran</strong>
        <p>${state.installPrompt ? 'Radi kao prava aplikacija, i bez interneta.' : html`Tapni <span class="share-glyph">${icons.share}</span> pa „Dodaj na početni ekran”.`}</p></div>
      ${state.installPrompt ? html`<button type="button" class="pill-btn" data-act="install">Instaliraj</button>` : html`<button type="button" class="text-btn" data-act="hide-install" aria-label="Sakrij">✕</button>`}
    </div>`;
  }

  function render() {
    const u = state.user;
    const groups = [...state.groups.values()]
      .map(g => ({ g, s: summarize(g, state.expenses.get(g.id) || [], u.uid) }))
      .sort((a, b) => b.s.lastActivity - a.s.lastActivity);
    const total = groups.reduce((sum, { g, s }) => sum + convert(s.myNet, s.base, 'EUR', g.rate), 0);

    let summary = '';
    if (groups.length) {
      const pos = total > TOL, neg = total < -TOL;
      summary = html`<div class="card summary">
        <div class="summary-icon ${neg ? 'neg' : ''}">${pos ? '↓' : neg ? '↑' : '✓'}</div>
        <div><div class="summary-label">${pos ? 'Ukupno tebi duguju' : neg ? 'Ukupno ti duguješ' : 'Sa svima si izmiren/a'}</div>
        <div class="summary-amount ${pos ? 'amount-pos' : neg ? 'amount-neg' : ''}">${pos || neg ? format(Math.abs(total), 'EUR') : '0,00 €'}</div></div>
      </div>`;
    }

    setHTML(root, html`
      ${navbar({
        left: html`<button type="button" class="nav-avatar" data-act="account" aria-label="Nalog">${avatar({ id: u.uid, name: u.name }, 32, u.photo)}</button>`,
        title: 'Conto',
        right: html`<button type="button" class="icon-btn" data-act="new" aria-label="Novo putovanje">${icons.plus}</button>`,
      })}
      <main class="page">
        <h1 class="large-title" data-large>Putovanja</h1>
        ${installCard()}
        ${!state.groupsLoaded ? html`<div class="spinner"></div>` : groups.length ? html`
          ${summary}
          <h2 class="section-header">Grupe</h2>
          <div class="list">${groups.map(({ g }) => groupRow(g))}</div>` : html`
          <div class="empty">
            <div class="empty-emoji">🧳</div>
            <h2>Još nema putovanja</h2>
            <p>Napravi grupu za sledeće putovanje, dodaj ekipu i počni da beležiš troškove.</p>
            <button type="button" class="btn btn-primary" data-act="new">${icons.plus}Novo putovanje</button>
          </div>`}
      </main>`);
    nav?.update();
  }

  return {
    mount(el) {
      root = el;
      nav = trackNavbar(root);
      render();
      unsub = subscribe(render);
      off = delegate(root, {
        open: t => go(`/g/${t.dataset.id}`),
        new: () => openGroupSheet(),
        account: () => openAccount(),
        install: async () => { const p = state.installPrompt; state.installPrompt = null; await p?.prompt(); render(); },
        'hide-install': () => { localStorage.setItem(HIDE_INSTALL, '1'); render(); },
      });
    },
    unmount() { unsub?.(); nav?.destroy(); off?.(); },
  };
}
