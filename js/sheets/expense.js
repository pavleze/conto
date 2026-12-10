import { openSheet, html, setHTML, segmented, bindSegments, delegate, avatar, icons, haptic, toast, confirmAction } from '../ui.js';
import { parseAmount, toInput, format, convert, allocate, fillRest, DEFAULT_RATE } from '../money.js';
import { todayStr, guessCategory, nPeople } from '../text.js';
import { categoryOf, categoryTile } from '../icons.js';
import { meIn, nameOf } from '../model.js';
import { state } from '../state.js';
import { pickCategory } from './icon-picker.js';

/** Novi trošak ili izmena postojećeg. */
export function openExpenseSheet({ group, expense = null }) {
  const uid = state.user.uid;
  const editing = !!expense;
  const members = group.members;
  const me = meIn(group, uid);
  const values = expense?.split?.values || {};
  const initialMode = expense?.split?.mode || 'equal';
  const inSplit = new Set(expense?.split?.members || members.map(m => m.id));

  const st = {
    amountStr: expense ? toInput(expense.amount, expense.currency) : '',
    currency: expense?.currency || group.base || 'EUR',
    title: expense?.title || '',
    category: expense ? categoryOf(expense) : 'other',
    categoryManual: editing,
    date: expense?.date || todayStr(),
    paidBy: expense?.paidBy || me?.id || members[0].id,
    mode: initialMode,
    selected: new Set(initialMode === 'equal' ? inSplit : members.map(m => m.id)),
    exact: Object.fromEntries(members.map(m => [m.id, initialMode === 'exact' && values[m.id] ? toInput(values[m.id], expense.currency) : ''])),
    shares: Object.fromEntries(members.map(m => [m.id, initialMode === 'shares' ? Number(values[m.id]) || 0 : (inSplit.has(m.id) ? 1 : 0)])),
  };
  // „Iznosi”: ko ima ručno upisan iznos; ostali izabrani dele ostatak jednako
  const manual = new Set(initialMode === 'exact' ? members.filter(m => values[m.id]).map(m => m.id) : []);
  const snapshot = () => JSON.stringify({ ...st, selected: [...st.selected].sort() });
  const initial = snapshot();
  const label = id => nameOf(group, id, uid);

  const sheet = openSheet({
    title: editing ? 'Izmeni trošak' : 'Novi trošak',
    done: 'Sačuvaj',
    doneDisabled: true,
    onDone: save,
    beforeClose: async () => snapshot() === initial || confirmAction({ title: 'Odbaciti izmene?', label: 'Odbaci izmene' }),
  });

  setHTML(sheet.body, html`
    <div class="card amount-hero">
      <button type="button" class="tile-btn" data-act="category" aria-label="Izaberi kategoriju">${categoryTile(st.category, 60)}</button>
      <div class="amount-input-wrap">
        <input class="amount-input" data-f="amount" inputmode="decimal" placeholder="0" value="${st.amountStr}" autocomplete="off" aria-label="Iznos">
        <div class="amount-sub num" data-out="conv"></div>
      </div>
      ${segmented('cur', [['EUR', '€ EUR'], ['RSD', 'RSD']], st.currency, 'seg-sm')}
    </div>
    <div class="list" style="margin-top:12px">
      <div class="field"><input class="left" data-f="title" placeholder="Opis, npr. Večera" value="${st.title}" maxlength="80" autocomplete="off" enterkeyhint="done" aria-label="Opis"></div>
      <div class="field"><label>Datum</label><input type="date" data-f="date" value="${st.date}" aria-label="Datum"></div>
    </div>
    <h3 class="section-header">Ko je platio</h3>
    <div class="chips" data-out="payers"></div>
    <h3 class="section-header"><span>Podela</span><button type="button" class="text-btn" data-act="all" data-out="all"></button></h3>
    ${segmented('mode', [['equal', 'Jednako'], ['exact', 'Iznosi'], ['shares', 'Udeli']], st.mode)}
    <div class="list" style="margin-top:10px" data-out="split"></div>
    <div class="split-status num" data-out="status"></div>
    ${editing ? html`<div class="list" style="margin-top:32px"><button type="button" class="row tappable destructive" data-act="delete">Obriši trošak</button></div>` : ''}
  `);

  const $ = sel => sheet.body.querySelector(sel);
  const amount = () => parseAmount(st.amountStr, st.currency);

  function renderPayers() {
    setHTML($('[data-out="payers"]'), members.map(m => html`
      <button type="button" class="chip" data-act="payer" data-id="${m.id}" aria-pressed="${String(m.id === st.paidBy)}">
        ${avatar(m, 40)}<span>${label(m.id)}</span>
      </button>`));
  }

  function weights() {
    if (st.mode === 'equal') return members.map(m => (st.selected.has(m.id) ? 1 : 0));
    if (st.mode === 'shares') return members.map(m => st.shares[m.id] || 0);
    return members.map(m => Math.max(0, parseAmount(st.exact[m.id], st.currency) || 0));
  }

  function renderSplit() {
    const total = amount() || 0;
    const parts = st.mode === 'exact' ? null : allocate(total, weights());
    const rows = members.map((m, i) => {
      if (st.mode === 'equal') {
        const on = st.selected.has(m.id);
        return html`<button type="button" class="row tappable split-row ${on ? 'on' : ''}" data-act="toggle" data-id="${m.id}" aria-pressed="${String(on)}">
          ${avatar(m, 32)}<div class="row-main"><div class="row-title">${label(m.id)}</div></div>
          ${on && total ? html`<span class="split-amt">${format(parts[i], st.currency)}</span>` : ''}
          <span class="check">${icons.check}</span></button>`;
      }
      if (st.mode === 'exact') {
        return html`<div class="row split-row on">${avatar(m, 32)}<div class="row-main"><div class="row-title">${label(m.id)}</div></div>
          <input class="mini-input ${manual.has(m.id) ? '' : 'auto'}" data-exact="${m.id}" inputmode="decimal" placeholder="0" value="${st.exact[m.id]}" aria-label="Iznos za ${m.name}"></div>`;
      }
      const n = st.shares[m.id] || 0;
      return html`<div class="row split-row ${n ? 'on' : ''}">${avatar(m, 32)}
        <div class="row-main"><div class="row-title">${label(m.id)}</div>${n && total ? html`<div class="row-sub num">${format(parts[i], st.currency)}</div>` : ''}</div>
        <div class="stepper"><button type="button" data-act="dec" data-id="${m.id}" aria-label="Manje">−</button><b>${n}</b><button type="button" data-act="inc" data-id="${m.id}" aria-label="Više">+</button></div></div>`;
    });
    setHTML($('[data-out="split"]'), rows);
    const allOn = members.every(m => st.selected.has(m.id));
    const allBtn = $('[data-out="all"]');
    allBtn.textContent = allOn ? 'Niko' : 'Svi';
    allBtn.hidden = st.mode !== 'equal';
    renderStatus();
  }

  function splitInfo() {
    const total = amount();
    const w = weights();
    const count = w.filter(x => x > 0).length;
    if (st.mode === 'equal') {
      if (!count) return { ok: false, text: 'Izaberi bar jednu osobu' };
      return { ok: true, text: total > 0 ? `${nPeople(count)} · po ${format(Math.round(total / count), st.currency)}` : nPeople(count) };
    }
    if (st.mode === 'shares') {
      const sum = w.reduce((a, b) => a + b, 0);
      if (!sum) return { ok: false, text: 'Dodaj bar jedan udeo' };
      return { ok: true, text: `Ukupno udela: ${sum}` };
    }
    const sum = w.reduce((a, b) => a + b, 0);
    if (!(total > 0)) return { ok: false, text: 'Prvo unesi iznos' };
    const diff = total - sum;
    if (diff === 0 && count) return { ok: true, text: 'Sve je podeljeno', good: true };
    if (diff > 0) return { ok: false, text: `Preostalo: ${format(diff, st.currency)}` };
    return { ok: false, text: `Previše za ${format(-diff, st.currency)}` };
  }

  function renderStatus() {
    const info = splitInfo();
    const el = $('[data-out="status"]');
    el.textContent = info.text;
    el.className = `split-status num ${info.good ? 'ok' : info.ok ? '' : 'bad'}`;
    const a = amount();
    const conv = $('[data-out="conv"]');
    const base = group.base || 'EUR';
    const rate = rateFor(st.currency);
    conv.textContent = a > 0 && st.currency !== base
      ? `≈ ${format(convert(a, st.currency, base, rate), base)}`
      : '';
    sheet.setDoneEnabled(a > 0 && !!st.paidBy && info.ok);
  }

  const rateFor = cur => (editing && expense.currency === cur && expense.rate) || group.rate || DEFAULT_RATE;

  /** Preračunava automatske iznose i osvežava samo ta polja (da kucanje ne izgubi fokus). */
  function recalcExact() {
    if (st.mode !== 'exact') return;
    const total = amount() || 0;
    const autos = members.filter(m => !manual.has(m.id) && st.selected.has(m.id));
    const fixed = members.filter(m => manual.has(m.id)).map(m => Math.max(0, parseAmount(st.exact[m.id], st.currency) || 0));
    const parts = fillRest(total, fixed, autos.length);
    members.forEach(m => { if (!manual.has(m.id)) st.exact[m.id] = ''; });
    autos.forEach((m, i) => { st.exact[m.id] = parts[i] ? toInput(parts[i], st.currency) : ''; });
    sheet.body.querySelectorAll('[data-exact]').forEach(el => {
      const id = el.dataset.exact;
      el.classList.toggle('auto', !manual.has(id));
      if (!manual.has(id)) el.value = st.exact[id];
    });
  }

  function setCategory(k) {
    if (k === st.category) return;
    st.category = k;
    setHTML($('[data-act="category"]'), categoryTile(k, 60));
  }

  renderPayers();
  renderSplit();

  // ——— Događaji ———
  sheet.body.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.f === 'amount') {
      st.amountStr = t.value;
      if (st.mode === 'exact') { recalcExact(); renderStatus(); } else renderSplit();
    } else if (t.dataset.f === 'title') {
      st.title = t.value;
      if (!st.categoryManual) setCategory(guessCategory(st.title));
    } else if (t.dataset.f === 'date') {
      st.date = t.value;
    } else if (t.dataset.exact) {
      const id = t.dataset.exact;
      st.exact[id] = t.value;
      // upisan iznos je ručni; obrisano polje se vraća u automatsku podelu
      if (t.value.trim()) manual.add(id); else manual.delete(id);
      recalcExact();
      renderStatus();
    }
  });
  sheet.body.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('input')) e.target.blur();
  });

  bindSegments(sheet.body, {
    cur: v => { st.currency = v; renderSplit(); recalcExact(); renderStatus(); },
    mode: v => { st.mode = v; renderSplit(); recalcExact(); renderStatus(); },
  });

  delegate(sheet.body, {
    payer: t => { st.paidBy = t.dataset.id; haptic(); renderPayers(); renderStatus(); },
    toggle: t => {
      const id = t.dataset.id;
      st.selected.has(id) ? st.selected.delete(id) : st.selected.add(id);
      haptic();
      renderSplit();
    },
    all: () => {
      const allOn = members.every(m => st.selected.has(m.id));
      st.selected = new Set(allOn ? [] : members.map(m => m.id));
      renderSplit();
    },
    inc: t => { st.shares[t.dataset.id] = Math.min(99, (st.shares[t.dataset.id] || 0) + 1); haptic(); renderSplit(); },
    dec: t => { st.shares[t.dataset.id] = Math.max(0, (st.shares[t.dataset.id] || 0) - 1); haptic(); renderSplit(); },
    category: async () => {
      const k = await pickCategory(st.category);
      if (k) { st.categoryManual = true; setCategory(k); }
    },
    delete: async () => {
      if (!(await confirmAction({ title: 'Obrisati trošak?', message: 'Stanja svih članova će se preračunati.', label: 'Obriši trošak' }))) return;
      state.be.deleteExpense(group.id, expense.id);
      sheet.close(true);
      toast('Trošak obrisan');
    },
  });

  if (!editing) setTimeout(() => $('[data-f="amount"]')?.focus({ preventScroll: true }), 420);

  function save() {
    const total = amount();
    if (!(total > 0) || !splitInfo().ok) return;
    let split;
    if (st.mode === 'equal') {
      split = { mode: 'equal', members: members.filter(m => st.selected.has(m.id)).map(m => m.id) };
    } else {
      const vals = {};
      const w = weights();
      members.forEach((m, i) => { if (w[i] > 0) vals[m.id] = w[i]; });
      split = { mode: st.mode, members: Object.keys(vals), values: vals };
    }
    const data = {
      type: 'expense',
      title: st.title.trim() || 'Trošak',
      category: st.category,
      amount: total,
      currency: st.currency,
      rate: rateFor(st.currency),
      paidBy: st.paidBy,
      split,
      date: st.date || todayStr(),
      createdBy: expense?.createdBy || uid,
    };
    if (editing) data.id = expense.id;
    state.be.saveExpense(group.id, data);
    haptic();
    sheet.close(true);
    toast(editing ? 'Izmene sačuvane' : 'Trošak dodat');
  }
}
