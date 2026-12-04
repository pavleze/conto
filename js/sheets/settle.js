import { openSheet, html, setHTML, segmented, bindSegments, delegate, avatar, icons, haptic, toast, actionSheet } from '../ui.js';
import { parseAmount, toInput, format, convert, DEFAULT_RATE } from '../money.js';
import { todayStr } from '../text.js';
import { memberById, nameOf, meIn } from '../model.js';
import { state } from '../state.js';

/**
 * Beleži uplatu (izmirenje). Popunjeno iz Smart Conta: from, to, amount (u osnovnoj valuti).
 * Ili izmena postojeće uplate: payment.
 */
export function openSettle({ group, from, to, amount = 0, payment = null }) {
  const uid = state.user.uid;
  const base = group.base || 'EUR';
  const rate = group.rate || DEFAULT_RATE;
  const me = meIn(group, uid);
  const others = group.members.filter(m => m.id !== me?.id);

  const st = {
    from: payment?.paidBy || from || me?.id || group.members[0].id,
    to: payment?.to || to || others[0]?.id || group.members[0].id,
    currency: payment?.currency || base,
    amountStr: payment ? toInput(payment.amount, payment.currency) : toInput(amount, base),
    // Kad se samo promeni valuta predloženog iznosa, čuvamo tačan kurs da dug padne na tačno 0.
    prefill: payment ? null : amount || null,
    rate: payment?.rate || rate,
  };
  const label = id => nameOf(group, id, uid);

  const sheet = openSheet({ title: payment ? 'Izmeni izmirenje' : 'Izmirenje', done: 'Sačuvaj', onDone: save });

  function render() {
    setHTML(sheet.body, html`
      <div class="settle-pair">
        <button type="button" class="settle-person" data-act="pick" data-role="from">${avatar(memberById(group, st.from), 64)}<span>${label(st.from)}</span><small>daje</small></button>
        <span class="settle-arrow">${icons.arrow}</span>
        <button type="button" class="settle-person" data-act="pick" data-role="to">${avatar(memberById(group, st.to), 64)}<span>${label(st.to)}</span><small>prima</small></button>
      </div>
      <div class="card settle-amount" style="margin-top:12px">
        <input class="amount-input" data-f="amount" inputmode="decimal" placeholder="0" value="${st.amountStr}" aria-label="Iznos" autocomplete="off">
        <div class="amount-sub num" data-out="conv"></div>
        ${segmented('cur', [['EUR', '€ EUR'], ['RSD', 'RSD']], st.currency, 'seg-sm')}
      </div>
      <p class="section-footer">Conto samo beleži uplatu. Novac pošaljite kako vam odgovara: keš, račun ili IPS.</p>
    `);
    update();
  }

  function update() {
    const a = parseAmount(st.amountStr, st.currency);
    const conv = sheet.body.querySelector('[data-out="conv"]');
    conv.textContent = a > 0 && st.currency !== base ? `≈ ${format(convert(a, st.currency, base, st.rate), base)}` : '';
    sheet.setDoneEnabled(a > 0 && st.from !== st.to);
  }

  sheet.body.addEventListener('input', e => {
    if (e.target.dataset.f === 'amount') {
      st.amountStr = e.target.value;
      st.prefill = null;
      st.rate = rate;
      update();
    }
  });
  bindSegments(sheet.body, {
    cur: v => {
      const prev = st.currency;
      st.currency = v;
      if (st.prefill) {
        // tačan kurs tako da convert(novi iznos -> osnovna) === predloženi iznos
        const converted = convert(st.prefill, base, v, rate);
        st.amountStr = toInput(converted, v);
        if (v !== base) st.rate = v === 'RSD' ? converted / (st.prefill / 100) : st.prefill / (converted / 100);
        else st.rate = rate;
      } else {
        const a = parseAmount(st.amountStr, prev);
        if (a > 0) st.amountStr = toInput(convert(a, prev, v, rate), v);
      }
      sheet.body.querySelector('[data-f="amount"]').value = st.amountStr;
      update();
    },
  });
  delegate(sheet.body, {
    pick: async t => {
      const role = t.dataset.role;
      const i = await actionSheet({
        title: role === 'from' ? 'Ko daje novac?' : 'Ko prima novac?',
        actions: group.members.map(m => ({ label: label(m.id) })),
      });
      if (i == null) return;
      st[role] = group.members[i].id;
      st.prefill = null;
      haptic();
      render();
    },
  });

  function save() {
    const amountMinor = parseAmount(st.amountStr, st.currency);
    if (!(amountMinor > 0) || st.from === st.to) return;
    const data = {
      type: 'payment',
      title: 'Izmirenje',
      category: 'payment',
      amount: amountMinor,
      currency: st.currency,
      rate: st.currency === base ? rate : st.rate,
      paidBy: st.from,
      to: st.to,
      date: payment?.date || todayStr(),
      createdBy: payment?.createdBy || uid,
    };
    if (payment) data.id = payment.id;
    state.be.saveExpense(group.id, data);
    haptic();
    sheet.close(true);
    toast(payment ? 'Izmene sačuvane' : 'Uplata zabeležena');
  }

  render();
}
