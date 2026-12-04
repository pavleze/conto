import { openSheet, html, setHTML, avatar, delegate, toast, confirmAction } from '../ui.js';
import { format, convert } from '../money.js';
import { shortDate, plural } from '../text.js';
import { expenseShares } from '../balance.js';
import { memberById, nameOf } from '../model.js';
import { state } from '../state.js';
import { openExpenseSheet } from './expense.js';
import { openSettle } from './settle.js';
import { expenseTile, categoryOf, categoryLabel } from '../icons.js';

const MODE_LABEL = { equal: 'jednako', exact: 'po iznosima', shares: 'po udelima' };

export function openExpenseDetail({ group, expense }) {
  const uid = state.user.uid;
  const isPay = expense.type === 'payment';
  const base = group.base || 'EUR';
  const label = id => nameOf(group, id, uid);
  const foreign = expense.currency !== base;

  const sheet = openSheet({
    title: isPay ? 'Izmirenje' : 'Trošak',
    cancel: 'Zatvori',
    done: 'Izmeni',
    onDone: () => {
      sheet.close(true);
      setTimeout(() => (isPay ? openSettle({ group, payment: expense }) : openExpenseSheet({ group, expense })), 180);
    },
  });

  const { shares } = isPay ? { shares: {} } : expenseShares(expense);
  const values = expense.split?.values || {};

  setHTML(sheet.body, html`
    <div class="detail-hero">
      <div class="hero-tile">${expenseTile(expense, 64)}</div>
      <h3>${isPay ? `${label(expense.paidBy)} → ${label(expense.to)}` : expense.title}</h3>
      <div class="big">${format(expense.amount, expense.currency)}</div>
      <div class="meta">${isPay ? '' : `${categoryLabel(categoryOf(expense))} · `}${shortDate(expense.date)}${foreign ? ` · ≈ ${format(convert(expense.amount, expense.currency, base, expense.rate), base)}` : ''}</div>
    </div>
    ${isPay ? html`
      <div class="list">
        <div class="row">${avatar(memberById(group, expense.paidBy), 32)}<div class="row-main"><div class="row-title">${label(expense.paidBy)}</div><div class="row-sub">je dao/la</div></div></div>
        <div class="row">${avatar(memberById(group, expense.to), 32)}<div class="row-main"><div class="row-title">${label(expense.to)}</div><div class="row-sub">je primio/la</div></div></div>
      </div>` : html`
      <div class="list">
        <div class="row">${avatar(memberById(group, expense.paidBy), 32)}<div class="row-main"><div class="row-title">${label(expense.paidBy)}</div><div class="row-sub">platio/la ceo iznos</div></div><span class="num">${format(expense.amount, expense.currency)}</span></div>
      </div>
      <h3 class="section-header">Podela ${MODE_LABEL[expense.split?.mode] || ''}</h3>
      <div class="list" style="--inset:60px">
        ${Object.entries(shares).map(([id, v]) => html`
          <div class="row">${avatar(memberById(group, id), 32)}
            <div class="row-main"><div class="row-title">${label(id)}</div>${expense.split?.mode === 'shares' ? html`<div class="row-sub">${values[id]} ${plural(values[id], 'udeo', 'udela', 'udela')}</div>` : ''}</div>
            <div class="row-end"><span class="num">${format(v, expense.currency)}</span>${foreign ? html`<span class="st-label num">≈ ${format(convert(v, expense.currency, base, expense.rate), base)}</span>` : ''}</div>
          </div>`)}
      </div>`}
    ${foreign ? html`<p class="section-footer">Preračunato po kursu 1 € = ${String(expense.rate).replace('.', ',')} RSD.</p>` : ''}
    <div class="list" style="margin-top:32px"><button type="button" class="row tappable destructive" data-act="delete">${isPay ? 'Obriši izmirenje' : 'Obriši trošak'}</button></div>
  `);

  delegate(sheet.body, {
    delete: async () => {
      const ok = await confirmAction({
        title: isPay ? 'Obrisati izmirenje?' : 'Obrisati trošak?',
        message: 'Stanja svih članova će se preračunati.',
        label: 'Obriši',
      });
      if (!ok) return;
      state.be.deleteExpense(group.id, expense.id);
      sheet.close(true);
      toast('Obrisano');
    },
  });
}
