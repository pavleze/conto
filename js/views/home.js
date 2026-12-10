import { html, setHTML, delegate, navbar, trackNavbar, icons } from '../ui.js';
import { format, convert } from '../money.js';
import { groupTile } from '../icons.js';
import { state, subscribe } from '../state.js';
import { summarize, TOL } from '../model.js';
import { go } from '../nav.js';
import { openGroupSheet } from '../sheets/group.js';
import { isStandalone, isIOS } from '../platform.js';

const HIDE_INSTALL = 'conto.hideInstall';

export function homeView() {
  let root, chrome, unsub, nav, off, offChrome;

  function groupRow(g, s) {
    const names = [...g.members].sort((a, b) => (b.id === s.me?.id) - (a.id === s.me?.id)).map(m => (m.id === s.me?.id ? 'Ti' : m.name));
    let status;
    if (s.myNet > TOL) status = html`<span class="st-label pos">dobijaš</span><span class="st-amt amount-pos">${format(s.myNet, s.base)}</span>`;
    else if (s.myNet < -TOL) status = html`<span class="st-label neg">duguješ</span><span class="st-amt amount-neg">${format(-s.myNet, s.base)}</span>`;
    else status = html`<span class="st-label">izmireno</span>`;
    return html`<button type="button" class="row tappable group-row" data-act="open" data-id="${g.id}">
      ${groupTile(g, 44)}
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
      ${state.installPrompt
        ? html`<button type="button" class="pill-btn" data-act="install">Instaliraj</button>`
        : html`<button type="button" class="close-btn" data-act="hide-install" aria-label="Sakrij">${icons.xmark}</button>`}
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
        <div class="summary-icon ${neg ? 'neg' : ''}">${pos ? icons.arrowDown : neg ? icons.arrowUp : icons.check}</div>
        <div><div class="summary-label">${pos ? 'Ukupno tebi duguju' : neg ? 'Ukupno ti duguješ' : 'Sa svima si izmiren/a'}</div>
        <div class="summary-amount ${pos ? 'amount-pos' : neg ? 'amount-neg' : ''}">${format(Math.abs(total), 'EUR')}</div></div>
      </div>`;
    }

    setHTML(root, html`
      ${navbar({
        title: 'Conto',
        right: html`<button type="button" class="icon-btn" data-act="new" aria-label="Nova grupa">${icons.plus}</button>`,
      })}
      <main class="page">
        <div class="brand" data-large><img src="icons/icon-192.png" alt="" width="44" height="44"><h1 class="large-title">Conto</h1></div>
        ${installCard()}
        ${!state.groupsLoaded ? html`<div class="spinner"></div>` : groups.length ? html`
          ${summary}
          <h2 class="section-header">Grupe</h2>
          <div class="list">${groups.map(({ g, s }) => groupRow(g, s))}</div>` : html`
          <div class="empty">
            <div class="empty-icon">${icons.suitcase}</div>
            <h2>Još nema grupa</h2>
            <p>Napravi grupu za putovanje, stan ili izlazak, dodaj ekipu i počni da beležiš troškove.</p>
            <button type="button" class="btn btn-primary" data-act="new">${icons.plus}Nova grupa</button>
          </div>`}
      </main>`);
    // Okruglo „+” dole desno (kad ima grupa; prazan ekran ima svoje veliko dugme)
    setHTML(chrome, groups.length ? html`<button type="button" class="fab-round" data-act="new" aria-label="Nova grupa">${icons.plus}</button>` : '');
    nav?.update();
  }

  return {
    mount(el, chromeEl) {
      root = el;
      chrome = chromeEl;
      nav = trackNavbar(root);
      render();
      unsub = subscribe(render);
      offChrome = delegate(chrome, { new: () => openGroupSheet() });
      off = delegate(root, {
        open: t => go(`/g/${t.dataset.id}`),
        new: () => openGroupSheet(),
        install: async () => { const p = state.installPrompt; state.installPrompt = null; await p?.prompt(); render(); },
        'hide-install': () => { localStorage.setItem(HIDE_INSTALL, '1'); render(); },
      });
    },
    unmount() { unsub?.(); nav?.destroy(); off?.(); offChrome?.(); },
  };
}
