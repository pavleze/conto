import { html, setHTML, delegate, navbar, trackNavbar, avatar, icons, segmented, bindSegments, haptic } from '../ui.js';
import { format, convert } from '../money.js';
import { dayLabel, nPeople, nTransfers, nExpenses, cap } from '../text.js';
import { expenseTile, groupTile } from '../icons.js';
import { state, subscribe } from '../state.js';
import { summarize, sortedExpenses, memberById, nameOf, isMe, myEffect, expenseLines, TOL } from '../model.js';
import { back } from '../nav.js';
import { openExpenseSheet } from '../sheets/expense.js';
import { openExpenseDetail } from '../sheets/detail.js';
import { openSettle } from '../sheets/settle.js';
import { openGroupSheet, shareInvite } from '../sheets/group.js';

export function groupView({ id }) {
  let root, chrome, unsub, nav, offs = [];
  let tab = 'expenses';
  let display = null; // valuta prikaza stanja (podrazumevano glavna valuta grupe)

  const group = () => state.groups.get(id);
  const uid = () => state.user.uid;

  function expenseRow(g, e, meId) {
    const { title, sub } = expenseLines(g, e, uid());
    const mine = myEffect(e, meId);
    return html`<button type="button" class="row tappable exp-row" data-act="open-exp" data-id="${e.id}">
      ${expenseTile(e, 40)}
      <div class="row-main"><div class="row-title">${title}</div><div class="row-sub">${sub}</div></div>
      <div class="row-end"><span class="exp-total">${format(e.amount, e.currency)}</span>${mine ? html`<span class="exp-mine ${mine.cls}">${mine.text}</span>` : ''}</div>
    </button>`;
  }

  function expensesTab(g, list, meId) {
    if (!list.length) {
      return html`<div class="empty"><div class="empty-icon">${icons.receipt}</div><h2>Još nema troškova</h2><p>Dodaj prvi trošak: ko je platio, koliko i za koga.</p></div>`;
    }
    const days = new Map();
    for (const e of sortedExpenses(list)) {
      if (!days.has(e.date)) days.set(e.date, []);
      days.get(e.date).push(e);
    }
    return [...days].map(([day, items]) => html`
      <h3 class="section-header">${dayLabel(day)}</h3>
      <div class="list">${items.map(e => expenseRow(g, e, meId))}</div>`);
  }

  function balancesTab(g, s, disp) {
    const fmt = v => format(convert(v, s.base, disp, g.rate), disp);
    const label = x => nameOf(g, x, uid());
    const transfers = s.transfers;
    const people = Object.entries(s.net)
      .filter(([mid, v]) => !memberById(g, mid).gone || Math.abs(v) > TOL)
      .sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...people.map(([, v]) => Math.abs(v)));

    return html`
      <section class="card smart-card" style="margin-top:14px">
        <div class="smart-head">
          <div class="smart-icon">${icons.sparkles}</div>
          <div class="row-main"><div class="smart-title">Smart Conto</div>
            <div class="smart-sub">${s.smartOn ? 'Najmanji broj uplata da se svi izmire' : 'Svako vraća direktno onome ko je platio'}</div></div>
          <label class="switch"><input type="checkbox" data-smart ${s.smartOn ? 'checked' : ''} aria-label="Smart Conto"><span></span></label>
        </div>
        ${transfers.length ? html`<div class="transfers">${transfers.map(t => html`
          <div class="row transfer">
            <div class="tr-avatars">${avatar(memberById(g, t.from), 30)}<span class="arrow">${icons.arrow}</span>${avatar(memberById(g, t.to), 30)}</div>
            <div class="row-main"><div class="tr-names">${label(t.from)} → ${label(t.to)}</div><div class="tr-amt">${fmt(t.amount)}</div></div>
            <button type="button" class="pill-btn" data-act="settle" data-from="${t.from}" data-to="${t.to}" data-amount="${t.amount}">Izmiri</button>
          </div>`)}</div>` : html`<div class="settled-note"><span class="settled-icon">${icons.checkBold}</span>Svi su izmireni</div>`}
        ${s.smartOn && s.pair.length > s.smart.length ? html`<div class="smart-gain">${icons.sparkles}${nTransfers(s.smart.length)} umesto ${s.pair.length}</div>` : ''}
      </section>

      <h3 class="section-header">Stanje po osobi</h3>
      <div class="list">${people.map(([mid, v]) => {
        const pos = v > TOL, neg = v < -TOL;
        const pct = Math.round((Math.abs(v) / max) * 50);
        const paid = s.paid[mid] || 0, used = s.consumed[mid] || 0;
        const me = isMe(g, mid, uid());
        const idle = !paid && !used && !pos && !neg;
        const sub = idle
          ? 'Još ne učestvuje u troškovima'
          : [paid && `${me ? 'Platio/la si' : 'Platio/la'} ${fmt(paid)}`, `${me ? 'tvoj' : 'njegov/njen'} deo ${fmt(used)}`].filter(Boolean).join(' · ');
        return html`<div class="row person-row">
          ${avatar(memberById(g, mid), 36)}
          <div class="row-main">
            <div class="row-title">${label(mid)}</div>
            <div class="row-sub num">${cap(sub)}</div>
            <div class="person-bar"><i style="left:${neg ? 50 - pct : 50}%;width:${pct}%;background:${pos ? 'var(--pos)' : 'var(--neg)'}"></i></div>
          </div>
          <div class="row-end">
            <span class="person-amt ${pos ? 'amount-pos' : neg ? 'amount-neg' : 'muted'}">${pos || neg ? fmt(v) : '—'}</span>
            <span class="st-label ${pos ? 'pos' : neg ? 'neg' : ''}">${pos ? 'dobija' : neg ? 'duguje' : idle ? '' : 'izmireno'}</span>
          </div>
        </div>`;
      })}</div>
      ${s.base !== disp ? html`<p class="section-footer">Prikazano u ${disp} po kursu 1 € = ${String(g.rate).replace('.', ',')} RSD.</p>` : ''}`;
  }


  function overview(g, s, list, disp, meId, pos, neg, myDebt, fmt) {
    return html`
        <section class="card balance-card">
          ${segmented('disp', [['EUR', '€'], ['RSD', 'RSD']], disp, 'seg-sm')}
          <div class="bc-label">${pos ? 'Tebi duguju' : neg ? 'Ti duguješ' : 'Tvoje stanje'}</div>
          <div class="bc-amount ${pos ? 'amount-pos' : neg ? 'amount-neg' : 'settled'}">${pos || neg ? fmt(Math.abs(s.myNet)) : html`Izmireno ${icons.checkBold}`}</div>
          <div class="bc-stats">
            <div><span>Ukupno potrošeno</span><strong>${fmt(s.spent)}</strong></div>
            <div><span>Tvoj udeo</span><strong>${fmt(s.myShare)}</strong></div>
          </div>
          ${myDebt ? html`<button type="button" class="btn btn-tinted" data-act="settle" data-from="${myDebt.from}" data-to="${myDebt.to}" data-amount="${myDebt.amount}">Izmiri se sa ${nameOf(g, myDebt.to, uid())}</button>` : ''}
        </section>

        <div class="seg-wrap">${segmented('tab', [['expenses', 'Troškovi'], ['balances', 'Saldo']], tab)}</div>
        ${tab === 'expenses' ? expensesTab(g, list, meId) : balancesTab(g, s, disp)}`;
  }

  function render() {
    const g = group();
    if (!g) {
      setHTML(root, html`${navbar({ left: html`<button type="button" class="nav-back" data-act="back">${icons.back}<span>Putovanja</span></button>`, always: true })}
        <main class="page">${state.groupsLoaded ? html`<div class="empty"><div class="empty-icon">${icons.search}</div><h2>Grupa nije pronađena</h2><p>Možda je obrisana ili više nisi član.</p></div>` : html`<div class="spinner"></div>`}</main>`);
      setHTML(chrome, '');
      return;
    }
    const list = state.expenses.get(id) || [];
    const s = summarize(g, list, uid());
    const disp = display || s.base;
    const fmt = v => format(convert(v, s.base, disp, g.rate), disp);
    const meId = s.me?.id;
    const pos = s.myNet > TOL, neg = s.myNet < -TOL;
    const myDebt = s.transfers.find(t => t.from === meId);
    const expCount = list.filter(e => e.type !== 'payment').length;

    setHTML(root, html`
      ${navbar({
        left: html`<button type="button" class="nav-back" data-act="back">${icons.back}<span>Putovanja</span></button>`,
        title: g.name,
        right: html`<button type="button" class="icon-btn" data-act="invite" aria-label="Pozovi prijatelje">${icons.share}</button><button type="button" class="icon-btn" data-act="settings" aria-label="Podešavanja">${icons.more}</button>`,
      })}
      <main class="page">
        <section class="group-hero">
          <div class="hero-tile">${groupTile(g, 76)}</div>
          <h1 class="large-title" data-large>${g.name}</h1>
          <button type="button" class="member-stack" data-act="settings">
            <span class="av-stack">${g.members.slice(0, 5).map(m => avatar(m, 26))}</span>
            <span>${nPeople(g.members.length)}${expCount ? ` · ${nExpenses(expCount)}` : ''}</span>
          </button>
        </section>

        ${list.length ? overview(g, s, list, disp, meId, pos, neg, myDebt, fmt) : expensesTab(g, list, meId)}
      </main>`);
    if (!chrome.firstChild) {
      setHTML(chrome, html`<div class="fab-bar"><button type="button" class="fab" data-act="add">${icons.plus}Dodaj trošak</button></div>`);
    }
    nav?.update();
  }

  const actions = {
    back: () => back('/'),
    settings: () => group() && openGroupSheet({ group: group() }),
    invite: () => group() && shareInvite(group()),
    add: () => group() && openExpenseSheet({ group: group() }),
    'open-exp': t => {
      const e = (state.expenses.get(id) || []).find(x => x.id === t.dataset.id);
      if (e) openExpenseDetail({ group: group(), expense: e });
    },
    settle: t => openSettle({ group: group(), from: t.dataset.from, to: t.dataset.to, amount: Number(t.dataset.amount) }),
  };

  return {
    mount(el, chromeEl) {
      root = el;
      chrome = chromeEl;
      nav = trackNavbar(root);
      render();
      unsub = subscribe(render);
      offs.push(delegate(root, actions), delegate(chrome, actions));
      offs.push(bindSegments(root, {
        tab: v => { tab = v; render(); },
        disp: v => { display = v; render(); },
      }));
      const onChange = e => {
        if (e.target.matches('[data-smart]')) {
          haptic();
          state.be.updateGroup(id, { smart: e.target.checked });
        }
      };
      root.addEventListener('change', onChange);
      offs.push(() => root.removeEventListener('change', onChange));
    },
    unmount() { unsub?.(); nav?.destroy(); offs.forEach(f => f()); offs = []; },
  };
}
