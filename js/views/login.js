import { html, setHTML, delegate, GOOGLE_G, toast, errorText, icons } from '../ui.js';
import { state } from '../state.js';

export function loginView() {
  let off;
  return {
    mount(root) {
      setHTML(root, html`
        <div class="login">
          <div class="login-hero">
            <img src="icons/icon-512.png" alt="Conto logo" width="108" height="108">
            <h1>Conto</h1>
            <p>Delite troškove na putovanjima.<br>Bez računanja.</p>
          </div>
          <div class="features">
            <div class="feature"><div class="feature-icon" style="--c:#007AFF">${icons.euro}</div><div><strong>Evri i dinari</strong><span>Svaki trošak u svojoj valuti, sve se preračuna samo.</span></div></div>
            <div class="feature"><div class="feature-icon" style="--c:#FF9500">${icons.people}</div><div><strong>Sa svima ili samo sa nekim</strong><span>Jednako, po iznosima ili po udelima.</span></div></div>
            <div class="feature"><div class="feature-icon" style="--c:#248A3D">${icons.sparkles}</div><div><strong>Smart Conto</strong><span>Na kraju puta, najmanji broj uplata da se svi izmire.</span></div></div>
          </div>
          <button type="button" class="btn btn-google" data-act="login">${GOOGLE_G}Nastavi sa Google nalogom</button>
          <p class="legal">Podaci se čuvaju samo za tvoje grupe.</p>
        </div>`);
      off = delegate(root, {
        login: async t => {
          t.disabled = true;
          try { await state.be.login(); } catch (err) { toast(errorText(err), 'error'); }
          t.disabled = false;
        },
      });
    },
    unmount() { off?.(); },
  };
}
