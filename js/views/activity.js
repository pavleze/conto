import { html, setHTML, delegate, navbar, trackNavbar, icons } from '../ui.js';
import { format } from '../money.js';
import { dayLabel, todayStr, ms } from '../text.js';
import { expenseTile } from '../icons.js';
import { state, subscribe } from '../state.js';
import { meIn, myEffect, expenseLines } from '../model.js';
import { openExpenseDetail } from '../sheets/detail.js';

/** Aktivnost: svi skorašnji troškovi i izmirenja iz svih grupa, najnovije prvo. */
export function activityView() {
  let root, unsub, nav, off;

  function items() {
    const all = [];
    for (const g of state.groups.values()) {
      for (const e of state.expenses.get(g.id) || []) all.push({ g, e, t: ms(e.createdAt) });
    }
    return all.sort((a, b) => b.t - a.t || (b.e.date || '').localeCompare(a.e.date || '')).slice(0, 200);
  }

  function render() {
    const uid = state.user.uid;
    const list = items();
    const days = new Map();
    for (const it of list) {
      const day = it.t ? todayStr(new Date(it.t)) : it.e.date;
      if (!days.has(day)) days.set(day, []);
      days.get(day).push(it);
    }
    setHTML(root, html`
      ${navbar({ title: 'Aktivnost' })}
      <main class="page">
        <h1 class="large-title" data-large>Aktivnost</h1>
        ${!state.groupsLoaded ? html`<div class="spinner"></div>` : list.length ? [...days].map(([day, rows]) => html`
          <h3 class="section-header">${dayLabel(day)}</h3>
          <div class="list">${rows.map(({ g, e }) => {
            const { title, sub } = expenseLines(g, e, uid, { withGroup: true });
            const mine = myEffect(e, meIn(g, uid)?.id);
            return html`<button type="button" class="row tappable exp-row" data-act="open" data-g="${g.id}" data-id="${e.id}">
              ${expenseTile(e, 40)}
              <div class="row-main"><div class="row-title">${title}</div><div class="row-sub">${sub}</div></div>
              <div class="row-end"><span class="exp-total">${format(e.amount, e.currency)}</span>${mine ? html`<span class="exp-mine ${mine.cls}">${mine.text}</span>` : ''}</div>
            </button>`;
          })}</div>`) : html`
          <div class="empty">
            <div class="empty-icon">${icons.tabActivity}</div>
            <h2>Još nema aktivnosti</h2>
            <p>Ovde će se pojaviti svi troškovi i izmirenja iz tvojih grupa, najnovije prvo.</p>
          </div>`}
      </main>`);
    nav?.update();
  }

  return {
    mount(el) {
      root = el;
      nav = trackNavbar(root);
      render();
      unsub = subscribe(render);
      off = delegate(root, {
        open: t => {
          const g = state.groups.get(t.dataset.g);
          const e = (state.expenses.get(t.dataset.g) || []).find(x => x.id === t.dataset.id);
          if (g && e) openExpenseDetail({ group: g, expense: e });
        },
      });
    },
    unmount() { unsub?.(); nav?.destroy(); off?.(); },
  };
}
