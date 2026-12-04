import { openSheet, html, setHTML, delegate, avatar, icons, confirmAction } from '../ui.js';
import { state } from '../state.js';
import { isStandalone, isIOS } from '../platform.js';

export function openAccount() {
  const u = state.user;
  const sheet = openSheet({ title: 'Nalog', cancel: null, done: 'Gotovo', onDone: s => s.close() });
  setHTML(sheet.body, html`
    <div class="detail-hero">
      <div style="display:flex;justify-content:center;margin-bottom:12px">${avatar({ id: u.uid, name: u.name }, 84, u.photo)}</div>
      <h3>${u.name}</h3>
      <div class="meta">${u.email}</div>
    </div>
    ${!isStandalone() ? html`
      <h3 class="section-header">Aplikacija</h3>
      <div class="list">
        ${state.installPrompt
          ? html`<button type="button" class="row tappable action" data-act="install"><div class="row-main">Instaliraj Conto</div></button>`
          : html`<div class="row"><div class="row-main" style="white-space:normal;font-size:15px;line-height:20px">${isIOS()
            ? html`U Safariju tapni <span class="share-glyph">${icons.share}</span> pa <b>Dodaj na početni ekran</b>.`
            : html`U meniju browsera izaberi <b>Instaliraj aplikaciju</b> ili <b>Dodaj na početni ekran</b>.`}</div></div>`}
      </div>` : ''}
    <div class="list" style="margin-top:32px">
      <button type="button" class="row tappable destructive" data-act="logout">Odjavi se</button>
    </div>
    <p class="section-footer" style="text-align:center;margin-top:24px">Conto · deli troškove bez računanja</p>
  `);
  delegate(sheet.body, {
    install: async () => { state.installPrompt?.prompt(); state.installPrompt = null; sheet.close(true); },
    logout: async () => {
      if (!(await confirmAction({ title: 'Odjaviti se?', label: 'Odjavi se' }))) return;
      sheet.close(true);
      state.be.logout();
    },
  });
}
