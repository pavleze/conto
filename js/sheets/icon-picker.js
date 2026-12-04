import { openSheet, html, setHTML, haptic } from '../ui.js';
import { CATEGORIES, GROUP_ICONS, categoryTile, groupTile } from '../icons.js';

function pick({ title, items, current }) {
  return new Promise(resolve => {
    let picked = null;
    const sheet = openSheet({ title, cancel: 'Otkaži', half: true, onClose: () => resolve(picked) });
    setHTML(sheet.body, html`<div class="icon-grid">${items.map(it => html`
      <button type="button" data-k="${it.key}" aria-pressed="${String(it.key === current)}" aria-label="${it.label || it.key}">
        ${it.tile}${it.label ? html`<span>${it.label}</span>` : ''}
      </button>`)}</div>`);
    sheet.body.addEventListener('click', ev => {
      const b = ev.target.closest('[data-k]');
      if (!b) return;
      haptic();
      picked = b.dataset.k;
      sheet.close(true);
    });
  });
}

export const pickCategory = current => pick({
  title: 'Kategorija',
  current,
  items: Object.entries(CATEGORIES).map(([key, c]) => ({ key, label: c.label, tile: categoryTile(key, 52) })),
});

export const pickGroupIcon = current => pick({
  title: 'Ikonica',
  current,
  items: Object.keys(GROUP_ICONS).map(key => ({ key, tile: groupTile(key, 56) })),
});
