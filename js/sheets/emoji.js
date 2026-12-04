import { openSheet, html, setHTML, haptic } from '../ui.js';

/** Mreža emodžija; vraća izabrani ili null. */
export function pickEmoji(list, current, title = 'Ikonica') {
  return new Promise(resolve => {
    let picked = null;
    const sheet = openSheet({ title, cancel: 'Otkaži', half: true, onClose: () => resolve(picked) });
    setHTML(sheet.body, html`<div class="emoji-grid">${list.map(e =>
      html`<button type="button" data-e="${e}" aria-pressed="${e === current}">${e}</button>`)}</div>`);
    sheet.body.addEventListener('click', ev => {
      const b = ev.target.closest('[data-e]');
      if (!b) return;
      haptic();
      picked = b.dataset.e;
      sheet.close(true);
    });
  });
}
