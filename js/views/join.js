import { html, setHTML, delegate, navbar, avatar, icons, toast, errorText, haptic } from '../ui.js';
import { firstName } from '../text.js';
import { state } from '../state.js';
import { groupTile } from '../icons.js';
import { go } from '../nav.js';

/** Pridruživanje grupi preko linka: #/join/<groupId> */
export function joinView({ id }) {
  let root, off, group = null, choice = null, busy = false, error = null, alive = true;

  function render() {
    const nav = navbar({ left: html`<button type="button" class="nav-back" data-act="home">${icons.back}<span>Putovanja</span></button>`, title: 'Poziv', always: true });
    if (error) {
      setHTML(root, html`${nav}<main class="page"><div class="empty"><div class="empty-icon">${icons.link}</div><h2>Link ne radi</h2><p>${error}</p></div></main>`);
      return;
    }
    if (!group) { setHTML(root, html`${nav}<main class="page"><div class="spinner"></div></main>`); return; }
    const free = group.members.filter(m => !m.uid);
    const myName = firstName(state.user.name);
    setHTML(root, html`${nav}
      <main class="page join">
        <div class="join-hero">
          <div class="hero-tile">${groupTile(group, 76)}</div>
          <h1 class="large-title" style="margin:8px 0 0">${group.name}</h1>
          <p>Pozvan/a si da deliš troškove u ovoj grupi.</p>
        </div>
        <h3 class="section-header">Ko si ti?</h3>
        <div class="list" style="--inset:60px">
          ${free.map(m => html`<button type="button" class="row tappable split-row ${choice === m.id ? 'on' : ''}" data-act="choose" data-id="${m.id}">
            ${avatar(m, 32)}<div class="row-main"><div class="row-title">${m.name}</div></div><span class="radio"></span></button>`)}
          <button type="button" class="row tappable split-row ${choice === 'new' ? 'on' : ''}" data-act="choose" data-id="new">
            ${avatar({ id: state.user.uid, name: state.user.name }, 32, state.user.photo)}
            <div class="row-main"><div class="row-title">Nisam na listi</div><div class="row-sub">Dodaj me kao „${myName}”</div></div><span class="radio"></span></button>
        </div>
        ${free.length ? html`<p class="section-footer">Izaberi svoje ime da bi troškovi koje su drugi već uneli za tebe bili tvoji.</p>` : ''}
        <button type="button" class="btn btn-primary" data-act="join" ${choice && !busy ? '' : 'disabled'}>${busy ? 'Pridružujem…' : 'Pridruži se'}</button>
      </main>`);
  }

  async function load() {
    try {
      const g = await state.be.fetchGroup(id);
      if (!alive) return;
      if (!g) { error = 'Grupa ne postoji ili je obrisana.'; render(); return; }
      if (g.memberUids?.includes(state.user.uid)) { location.replace(`${location.pathname}${location.search}#/g/${id}`); return; }
      group = g;
      const mine = g.members.find(m => !m.uid && m.name.toLowerCase() === firstName(state.user.name).toLowerCase());
      choice = mine ? mine.id : null;
    } catch (err) {
      error = errorText(err);
    }
    render();
  }

  return {
    mount(el) {
      root = el;
      render();
      load();
      off = delegate(root, {
        home: () => go('/'),
        choose: t => { choice = t.dataset.id; haptic(); render(); },
        join: async () => {
          if (!choice || busy) return;
          busy = true; render();
          try {
            await state.be.joinGroup(id, choice === 'new' ? null : choice, state.user, firstName(state.user.name));
            toast(`Dobrodošao/la u „${group.name}”`);
            location.replace(`${location.pathname}${location.search}#/g/${id}`);
          } catch (err) {
            busy = false;
            toast(errorText(err), 'error');
            render();
          }
        },
      });
    },
    unmount() { alive = false; off?.(); },
  };
}
