import { html, setHTML, delegate, navbar, trackNavbar, avatar, icons, confirmAction } from '../ui.js';
import { state, subscribe } from '../state.js';
import { isStandalone, isIOS } from '../platform.js';
import { plural } from '../text.js';

export function accountView() {
  let root, unsub, nav, off;

  function render() {
    const u = state.user;
    const groups = state.groups.size;
    setHTML(root, html`
      ${navbar({ title: 'Nalog' })}
      <main class="page">
        <h1 class="large-title" data-large>Nalog</h1>
        <div class="list">
          <div class="row profile-row">
            ${avatar({ id: u.uid, name: u.name }, 60, u.photo)}
            <div class="row-main"><div class="row-title strong" style="font-size:20px">${u.name}</div><div class="row-sub">${u.email}</div></div>
          </div>
        </div>
        <p class="section-footer">Prijatelji te mogu dodati u grupu preko ovog mejla. ${groups ? `Član si u ${groups} ${plural(groups, 'grupi', 'grupe', 'grupa')}.` : ''}</p>

        ${!isStandalone() ? html`
          <h3 class="section-header">Aplikacija</h3>
          <div class="list">
            ${state.installPrompt
              ? html`<button type="button" class="row tappable action" data-act="install"><span class="row-icon">${icons.plusCircle}</span><div class="row-main">Instaliraj Conto</div></button>`
              : html`<div class="row"><div class="row-main" style="white-space:normal;font-size:15px;line-height:20px">${isIOS()
                ? html`U Safariju tapni <span class="share-glyph">${icons.share}</span> pa <b>Dodaj na početni ekran</b>.`
                : html`U meniju browsera izaberi <b>Instaliraj aplikaciju</b> ili <b>Dodaj na početni ekran</b>.`}</div></div>`}
          </div>` : ''}

        <h3 class="section-header">O aplikaciji</h3>
        <div class="list">
          <div class="row"><div class="row-main">Smart Conto</div><span class="row-value">najmanje uplata</span></div>
          <div class="row"><div class="row-main">Valute</div><span class="row-value">EUR, RSD</span></div>
        </div>

        <div class="list" style="margin-top:32px">
          <button type="button" class="row tappable destructive" data-act="logout">Odjavi se</button>
        </div>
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
        install: async () => { const p = state.installPrompt; state.installPrompt = null; await p?.prompt(); render(); },
        logout: async () => {
          if (!(await confirmAction({ title: 'Odjaviti se?', label: 'Odjavi se' }))) return;
          state.be.logout();
        },
      });
    },
    unmount() { unsub?.(); nav?.destroy(); off?.(); },
  };
}
