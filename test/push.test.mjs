import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { expenseShares } from '../js/balance.js';

const { recipients, expenseShares: fnShares } = createRequire(import.meta.url)('../functions/shares.js');

const group = {
  name: 'Livigno',
  members: [
    { id: 'p', name: 'Pavle', uid: 'uP' },
    { id: 't', name: 'Tina', uid: 'uT' },
    { id: 'm', name: 'Marko', uid: null },
    { id: 'f', name: 'Filip', uid: 'uF' },
  ],
};

test('push: delovi u Cloud Function se slažu sa aplikacijom', () => {
  const cases = [
    { amount: 1000, currency: 'EUR', split: { mode: 'equal', members: ['p', 't', 'f'] } },
    { amount: 6500, currency: 'RSD', split: { mode: 'shares', members: ['p', 't'], values: { p: 1, t: 2 } } },
    { amount: 2550, currency: 'EUR', split: { mode: 'exact', members: ['t', 'f'], values: { t: 2000, f: 550 } } },
  ];
  for (const e of cases) assert.deepEqual(fnShares(e), expenseShares(e).shares);
});

test('push: obaveštava samo one na koje se deli, ne autora i ne one bez naloga', () => {
  const e = { type: 'expense', title: 'Večera', amount: 1000, currency: 'EUR', paidBy: 'p', createdBy: 'uP', split: { mode: 'equal', members: ['p', 't', 'm'] } };
  const r = recipients(group, e);
  assert.deepEqual(r.map(x => x.uid), ['uT']);
  assert.equal(r[0].title, 'Livigno');
  assert.match(r[0].body, /^Pavle je dodao\/la „Večera” 10,00\s€ · tvoj deo 3,33\s€$/);
});

test('push: izmirenje obaveštava onoga ko prima novac', () => {
  const e = { type: 'payment', amount: 5526, currency: 'EUR', paidBy: 't', to: 'p', createdBy: 'uT' };
  const r = recipients(group, e);
  assert.deepEqual(r.map(x => x.uid), ['uP']);
  assert.match(r[0].body, /^Tina ti je vratio\/la 55,26\s€$/);
});
