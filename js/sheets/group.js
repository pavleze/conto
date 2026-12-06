import { openSheet, html, setHTML, segmented, bindSegments, delegate, avatar, icons, toast, confirmAction, errorText } from '../ui.js';
import { DEFAULT_RATE } from '../money.js';
import { shortId, firstName, isEmail, normEmail, cap } from '../text.js';
import { inviteUrl, mergeMembers } from '../model.js';
import { groupIconOf, groupTile } from '../icons.js';
import { state } from '../state.js';
import { go } from '../nav.js';
import { pickGroupIcon } from './icon-picker.js';

export async function shareInvite(group) {
  const url = inviteUrl(group.id);
  const text = `Pridruži se grupi „${group.name}” u Contu da zajedno vodimo troškove.`;
  try {
    if (navigator.share) { await navigator.share({ title: 'Conto', text, url }); return; }
  } catch (e) {
    if (e.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link za poziv je kopiran');
  } catch {
    prompt('Kopiraj link za poziv:', url);
  }
}

const rateStr = r => String(Math.round(r * 100) / 100).replace('.', ',');
const parseRate = s => Number(String(s).replace(/\s/g, '').replace(',', '.'));
const fold = s => s.trim().toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const sameName = (a, b) => !!a.trim() && fold(a) === fold(b);
const nameFromEmail = e => cap(e.split('@')[0].split(/[._-]/)[0]);

/** Novo putovanje (bez group) ili podešavanja postojećeg. */
export function openGroupSheet({ group = null } = {}) {
  const user = state.user;
  const creating = !group;
  const used = new Set();
  for (const e of state.expenses.get(group?.id) || []) {
    used.add(e.paidBy);
    if (e.to) used.add(e.to);
    (e.split?.members || []).forEach(id => used.add(id));
  }
  const st = {
    name: group?.name || '',
    icon: groupIconOf(group),
    base: group?.base || 'EUR',
    rateStr: rateStr(group?.rate || DEFAULT_RATE),
    smart: group ? group.smart !== false : true,
    members: group
      ? group.members.map(m => ({ ...m }))
      : [{ id: shortId(), name: firstName(user.name), uid: user.uid, email: normEmail(user.email) || null, photo: user.photo || null }],
    newName: '',
    adding: false,
  };
  const snapshot = () => JSON.stringify({ ...st, newName: '', adding: false });
  const initial = snapshot();
  const isCreator = group?.createdBy === user.uid;

  const sheet = openSheet({
    title: creating ? 'Novo putovanje' : 'Podešavanja',
    done: creating ? 'Napravi' : 'Sačuvaj',
    doneDisabled: creating,
    onDone: save,
    beforeClose: async () => snapshot() === initial || confirmAction({ title: 'Odbaciti izmene?', label: 'Odbaci izmene' }),
  });

  setHTML(sheet.body, html`
    <div class="card amount-hero">
      <button type="button" class="tile-btn" data-act="icon" aria-label="Izaberi ikonicu">${groupTile(st.icon, 60)}</button>
      <div class="amount-input-wrap"><input class="amount-input" style="font-size:26px;line-height:34px" data-f="name" placeholder="Npr. Kopaonik" value="${st.name}" maxlength="60" autocomplete="off" enterkeyhint="done" aria-label="Naziv"></div>
    </div>

    <h3 class="section-header">Ljudi</h3>
    <div class="list" data-out="members"></div>
    <p class="section-footer">Upiši ime ili email. Ko ima Conto nalog odmah vidi grupu, a ko nema videće je čim se prijavi tim mejlom. Ili im pošalji link za poziv.</p>

    <h3 class="section-header">Valuta</h3>
    <div class="list">
      <div class="field"><label>Glavna valuta</label><div style="margin-left:auto;width:132px">${segmented('base', [['EUR', '€ EUR'], ['RSD', 'RSD']], st.base, 'seg-sm')}</div></div>
      <div class="field rate-row"><label>Kurs</label><span class="muted" style="margin-left:auto">1 € =</span><input data-f="rate" inputmode="decimal" value="${st.rateStr}" aria-label="Kurs evra u dinarima"><span class="muted">RSD</span></div>
      <button type="button" class="row tappable action" data-act="fetch-rate"><div class="row-main">Preuzmi današnji kurs</div></button>
    </div>
    <p class="section-footer">Iznosi se prikazuju u glavnoj valuti. Trošak u drugoj valuti se preračunava po kursu koji važi kad ga uneseš.</p>

    <h3 class="section-header">Izmirenje</h3>
    <div class="list">
      <div class="row"><div class="row-main"><div class="row-title">Smart Conto</div><div class="row-sub" style="white-space:normal">Najmanji broj uplata da se svi izmire</div></div>
        <label class="switch"><input type="checkbox" data-f="smart" ${st.smart ? 'checked' : ''} aria-label="Smart Conto"><span></span></label></div>
    </div>

    ${creating ? '' : html`
      <div class="list" style="margin-top:32px">
        <button type="button" class="row tappable action" data-act="invite"><span class="row-icon">${icons.share}</span><div class="row-main">Pošalji link za poziv</div></button>
      </div>
      <div class="list" style="margin-top:24px">
        ${group.memberUids.length > 1 ? html`<button type="button" class="row tappable destructive" data-act="leave">Napusti grupu</button>` : ''}
        ${isCreator ? html`<button type="button" class="row tappable destructive" data-act="delete">Obriši grupu</button>` : ''}
      </div>`}
  `);

  const $ = sel => sheet.body.querySelector(sel);

  // Ko ima uključene notifikacije (učitava se posle otvaranja; null = još ne znamo)
  let push = null;
  const pushLine = id => {
    if (!push || !(id in push)) return '';
    return push[id]
      ? html`<span class="push-on">${icons.bell}Notifikacije uključene</span>`
      : html`<span class="push-off">${icons.bellOff}Notifikacije isključene</span>`;
  };
  const uidsNow = () => [...new Set(st.members.map(m => m.uid).filter(Boolean))];
  state.be.pushStatus(uidsNow()).then(res => {
    push = res;
    // samo statusi, da ne prekinemo kucanje u poljima
    sheet.body.querySelectorAll('[data-push-uid]').forEach(el => setHTML(el, pushLine(el.dataset.pushUid)));
  }).catch(() => {});

  function memberTag(m) {
    if (m.uid === user.uid) return html`<span class="tag tint">Ti</span>`;
    if (m.uid) return html`<span class="tag">u aplikaciji</span>`;
    if (m.email) return html`<span class="tag warn">čeka prijavu</span>`;
    return '';
  }

  function renderMembers() {
    const val = st.newName.trim();
    setHTML($('[data-out="members"]'), html`
      ${st.members.map((m, i) => html`
        <div class="row member-edit">
          ${avatar(m, 32)}
          <div class="row-main">
            <input data-member="${i}" value="${m.name}" maxlength="30" placeholder="Ime" aria-label="Ime">
            ${m.email ? html`<div class="row-sub member-email">${m.email}</div>` : ''}
            ${m.uid ? html`<div class="row-sub push-st" data-push-uid="${m.uid}">${pushLine(m.uid)}</div>` : ''}
          </div>
          ${memberTag(m)}
          ${m.uid !== user.uid && !used.has(m.id) ? html`<button type="button" class="remove-btn" data-act="remove" data-i="${i}" aria-label="Ukloni">${icons.minusCircle}</button>` : ''}
        </div>`)}
      <div class="row member-edit">
        <span class="av add-av">${isEmail(val) ? icons.mail : icons.plus}</span>
        <div class="row-main"><input data-f="new" value="${st.newName}" placeholder="Ime ili email" maxlength="80" enterkeyhint="done" autocapitalize="words" autocomplete="off" aria-label="Ime ili email nove osobe"></div>
        <button type="button" class="pill-btn" data-act="add" ${val && !st.adding ? '' : 'hidden'}>${st.adding ? 'Tražim…' : 'Dodaj'}</button>
      </div>`);
  }

  function valid() {
    return st.name.trim() && st.members.every(m => m.name.trim()) && parseRate(st.rateStr) > 0 && !st.adding;
  }
  const refresh = () => sheet.setDoneEnabled(!!valid());

  async function addMember() {
    const value = st.newName.trim();
    if (!value || st.adding) return;
    if (!isEmail(value)) {
      st.members.push({ id: shortId(), name: value.slice(0, 30), uid: null, email: null });
      st.newName = '';
      renderMembers();
      $('[data-f="new"]').focus();
      refresh();
      return;
    }
    const email = normEmail(value);
    if (st.members.some(m => m.email === email)) { toast('Ta osoba je već u grupi', 'error'); return; }
    st.adding = true;
    renderMembers();
    refresh();
    let profile = null;
    try { profile = await state.be.findProfile(email); } catch { profile = null; }
    st.adding = false;
    if (profile && st.members.some(m => m.uid === profile.uid)) {
      toast('Ta osoba je već u grupi', 'error');
    } else {
      const name = profile ? firstName(profile.name) : nameFromEmail(email);
      // Ako u grupi već postoji „Marko” bez naloga, poveži mejl s njim da troškovi ostanu njegovi.
      const twins = st.members.filter(m => !m.uid && !m.email && sameName(m.name, name));
      const link = { uid: profile?.uid || null, email, photo: profile?.photo || null };
      if (twins.length === 1) {
        Object.assign(twins[0], link);
        toast(`Povezano sa „${twins[0].name}”${profile ? '' : ' — videće grupu čim se prijavi'}`);
      } else {
        st.members.push({ id: shortId(), name, ...link });
        toast(profile ? `${name} ima Conto i biće dodat/a odmah` : 'Pozvan/a — videće grupu čim se prijavi');
      }
      st.newName = '';
    }
    renderMembers();
    $('[data-f="new"]').focus();
    refresh();
  }

  sheet.body.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.f === 'name') st.name = t.value;
    else if (t.dataset.f === 'rate') st.rateStr = t.value;
    else if (t.dataset.f === 'new') {
      st.newName = t.value;
      const row = t.closest('.member-edit');
      row.querySelector('[data-act="add"]').hidden = !t.value.trim();
      setHTML(row.querySelector('.add-av'), isEmail(t.value) ? icons.mail : icons.plus);
    } else if (t.dataset.member) st.members[Number(t.dataset.member)].name = t.value;
    refresh();
  });
  sheet.body.addEventListener('change', e => {
    if (e.target.dataset.f === 'smart') st.smart = e.target.checked;
  });
  sheet.body.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    if (e.target.dataset.f === 'new') { e.preventDefault(); addMember(); }
    else if (e.target.matches('input')) e.target.blur();
  });
  bindSegments(sheet.body, { base: v => { st.base = v; } });

  delegate(sheet.body, {
    icon: async () => {
      const k = await pickGroupIcon(st.icon);
      if (k) { st.icon = k; setHTML($('[data-act="icon"]'), groupTile(k, 60)); }
    },
    add: addMember,
    remove: t => { st.members.splice(Number(t.dataset.i), 1); renderMembers(); refresh(); },
    'fetch-rate': async t => {
      t.querySelector('.row-main').textContent = 'Preuzimam…';
      try {
        const r = await fetch('https://open.er-api.com/v6/latest/EUR');
        const j = await r.json();
        const rsd = j?.rates?.RSD;
        if (!(rsd > 0)) throw new Error();
        st.rateStr = rateStr(rsd);
        $('[data-f="rate"]').value = st.rateStr;
        toast(`Kurs: 1 € = ${st.rateStr} RSD`);
      } catch {
        toast('Kurs trenutno nije dostupan', 'error');
      }
      t.querySelector('.row-main').textContent = 'Preuzmi današnji kurs';
      refresh();
    },
    invite: () => shareInvite(group),
    leave: async () => {
      if (!(await confirmAction({ title: 'Napustiti grupu?', message: 'Tvoje ime i troškovi ostaju u grupi. Možeš se vratiti preko linka.', label: 'Napusti grupu' }))) return;
      try {
        await state.be.leaveGroup(group.id, user.uid);
        sheet.close(true);
        go('/');
        toast('Napustio/la si grupu');
      } catch (err) { toast(errorText(err), 'error'); }
    },
    delete: async () => {
      if (!(await confirmAction({ title: `Obrisati „${group.name}”?`, message: 'Svi troškovi će biti trajno obrisani za sve članove. Ovo ne može da se poništi.', label: 'Obriši grupu' }))) return;
      try {
        sheet.close(true);
        await state.be.deleteGroup(group.id);
        go('/');
        toast('Grupa obrisana');
      } catch (err) { toast(errorText(err), 'error'); }
    },
  });

  renderMembers();
  refresh();
  if (creating) setTimeout(() => $('[data-f="name"]')?.focus({ preventScroll: true }), 420);

  function save() {
    if (!valid()) return;
    const edited = creating ? st.members : mergeMembers(group.members, (state.groups.get(group.id) || group).members, st.members);
    const members = edited.map(m => ({
      id: m.id, name: m.name.trim(), uid: m.uid || null, email: m.email || null, photo: m.photo || null,
    }));
    const memberUids = [...new Set(members.map(m => m.uid).filter(Boolean))];
    const data = {
      name: st.name.trim(),
      icon: st.icon,
      base: st.base,
      rate: parseRate(st.rateStr),
      smart: st.smart,
      members,
      memberUids,
      invitedEmails: [...new Set(members.filter(m => m.email && !m.uid).map(m => m.email))],
    };
    if (creating) {
      const id = state.be.createGroup(data, user);
      sheet.close(true);
      setTimeout(() => go(`/g/${id}`), 200);
      toast('Putovanje napravljeno');
    } else {
      state.be.updateGroup(group.id, data);
      sheet.close(true);
      toast('Sačuvano');
    }
  }
}
