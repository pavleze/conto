import { openSheet, html, setHTML, segmented, bindSegments, delegate, avatar, icons, toast, confirmAction, errorText } from '../ui.js';
import { DEFAULT_RATE } from '../money.js';
import { shortId, firstName, GROUP_EMOJIS } from '../text.js';
import { inviteUrl } from '../model.js';
import { state } from '../state.js';
import { go } from '../nav.js';
import { pickEmoji } from './emoji.js';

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
    emoji: group?.emoji || '✈️',
    base: group?.base || 'EUR',
    rateStr: rateStr(group?.rate || DEFAULT_RATE),
    smart: group ? group.smart !== false : true,
    members: group ? group.members.map(m => ({ ...m })) : [{ id: shortId(), name: firstName(user.name), uid: user.uid }],
    newName: '',
  };
  const initial = JSON.stringify(st);
  const isCreator = group?.createdBy === user.uid;

  const sheet = openSheet({
    title: creating ? 'Novo putovanje' : 'Podešavanja',
    done: creating ? 'Napravi' : 'Sačuvaj',
    doneDisabled: creating,
    onDone: save,
    beforeClose: async () => JSON.stringify(st) === initial || confirmAction({ title: 'Odbaciti izmene?', label: 'Odbaci izmene' }),
  });

  setHTML(sheet.body, html`
    <div class="card amount-hero">
      <button type="button" class="emoji-btn" data-act="emoji" aria-label="Izaberi ikonicu">${st.emoji}</button>
      <div class="amount-input-wrap"><input class="amount-input" style="font-size:26px;line-height:34px" data-f="name" placeholder="Npr. Kopaonik" value="${st.name}" maxlength="60" autocomplete="off" enterkeyhint="done" aria-label="Naziv"></div>
    </div>

    <h3 class="section-header">Ljudi</h3>
    <div class="list" data-out="members"></div>
    <p class="section-footer">Dodaj sve sa putovanja, i one bez aplikacije. Ostali se pridružuju preko linka i biraju svoje ime.</p>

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
        <button type="button" class="row tappable action" data-act="invite"><span class="row-icon">${icons.share}</span><div class="row-main">Pozovi prijatelje</div></button>
      </div>
      <div class="list" style="margin-top:24px">
        ${group.memberUids.length > 1 ? html`<button type="button" class="row tappable destructive" data-act="leave">Napusti grupu</button>` : ''}
        ${isCreator ? html`<button type="button" class="row tappable destructive" data-act="delete">Obriši grupu</button>` : ''}
      </div>`}
  `);

  const $ = sel => sheet.body.querySelector(sel);

  function renderMembers() {
    setHTML($('[data-out="members"]'), html`
      ${st.members.map((m, i) => html`
        <div class="row member-edit">
          ${avatar(m, 32)}
          <input data-member="${i}" value="${m.name}" maxlength="30" placeholder="Ime" aria-label="Ime">
          ${m.uid === user.uid ? html`<span class="tag tint">Ti</span>` : m.uid ? html`<span class="tag">u aplikaciji</span>` : ''}
          ${m.uid !== user.uid && !used.has(m.id) ? html`<button type="button" class="remove-btn" data-act="remove" data-i="${i}" aria-label="Ukloni">${icons.minusCircle}</button>` : ''}
        </div>`)}
      <div class="row member-edit">
        <span class="av" style="--s:32px;--c:var(--fill);color:var(--tint)">${icons.plus}</span>
        <input data-f="new" value="${st.newName}" placeholder="Dodaj osobu" maxlength="30" enterkeyhint="done" aria-label="Ime nove osobe">
        <button type="button" class="pill-btn" data-act="add" ${st.newName.trim() ? '' : 'hidden'}>Dodaj</button>
      </div>`);
  }

  function valid() {
    return st.name.trim() && st.members.every(m => m.name.trim()) && parseRate(st.rateStr) > 0;
  }
  const refresh = () => sheet.setDoneEnabled(!!valid());

  function addMember() {
    const name = st.newName.trim();
    if (!name) return;
    st.members.push({ id: shortId(), name, uid: null });
    st.newName = '';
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
      t.parentElement.querySelector('[data-act="add"]').hidden = !t.value.trim();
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
    emoji: async () => {
      const e = await pickEmoji(GROUP_EMOJIS, st.emoji);
      if (e) { st.emoji = e; $('[data-act="emoji"]').textContent = e; }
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
    const members = st.members.map(m => ({ id: m.id, name: m.name.trim(), uid: m.uid || null }));
    const data = {
      name: st.name.trim(),
      emoji: st.emoji,
      base: st.base,
      rate: parseRate(st.rateStr),
      smart: st.smart,
      members,
    };
    if (creating) {
      const id = state.be.createGroup(data, user);
      sheet.close(true);
      setTimeout(() => go(`/g/${id}`), 200);
      toast('Putovanje napravljeno');
    } else {
      const keep = new Set(members.map(m => m.uid).filter(Boolean));
      data.memberUids = group.memberUids.filter(u => keep.has(u));
      state.be.updateGroup(group.id, data);
      sheet.close(true);
      toast('Sačuvano');
    }
  }
}
