// Novac se čuva u celim "minor" jedinicama: EUR u centima, RSD u celim dinarima.
// Tako nema grešaka sa decimalama (0.1 + 0.2) i zbir delova je uvek tačan.

export const CURRENCIES = {
  EUR: { code: 'EUR', minor: 100, decimals: 2, symbol: '€' },
  RSD: { code: 'RSD', minor: 1, decimals: 0, symbol: 'RSD' },
};
export const CURRENCY_CODES = Object.keys(CURRENCIES);
export const DEFAULT_RATE = 117.2; // RSD za 1 EUR

const formatters = new Map();
function nf(cur) {
  if (!formatters.has(cur)) {
    const d = CURRENCIES[cur].decimals;
    formatters.set(cur, new Intl.NumberFormat('sr-Latn-RS', {
      style: 'currency', currency: cur, minimumFractionDigits: d, maximumFractionDigits: d,
    }));
  }
  return formatters.get(cur);
}

/** 1250 (centi) -> "12,50 €" ; sign: true dodaje "+" za pozitivne */
export function format(minor, cur, { sign = false } = {}) {
  const s = nf(cur).format(Math.abs(minor) / CURRENCIES[cur].minor);
  if (minor < 0) return '−' + s;
  if (sign && minor > 0) return '+' + s;
  return s;
}

/** Vrednost za input polje: 1250 -> "12,50", 1200 -> "12", RSD 21600 -> "21600" */
export function toInput(minor, cur) {
  if (!minor) return '';
  const { minor: m, decimals } = CURRENCIES[cur];
  if (minor % m === 0) return String(minor / m);
  return (minor / m).toFixed(decimals).replace('.', ',');
}

/**
 * Parsira ono što korisnik ukuca: "12,5", "12.50", "1.250", "1.250,50", "1,250.50".
 * Jedan separator sa tačno 3 cifre iza je separator hiljada (valute nemaju 3 decimale).
 * Vraća minor jedinice ili NaN.
 */
export function parseAmount(input, cur) {
  if (input == null) return NaN;
  const s = String(input).trim().replace(/[\s  €]|rsd|din\.?/gi, '');
  if (!s) return NaN;
  const seps = s.match(/[.,]/g) || [];
  let dec = -1;
  if (seps.length) {
    const last = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
    const mixed = s.includes(',') && s.includes('.');
    const after = s.length - last - 1;
    if (mixed) dec = last;
    else if (seps.length === 1 && after !== 3) dec = last;
  }
  const intPart = (dec >= 0 ? s.slice(0, dec) : s).replace(/[.,]/g, '');
  const frac = dec >= 0 ? s.slice(dec + 1) : '';
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(frac) || (!intPart && !frac)) return NaN;
  return Math.round(Number(`${intPart || 0}.${frac || 0}`) * CURRENCIES[cur].minor);
}

/** Konverzija minor jedinica između valuta. rate = koliko RSD vredi 1 EUR. */
export function convert(minor, from, to, rate) {
  if (from === to || !minor) return minor;
  const r = rate > 0 ? rate : DEFAULT_RATE;
  const major = minor / CURRENCIES[from].minor;
  const converted = from === 'EUR' ? major * r : major / r;
  return Math.round(converted * CURRENCIES[to].minor);
}

/**
 * Deli ceo broj `total` po težinama (metod najvećeg ostatka).
 * Zbir rezultata je uvek tačno `total`; višak od zaokruživanja ide redom.
 */
export function allocate(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!(sum > 0) || !total) return weights.map(() => 0);
  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const raw = weights.map(w => (abs * w) / sum);
  const out = raw.map(Math.floor);
  let rest = abs - out.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => [r - out[i], i])
    .filter(([, i]) => weights[i] > 0)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; rest > 0 && order.length; k++, rest--) out[order[k % order.length][1]]++;
  return out.map(v => v * sign);
}

/**
 * Podela „Iznosi”: ručno upisani iznosi ostaju, a ostatak (total − zbir ručnih) se deli
 * jednako na `autoCount` osoba. Ako ništa ne preostaje, automatski delovi su 0.
 */
export function fillRest(total, fixed, autoCount) {
  const rest = total - fixed.reduce((a, b) => a + b, 0);
  if (!(rest > 0) || !autoCount) return Array(autoCount).fill(0);
  return allocate(rest, Array(autoCount).fill(1));
}
