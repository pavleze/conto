// Pokretanje: node --test test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allocate, convert, parseAmount, format, toInput } from '../js/money.js';
import { computeBalances, pairwiseDebts, simplify, expenseShares } from '../js/balance.js';
import { plural, guessCategory, isEmail, normEmail } from '../js/text.js';

const sum = a => a.reduce((s, v) => s + v, 0);

test('allocate: zbir je uvek tačan, višak ide redom', () => {
  assert.deepEqual(allocate(1000, [1, 1, 1]), [334, 333, 333]);
  assert.deepEqual(allocate(100, [1, 0, 1]), [50, 0, 50]);
  assert.deepEqual(allocate(1001, [1, 0, 1]), [501, 0, 500]);
  assert.deepEqual(allocate(15650, [3500, 4250, 2500, 3000, 2400]), [3500, 4250, 2500, 3000, 2400]);
  assert.deepEqual(allocate(0, [1, 2]), [0, 0]);
  assert.deepEqual(allocate(10, [0, 0]), [0, 0]);
  for (let i = 0; i < 500; i++) {
    const total = Math.floor(Math.random() * 1e6);
    const w = Array.from({ length: 1 + (i % 9) }, () => Math.floor(Math.random() * 5));
    if (!sum(w)) continue;
    assert.equal(sum(allocate(total, w)), total);
  }
});

test('parseAmount: srpski i engleski zapis', () => {
  assert.equal(parseAmount('12,5', 'EUR'), 1250);
  assert.equal(parseAmount('12.50', 'EUR'), 1250);
  assert.equal(parseAmount('1.250', 'RSD'), 1250);
  assert.equal(parseAmount('1.250,50', 'EUR'), 125050);
  assert.equal(parseAmount('1,250.50', 'EUR'), 125050);
  assert.equal(parseAmount('21600', 'RSD'), 21600);
  assert.equal(parseAmount('99,6', 'RSD'), 100);
  assert.equal(parseAmount(' 7 € ', 'EUR'), 700);
  assert.ok(Number.isNaN(parseAmount('abc', 'EUR')));
  assert.ok(Number.isNaN(parseAmount('', 'EUR')));
});

test('format i toInput', () => {
  assert.equal(format(124050, 'EUR').replace(/\s/g, ' '), '1.240,50 €');
  assert.equal(format(-21600, 'RSD').replace(/\s/g, ' '), '−21.600 RSD');
  assert.equal(format(500, 'EUR', { sign: true }).replace(/\s/g, ' '), '+5,00 €');
  assert.equal(toInput(1250, 'EUR'), '12,50');
  assert.equal(toInput(1200, 'EUR'), '12');
  assert.equal(toInput(21600, 'RSD'), '21600');
});

test('convert EUR <-> RSD', () => {
  assert.equal(convert(10000, 'EUR', 'RSD', 117.2), 11720); // 100 € -> 11.720 RSD
  assert.equal(convert(11720, 'RSD', 'EUR', 117.2), 10000);
  assert.equal(convert(500, 'EUR', 'EUR', 117.2), 500);
});

const E = (paidBy, amount, members, extra = {}) => ({
  type: 'expense', paidBy, amount, currency: 'EUR', rate: 117.2,
  split: { mode: 'equal', members }, ...extra,
});

test('computeBalances: zbir neto stanja je 0, uključujući dinare i izmirenja', () => {
  const ex = [
    E('a', 10000, ['a', 'b', 'c']),
    E('b', 21600, ['a', 'b', 'c', 'd'], { currency: 'RSD' }),
    E('c', 15650, ['a', 'b', 'c', 'd'], { split: { mode: 'exact', members: ['a', 'b', 'c', 'd'], values: { a: 3500, b: 4250, c: 4900, d: 3000 } } }),
    E('d', 9000, ['a', 'd'], { split: { mode: 'shares', members: ['a', 'd'], values: { a: 2, d: 1 } } }),
    { type: 'payment', paidBy: 'b', to: 'a', amount: 2000, currency: 'EUR', rate: 117.2 },
  ];
  const { net, spent } = computeBalances(ex, 'EUR');
  assert.equal(sum(Object.values(net)), 0);
  assert.equal(spent, 10000 + 18430 + 15650 + 9000);
  const rsd = computeBalances(ex, 'RSD');
  assert.equal(sum(Object.values(rsd.net)), 0);
});

test('expenseShares: udeli i tačni iznosi', () => {
  const e = E('a', 9000, ['a', 'd'], { split: { mode: 'shares', members: ['a', 'd'], values: { a: 2, d: 1 } } });
  assert.deepEqual(expenseShares(e).shares, { a: 6000, d: 3000 });
  const r = E('a', 21600, ['a', 'b'], { currency: 'RSD' });
  assert.deepEqual(expenseShares(r).shares, { a: 10800, b: 10800 });
  assert.equal(sum(Object.values(expenseShares(r, 'EUR').shares)), convert(21600, 'RSD', 'EUR', 117.2));
});

