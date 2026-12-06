// UI kit: bezbedni HTML šabloni, ikone, avatar, navbar, segmented, sheet, action sheet, toast.
import { avatarColor, initials } from './text.js';

// ——— HTML šabloni: sve vrednosti se escape-uju osim ako su raw() ———
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(String(s));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function val(v) {
  if (v == null || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(val).join('');
  return esc(v);
}
export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += val(vals[i]) + strings[i + 1];
  return new Raw(out);
}
export function setHTML(el, content) { el.innerHTML = val(content); }

// ——— Ikone (u stilu SF Symbols) ———
const svg = (d, cls = '') => raw(`<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`);
export const icons = {
  back: svg('<path d="M15 4.5 7.5 12l7.5 7.5"/>'),
  chevron: svg('<path d="m9 5 7 7-7 7"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  plusCircle: svg('<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 5.2a.9.9 0 0 1 .9.9v3h3a.9.9 0 1 1 0 1.8h-3v3a.9.9 0 1 1-1.8 0v-3h-3a.9.9 0 1 1 0-1.8h3v-3a.9.9 0 0 1 .9-.9Z"/>', 'fill'),
  share: svg('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M7.5 10H6.2C5.5 10 5 10.5 5 11.2v8.6c0 .7.5 1.2 1.2 1.2h11.6c.7 0 1.2-.5 1.2-1.2v-8.6c0-.7-.5-1.2-1.2-1.2h-1.3"/>'),
  more: svg('<circle cx="12" cy="12" r="9.5"/><circle cx="7.8" cy="12" r=".9" fill="currentColor"/><circle cx="12" cy="12" r=".9" fill="currentColor"/><circle cx="16.2" cy="12" r=".9" fill="currentColor"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  arrow: svg('<path d="M4 12h16M14 6l6 6-6 6"/>'),
  sparkles: svg('<path d="M10 3.5 11.6 8 16 9.6l-4.4 1.6L10 15.7 8.4 11.2 4 9.6 8.4 8z" fill="currentColor" stroke="none"/><path d="M17.5 13.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="currentColor" stroke="none"/>'),
  minusCircle: svg('<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-4 9.1h8a.9.9 0 1 1 0 1.8H8a.9.9 0 1 1 0-1.8Z"/>', 'fill'),
  person: svg('<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-3.5 4.4-5 8-5s6.5 1.5 8 5"/>'),
  swap: svg('<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>'),
  xmark: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  arrowDown: svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  arrowUp: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  checkBold: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 'bold'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'),
  link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  euro: svg('<path d="M17.5 6.6A7 7 0 1 0 17.5 17.4"/><path d="M4 10h9"/><path d="M4 14h9"/>'),
  people: svg('<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.8-3.4 3.3-5 6.5-5s5.7 1.6 6.5 5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6"/><path d="M18 15.3c1.9.6 3.1 2.2 3.5 4.7"/>'),
  bell: svg('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
  bellOff: svg('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/><path d="M4 4l16 16"/>'),
  mail: svg('<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7.5 8 5.5 8-5.5"/>'),
  receipt: svg('<path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M9 16h3"/>'),
  suitcase: svg('<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.2A1.7 1.7 0 0 1 10.7 3.5h2.6A1.7 1.7 0 0 1 15 5.2V7"/><path d="M3 12.5h18"/>'),
  tabTrips: svg('<rect class="fillable" x="3" y="7" width="18" height="13" rx="2.6"/><path d="M9 7V5.2A1.7 1.7 0 0 1 10.7 3.5h2.6A1.7 1.7 0 0 1 15 5.2V7"/><path d="M8 7.5v12"/><path d="M16 7.5v12"/>'),
  tabActivity: svg('<circle class="fillable" cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>'),
  tabAccount: svg('<circle class="fillable" cx="12" cy="12" r="9.2"/><circle cx="12" cy="10" r="3.2"/><path d="M6.4 18.4c1.3-2.2 3.3-3.4 5.6-3.4s4.3 1.2 5.6 3.4"/>'),
};

export const GOOGLE_G = raw(`<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`);

// ——— Avatar ———
export function avatar(member, size = 32, photo = null) {
  const m = member || { id: '?', name: '?' };
  photo = photo || m.photo || null;
  return html`<span class="av" style="--s:${size}px;--c:${avatarColor(m.id)}" aria-hidden="true">${photo ? html`<img src="${photo}" alt="" referrerpolicy="no-referrer">` : initials(m.name)}</span>`;
}

// ——— Navigation bar sa velikim naslovom ———
export function navbar({ left = '', title = '', right = '', always = false }) {
  return html`<header class="navbar${always ? ' always' : ''}" data-navbar><div class="navbar-inner"><div class="nav-left">${left}</div><div class="nav-title">${title}</div><div class="nav-right">${right}</div></div></header>`;
}
/** Prati skrol i skuplja veliki naslov. Vraća { update, destroy }. */
export function trackNavbar(root) {
  const update = () => {
    const bar = root.querySelector('[data-navbar]');
    if (!bar) return;
    const large = root.querySelector('[data-large]');
    const th = large ? large.getBoundingClientRect().bottom + scrollY - bar.offsetHeight : 2;
    bar.classList.toggle('scrolled', scrollY > th);
  };
  addEventListener('scroll', update, { passive: true });
  return { update, destroy: () => removeEventListener('scroll', update) };
}

/** Delegirani klikovi: elementi sa data-act="ime" pozivaju actions[ime](el, event). */
export function delegate(root, actions, type = 'click') {
  const fn = e => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const a = actions[t.dataset.act];
    if (a) { a(t, e); }
  };
  root.addEventListener(type, fn);
  return () => root.removeEventListener(type, fn);
}

// ——— Segmented control ———
export function segmented(name, options, value, cls = '') {
  const i = Math.max(0, options.findIndex(([v]) => v === value));
  return html`<div class="seg ${cls}" role="tablist" data-seg="${name}" style="--n:${options.length};--i:${i}"><span class="seg-thumb"></span>${options.map(([v, label]) =>
    html`<button type="button" role="tab" data-value="${v}" aria-selected="${String(v === value)}">${label}</button>`)}</div>`;
}
/** Klik na segment: animira i javlja promenu. */
export function bindSegments(root, handlers) {
  const fn = e => {
    const b = e.target.closest('.seg button');
    if (!b || !root.contains(b)) return;
    const seg = b.closest('.seg');
    const name = seg.dataset.seg;
    if (!handlers[name]) return;
    const btns = [...seg.querySelectorAll('button')];
    const idx = btns.indexOf(b);
    if (b.getAttribute('aria-selected') === 'true') return;
    seg.style.setProperty('--i', idx);
    btns.forEach(x => x.setAttribute('aria-selected', String(x === b)));
    haptic();
    handlers[name](b.dataset.value);
  };
  root.addEventListener('click', fn);
  return () => root.removeEventListener('click', fn);
}

export function haptic() { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(8); } catch { /* nije podržano */ } }

// ——— Sheet (modal odozdo, kao iOS) ———
const stack = [];

export function openSheet({ title = '', cancel = 'Otkaži', done = null, doneDisabled = false, half = false, onDone, beforeClose, onClose } = {}) {
  const layer = document.createElement('div');
  layer.className = 'sheet-layer';
  setHTML(layer, html`
    <div class="sheet-backdrop"></div>
    <section class="sheet${half ? ' half' : ''}" role="dialog" aria-modal="true" aria-label="${title}">
      <div class="sheet-grabber"></div>
      <header class="sheet-header">
        <div class="left">${cancel ? html`<button type="button" class="text-btn" data-sheet="cancel">${cancel}</button>` : ''}</div>
        <h2>${title}</h2>
        <div class="right">${done ? html`<button type="button" class="text-btn bold" data-sheet="done"${doneDisabled ? raw(' disabled') : ''}>${done}</button>` : ''}</div>
      </header>
      <div class="sheet-body"></div>
    </section>`);
  const sheetEl = layer.querySelector('.sheet');
  const body = layer.querySelector('.sheet-body');
  const doneBtn = layer.querySelector('[data-sheet="done"]');
  let closed = false;

  const api = {
    el: sheetEl, body, layer,
    setDoneEnabled(on) { if (doneBtn) doneBtn.disabled = !on; },
    async close(force = false) {
      if (closed) return;
      if (!force && beforeClose && !(await beforeClose())) { snapBack(); return; }
      closed = true;
      layer.classList.remove('open');
      const idx = stack.indexOf(api);
      if (idx >= 0) stack.splice(idx, 1);
      const prev = stack[stack.length - 1];
      if (prev) prev.el.classList.remove('behind');
      else document.documentElement.classList.remove('sheet-open');
      setTimeout(() => { layer.remove(); onClose?.(); }, 450);
    },
  };

  layer.querySelector('.sheet-backdrop').addEventListener('click', () => api.close());
  layer.querySelector('[data-sheet="cancel"]')?.addEventListener('click', () => api.close());
  doneBtn?.addEventListener('click', () => onDone?.(api));

  // Povlačenje nadole zatvara sheet
  const header = layer.querySelector('.sheet-header');
  let startY = 0, dy = 0, t0 = 0, dragging = false;
  function snapBack() { sheetEl.style.transform = ''; }
  header.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    dragging = true; startY = e.clientY; dy = 0; t0 = performance.now();
    layer.classList.add('dragging');
    header.setPointerCapture(e.pointerId);
  });
  header.addEventListener('pointermove', e => {
    if (!dragging) return;
    dy = Math.max(0, e.clientY - startY);
    sheetEl.style.transform = `translateY(${dy}px)`;
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    layer.classList.remove('dragging');
    const v = dy / Math.max(1, performance.now() - t0);
    if (dy > 140 || (v > 0.6 && dy > 30)) { sheetEl.style.transform = ''; api.close(); }
    else snapBack();
  };
  header.addEventListener('pointerup', end);
  header.addEventListener('pointercancel', end);

  layer.addEventListener('keydown', e => { if (e.key === 'Escape') api.close(); });

  const prev = stack[stack.length - 1];
  if (prev) prev.el.classList.add('behind');
  else {
    document.getElementById('app').style.setProperty('--oy', `${scrollY + 40}px`);
    document.documentElement.classList.add('sheet-open');
  }
  stack.push(api);
  document.body.append(layer);
  requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add('open')));
  return api;
}

