// Tekst, datumi, kategorije i boje — sve što ne zavisi od DOM-a.

/** Srpska množina: 1 uplata, 2 uplate, 5 uplata, 21 uplata, 12 uplata */
export function plural(n, one, few, many) {
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}
export const nPeople = n => `${n} ${plural(n, 'osoba', 'osobe', 'osoba')}`;
export const nTransfers = n => `${n} ${plural(n, 'uplata', 'uplate', 'uplata')}`;
export const nExpenses = n => `${n} ${plural(n, 'trošak', 'troška', 'troškova')}`;

export const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function todayStr(d = new Date()) {
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function parseDay(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function dayLabel(s) {
  if (!s) return '';
  if (s === todayStr()) return 'Danas';
  if (s === todayStr(new Date(Date.now() - 864e5))) return 'Juče';
  const d = parseDay(s);
  const opts = { weekday: 'long', day: 'numeric', month: 'long' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return cap(new Intl.DateTimeFormat('sr-Latn-RS', opts).format(d));
}
export function shortDate(s) {
  if (!s) return '';
  return new Intl.DateTimeFormat('sr-Latn-RS', { day: 'numeric', month: 'long', year: 'numeric' }).format(parseDay(s));
}

export const ms = t => (t?.toMillis ? t.toMillis() : typeof t === 'number' ? t : 0);

export function shortId(len = 8) {
  const a = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(a, b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
}

export function firstName(name) {
  return (name || '').trim().split(/\s+/)[0] || 'Ja';
}

export function initials(name) {
  const parts = (name || '?').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const a = [...parts[0]][0] || '';
  const b = parts.length > 1 ? [...parts[parts.length - 1]][0] : '';
  return (a + b).toUpperCase();
}

// iOS sistemske boje za avatare (čitljive sa belim slovima)
const AVATAR = ['#FF9500', '#FF2D55', '#AF52DE', '#5856D6', '#007AFF', '#30B0C7', '#34C759', '#A2845E', '#FF3B30', '#00C7BE'];
export function hash(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}
export const avatarColor = id => AVATAR[hash(id) % AVATAR.length];
const TILE = ['#FFE8CC', '#FFD9E1', '#EEDCF8', '#DCDBF7', '#D6E9FF', '#D3F1F6', '#D8F5DF', '#F1E7DB', '#FFF4CC'];
export const tileColor = id => TILE[hash(id) % TILE.length];

// ——— Kategorije: emoji se bira sam po nazivu troška ———
const fold = s => s.toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/[̀-ͯ]/g, '');

const CATEGORIES = [
  ['🍽️', 'restoran ručak večera doručak hrana pica pizza burger kafana roštilj ćevapi pljeskavica obrok večeru ručku'],
  ['🛒', 'market prodavnica namirnice maxi idea lidl supermarket shop pekara'],
  ['☕', 'kafa kafić coffee espresso kapućino'],
  ['🍺', 'pivo piće bar klub vino koktel rakija žurka izlazak'],
  ['🏨', 'hotel smeštaj apartman airbnb booking hostel soba vila'],
  ['⛽', 'gorivo benzin dizel pumpa nafta'],
  ['🅿️', 'parking putarina'],
  ['🚕', 'taksi taxi uber bolt prevoz'],
  ['✈️', 'let avion aerodrom flight'],
  ['🚌', 'autobus bus voz metro tramvaj trajekt'],
  ['🚗', 'rent auto kola'],
  ['🎿', 'ski skipas žičara staza snoubord oprema'],
  ['🎟️', 'ulaz ulaznica karte karta muzej koncert bioskop izlet tura festival'],
  ['🛍️', 'šoping suvenir poklon odeća'],
  ['💊', 'apoteka lek lekovi doktor'],
  ['🍦', 'sladoled kolač torta poslastičarnica'],
].map(([emoji, words]) => [emoji, words.split(' ').map(fold)]);

export function guessEmoji(title) {
  const words = fold(title || '').split(/[^a-z0-9]+/).filter(Boolean);
  for (const [emoji, keys] of CATEGORIES) {
    if (words.some(w => keys.some(k => (k.length >= 4 ? w.startsWith(k) : w === k)))) return emoji;
  }
  return '🧾';
}

export const EXPENSE_EMOJIS = ['🧾', '🍽️', '🛒', '☕', '🍺', '🍷', '🏨', '⛽', '🅿️', '🚕', '✈️', '🚌', '🚗', '🎿', '🎟️', '🛍️', '💊', '🍦', '🍕', '🥐', '🏖️', '⛷️', '🎁', '📱', '🧺', '🔧', '🎳', '🎤', '🚤', '💡', '🏠', '💸'];
export const GROUP_EMOJIS = ['✈️', '⛷️', '🏖️', '🏔️', '🏕️', '🚗', '🏝️', '🌍', '🎉', '🏠', '🍻', '🗺️', '🌴', '🏙️', '🎒', '❄️', '☀️', '🚐', '⛵', '🎿', '🌉', '🎂', '⚽', '🍕'];