test('Smart Conto: optimalan broj uplata', () => {
  // dva nezavisna para -> 2 uplate (pohlepni bi mogao da napravi 3)
  const t1 = simplify({ a: 500, b: 300, c: -500, d: -300 });
  assert.equal(t1.length, 2);
  // klasičan primer gde pohlepni greši: {6,-6} se izmire posebno, a ostatak zajedno
  const net2 = { a: 6, b: -6, c: 4, d: 3, e: -7, f: 5, g: -2, h: -3 };
  const t2 = simplify(net2);
  assert.equal(t2.length, 8 - 3);
  // sve uplate zaista izmire sve
  for (const [net, transfers] of [[{ a: 500, b: 300, c: -500, d: -300 }, t1], [net2, t2]]) {
    const left = { ...net };
    for (const t of transfers) { left[t.from] += t.amount; left[t.to] -= t.amount; assert.ok(t.amount > 0); }
    assert.ok(Object.values(left).every(v => v === 0));
  }
  assert.deepEqual(simplify({ a: 0, b: 0 }), []);
});

test('Smart Conto nikad nije gori od direktnog vraćanja', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  for (let i = 0; i < 200; i++) {
    const ex = Array.from({ length: 1 + (i % 12) }, (_, k) => {
      const payer = ids[(i * 7 + k * 3) % ids.length];
      const members = ids.filter((_, j) => (i + k + j) % 3 !== 0);
      return E(payer, 100 + ((i * 131 + k * 977) % 50000), members.length ? members : [payer]);
    });
    const { net } = computeBalances(ex, 'EUR');
    const smart = simplify(net);
    const pair = pairwiseDebts(ex, 'EUR');
    assert.ok(smart.length <= pair.length, `${smart.length} > ${pair.length}`);
    assert.ok(smart.length <= Math.max(0, Object.values(net).filter(v => v).length - 1));
    const left = { ...net };
    for (const t of smart) { left[t.from] += t.amount; left[t.to] -= t.amount; }
    assert.ok(Object.values(left).every(v => v === 0));
    // i direktno vraćanje izmiruje sve
    const left2 = { ...net };
    for (const t of pair) { left2[t.from] += t.amount; left2[t.to] -= t.amount; }
    assert.ok(Object.values(left2).every(v => v === 0));
  }
});

test('srpska množina i kategorije', () => {
  assert.equal(plural(1, 'uplata', 'uplate', 'uplata'), 'uplata');
  assert.equal(plural(3, 'uplata', 'uplate', 'uplata'), 'uplate');
  assert.equal(plural(12, 'uplata', 'uplate', 'uplata'), 'uplata');
  assert.equal(plural(22, 'osoba', 'osobe', 'osoba'), 'osobe');
  assert.equal(guessCategory('Večera u Vikend naselju'), 'food');
  assert.equal(guessCategory('Skipas 6 dana'), 'ski');
  assert.equal(guessCategory('gorivo NIS'), 'fuel');
  assert.equal(guessCategory('Apartman Kopaonik'), 'lodging');
  assert.equal(guessCategory('nesto trece'), 'other');
  assert.ok(isEmail('marko@gmail.com'));
  assert.ok(!isEmail('Marko'));
  assert.equal(normEmail('  Marko@Gmail.COM '), 'marko@gmail.com');
});

test('mergeMembers: čuvanje podešavanja ne izbacuje nekog ko je ušao u međuvremenu', async () => {
  const { mergeMembers } = await import('../js/model.js');
  const a = { id: 'a', name: 'Ana', uid: 'u1' };
  const b = { id: 'b', name: 'Bole', uid: null, email: 'b@x.rs' };
  const c = { id: 'c', name: 'Ceca', uid: null };
  const original = [a, b, c];
  // dok je sheet otvoren: Bole preuzeo mesto preko mejla, Dule ušao preko linka
  const latest = [a, { ...b, uid: 'u2', photo: 'p.jpg' }, c, { id: 'd', name: 'Dule', uid: 'u4' }];
  // korisnik preimenovao Anu i uklonio Cecu
  const edited = [{ ...a, name: 'Anči' }, { ...b }];
  const out = mergeMembers(original, latest, edited);
  assert.deepEqual(out.map(m => [m.id, m.name, m.uid]), [['a', 'Anči', 'u1'], ['b', 'Bole', 'u2'], ['d', 'Dule', 'u4']]);
  assert.equal(out[1].photo, 'p.jpg');
  // uklonjeno mesto koje je neko u međuvremenu preuzeo ostaje
  const out2 = mergeMembers(original, [a, b, { ...c, uid: 'u3' }], [a, b]);
  assert.deepEqual(out2.map(m => m.id), ['a', 'b', 'c']);
  // neko je napustio grupu u međuvremenu: ne vraćamo ga nazad
  const out3 = mergeMembers(original, [{ ...a, uid: null }, b, c], [a, b, c]);
  assert.equal(out3[0].uid, null);
});

test('fillRest: ostatak posle ručno upisanih iznosa se deli jednako', async () => {
  const { fillRest } = await import('../js/money.js');
  assert.deepEqual(fillRest(10000, [4000], 3), [2000, 2000, 2000]);   // 100 €: Ana 40, troje po 20
  assert.deepEqual(fillRest(1000, [0], 3), [334, 333, 333]);          // 0 za jednog, centi ne nestaju
  assert.deepEqual(fillRest(5000, [3000, 2500], 2), [0, 0]);          // previše ručno: ostali 0
  assert.deepEqual(fillRest(5000, [], 0), []);
  const parts = fillRest(6500, [2000], 3);                            // RSD
  assert.equal(2000 + parts.reduce((a, b) => a + b, 0), 6500);
});