export function closeAllSheets() {
  while (stack.length) stack[stack.length - 1].close(true);
  document.querySelectorAll('.as-layer').forEach(l => l.remove());
}

// ——— Action sheet: vraća indeks izabrane akcije ili null ———
export function actionSheet({ title = '', message = '', actions = [], cancel = 'Otkaži' }) {
  return new Promise(resolve => {
    const layer = document.createElement('div');
    layer.className = 'as-layer';
    setHTML(layer, html`
      <div class="as-backdrop"></div>
      <div class="as" role="dialog" aria-modal="true">
        <div class="as-group">
          ${title || message ? html`<div class="as-head">${title ? html`<strong>${title}</strong>` : ''}${message}</div>` : ''}
          ${actions.map((a, i) => html`<button type="button" class="as-btn ${a.destructive ? 'destructive' : ''}" data-i="${i}">${a.label}</button>`)}
        </div>
        <div class="as-group"><button type="button" class="as-btn cancel" data-i="-1">${cancel}</button></div>
      </div>`);
    const done = i => {
      layer.classList.remove('open');
      setTimeout(() => layer.remove(), 400);
      resolve(i < 0 ? null : i);
    };
    layer.querySelector('.as-backdrop').addEventListener('click', () => done(-1));
    layer.querySelectorAll('.as-btn').forEach(b => b.addEventListener('click', () => done(Number(b.dataset.i))));
    document.body.append(layer);
    requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add('open')));
  });
}
export async function confirmAction({ title, message, label, destructive = true }) {
  return (await actionSheet({ title, message, actions: [{ label, destructive }] })) === 0;
}

// ——— Toast ———
let toastTimer;
export function toast(text, kind = 'ok') {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.setAttribute('role', 'status');
  setHTML(el, html`<span class="ti">${kind === 'error' ? raw('<b style="font-size:13px">!</b>') : icons.check}</span><span>${text}</span>`);
  document.body.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('show')));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 500); }, kind === 'error' ? 4000 : 2200);
}

export function errorText(err) {
  const code = err?.code || '';
  if (code.includes('permission-denied')) return 'Nemaš pristup. Proveri da li si član grupe.';
  if (code.includes('unavailable') || code.includes('network')) return 'Nema veze sa serverom. Pokušaj ponovo.';
  if (code.includes('not-found')) return 'Grupa ne postoji ili je obrisana.';
  if (code.includes('popup-blocked')) return 'Browser je blokirao prozor za prijavu.';
  if (code.includes('unauthorized-domain')) return 'Ovaj domen nije dozvoljen u Firebase podešavanjima.';
  return err?.message || 'Nešto nije u redu.';
}
