// SVG ikonice za kategorije troškova i putovanja (linijski stil, 24×24),
// prikazane belo u obojenom kvadratiću kao u iOS Podešavanjima.
import { raw, html } from './ui.js';
import { guessCategory } from './text.js';

const P = {
  food: '<path d="M7 3v18"/><path d="M4.5 3v5a2.5 2.5 0 0 0 5 0V3"/><path d="M17.5 21V3c-2.2 1.3-3.5 4-3.5 7.5V14h3.5"/>',
  groceries: '<path d="M3 4h2.4l2.3 10.6a1.6 1.6 0 0 0 1.6 1.3h7.6a1.6 1.6 0 0 0 1.6-1.2L20.4 8H6.2"/><circle cx="9.5" cy="19.6" r="1.3"/><circle cx="17" cy="19.6" r="1.3"/>',
  coffee: '<path d="M4 9.5h12v4a5.5 5.5 0 0 1-5.5 5.5h-1A5.5 5.5 0 0 1 4 13.5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5c0 1.1.9 1.2.9 2.3S8 7 8 7"/><path d="M12 3.5c0 1.1.9 1.2.9 2.3S12 7 12 7"/>',
  drinks: '<path d="M7.5 3h9l-.6 5.6a3.9 3.9 0 0 1-7.8 0z"/><path d="M12 12.5V20.5"/><path d="M8.5 20.5h7"/>',
  lodging: '<path d="M3 5v15"/><path d="M3 15h18v5"/><path d="M21 15v-2.5A3.5 3.5 0 0 0 17.5 9H11v6"/><circle cx="7" cy="11.5" r="2"/>',
  fuel: '<path d="M4 21V5a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 13 5v16"/><path d="M3 21h11"/><path d="M6.5 8h4"/><path d="M13 10h2a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 0 3 0V8l-2.5-2.5"/>',
  parking: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M10 16.5v-9h3.2a2.8 2.8 0 0 1 0 5.6H10"/>',
  car: '<path d="M3.5 16.5v-3.2a2 2 0 0 1 .6-1.4L6 10l1.6-3.6a2 2 0 0 1 1.8-1.2h5.2a2 2 0 0 1 1.8 1.2L18 10l1.9 1.9a2 2 0 0 1 .6 1.4v3.2a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/><path d="M6 10h12"/><path d="M6.5 17.5v1.8"/><path d="M17.5 17.5v1.8"/><path d="M7 13.8h1.5"/><path d="M15.5 13.8H17"/>',
  taxi: '<path d="M3.5 17v-3.2a2 2 0 0 1 .6-1.4L6 10.5l1.6-3.4a2 2 0 0 1 1.8-1.1h5.2a2 2 0 0 1 1.8 1.1l1.6 3.4 1.9 1.9a2 2 0 0 1 .6 1.4V17a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/><path d="M6 10.5h12"/><path d="M10 3h4"/><path d="M7 14.3h1.5"/><path d="M15.5 14.3H17"/><path d="M6.5 18v1.8"/><path d="M17.5 18v1.8"/>',
  flight: '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/>',
  bus: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14"/><path d="M8 18v2.5"/><path d="M16 18v2.5"/><path d="M8.5 14.5h.01"/><path d="M15.5 14.5h.01"/><path d="M9 6.5h6"/>',
  ski: '<path d="M12 2.5v19"/><path d="M3.8 7.25l16.4 9.5"/><path d="M3.8 16.75l16.4-9.5"/><path d="M9.5 4 12 6l2.5-2"/><path d="M9.5 20 12 18l2.5 2"/><path d="M4.4 10.3 7.4 9 7 5.8"/><path d="M19.6 13.7 16.6 15l.4 3.2"/><path d="M4.4 13.7 7.4 15 7 18.2"/><path d="M19.6 10.3 16.6 9l.4-3.2"/>',
  tickets: '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h15A1.5 1.5 0 0 1 21 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5V14a2 2 0 0 0 0-4z"/><path d="M14.5 6v2"/><path d="M14.5 11v2"/><path d="M14.5 16v2"/>',
  shopping: '<path d="M5.5 8h13l-1 12a1 1 0 0 1-1 .9h-9a1 1 0 0 1-1-.9z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12"/><path d="M12 8v13"/><path d="M12 8C9 8 7 7 7 5.5S8.5 3 10 4s2 4 2 4z"/><path d="M12 8c3 0 5-1 5-2.5S15.5 3 14 4s-2 4-2 4z"/>',
  health: '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z"/>',
  dessert: '<path d="M8 12h8l-4 9z"/><path d="M7 12a5 5 0 1 1 10 0"/>',
  other: '<path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M9 16h3"/>',
  payment: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v.01"/><path d="M18 14.5v.01"/>',
  // samo za putovanja
  plane: '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/>',
  mountain: '<path d="M2.5 20 9 8.5l4 7 2.5-4L21.5 20z"/><path d="M6.9 12.2 9 13.6l1.8-1.3"/>',
  beach: '<path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 3v.5"/><path d="M12 12v6.5a2 2 0 0 1-4 0"/>',
  tent: '<path d="M2.5 20 12 4l9.5 16z"/><path d="M8.5 20 12 13.5l3.5 6.5"/>',
  city: '<path d="M3 21h18"/><path d="M5 21V6.5L11 4v17"/><path d="M11 9h8v12"/><path d="M8 9h.01"/><path d="M8 12.5h.01"/><path d="M8 16h.01"/><path d="M15 12.5h.01"/><path d="M15 16h.01"/>',
  boat: '<path d="M3 16h18l-2.6 4.2a1.5 1.5 0 0 1-1.3.8H6.9a1.5 1.5 0 0 1-1.3-.8z"/><path d="M12 3v13"/><path d="M12 4.5 18 13h-6"/><path d="M10 7.5 5.5 13H10"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9v11h12V9"/><path d="M10 20v-5h4v5"/>',
  party: '<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M18.5 14.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  cake: '<path d="M4 21h16"/><path d="M5 21v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7"/><path d="M5 16.5c1.2.9 2.3.9 3.5 0s2.3-.9 3.5 0 2.3.9 3.5 0 2.3-.9 3.5 0"/><path d="M8.5 12V9.5"/><path d="M12 12V9.5"/><path d="M15.5 12V9.5"/><path d="M8.5 6.5v.01"/><path d="M12 6.5v.01"/><path d="M15.5 6.5v.01"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2"/><path d="M12 19.5v2"/><path d="M4.6 4.6 6 6"/><path d="M18 18l1.4 1.4"/><path d="M2.5 12h2"/><path d="M19.5 12h2"/><path d="M4.6 19.4 6 18"/><path d="M18 6l1.4-1.4"/>',
  backpack: '<path d="M6.5 9a5.5 5.5 0 0 1 11 0v10a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2z"/><path d="M9.5 3.8V3h5v.8"/><path d="M9 13h6v4H9z"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
};

export const CATEGORIES = {
  food: { label: 'Hrana', color: '#FF9500' },
  groceries: { label: 'Namirnice', color: '#34C759' },
  coffee: { label: 'Kafa', color: '#A2845E' },
  drinks: { label: 'Piće', color: '#E39A00' },
  lodging: { label: 'Smeštaj', color: '#5856D6' },
  fuel: { label: 'Gorivo', color: '#FF3B30' },
  parking: { label: 'Parking', color: '#007AFF' },
  taxi: { label: 'Taksi', color: '#D49B00' },
  flight: { label: 'Let', color: '#32ADE6' },
  bus: { label: 'Prevoz', color: '#30B0C7' },
  car: { label: 'Auto', color: '#636366' },
  ski: { label: 'Ski', color: '#4A9BEF' },
  tickets: { label: 'Ulaznice', color: '#FF2D55' },
  shopping: { label: 'Šoping', color: '#AF52DE' },
  gift: { label: 'Pokloni', color: '#C7426B' },
  health: { label: 'Zdravlje', color: '#E5484D' },
  dessert: { label: 'Slatko', color: '#F2679D' },
  other: { label: 'Ostalo', color: '#8E8E93' },
};
const PAYMENT = { label: 'Izmirenje', color: '#248A3D' };

export const GROUP_ICONS = {
  plane: '#007AFF', mountain: '#5E5CE6', ski: '#4A9BEF', beach: '#FF9500', sun: '#F2A900',
  tent: '#34C759', car: '#636366', boat: '#30B0C7', city: '#AF52DE', globe: '#00A3A3',
  home: '#A2845E', party: '#FF2D55', cake: '#F2679D', food: '#E8590C', backpack: '#8E6E53', heart: '#FF375F',
};

// Stari podaci su imali emodži — mapiramo ih na nove ikonice.
const EMOJI_CAT = {
  '🍽️': 'food', '🍕': 'food', '🥐': 'food', '🛒': 'groceries', '☕': 'coffee', '🍺': 'drinks', '🍷': 'drinks',
  '🏨': 'lodging', '⛽': 'fuel', '🅿️': 'parking', '🚕': 'taxi', '✈️': 'flight', '🚌': 'bus', '🚗': 'car',
  '🎿': 'ski', '⛷️': 'ski', '🎟️': 'tickets', '🛍️': 'shopping', '🎁': 'gift', '💊': 'health', '🍦': 'dessert', '🎂': 'dessert',
};
const EMOJI_GROUP = {
  '✈️': 'plane', '⛷️': 'ski', '🎿': 'ski', '❄️': 'ski', '🏖️': 'beach', '🏝️': 'beach', '🌴': 'beach', '🏔️': 'mountain',
  '🏕️': 'tent', '🚗': 'car', '🚐': 'car', '🌍': 'globe', '🗺️': 'globe', '🎉': 'party', '🍻': 'party', '⚽': 'party',
  '🏠': 'home', '🏙️': 'city', '🌉': 'city', '🎒': 'backpack', '☀️': 'sun', '⛵': 'boat', '🎂': 'cake', '🍕': 'food',
};

export const categoryOf = e =>
  e.type === 'payment' ? 'payment' : (CATEGORIES[e.category] ? e.category : EMOJI_CAT[e.emoji] || guessCategory(e.title));
export const groupIconOf = g => (GROUP_ICONS[g?.icon] ? g.icon : EMOJI_GROUP[g?.emoji] || 'mountain');

export const glyph = (key, cls = '') => raw(`<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[key] || P.other}</svg>`);

function tile(key, color, size, cls = '') {
  return html`<span class="ctile ${cls}" style="--c:${color};--s:${size}px">${glyph(key)}</span>`;
}
export const categoryTile = (key, size = 40) => tile(key, key === 'payment' ? PAYMENT.color : (CATEGORIES[key] || CATEGORIES.other).color, size);
export const expenseTile = (e, size = 40) => categoryTile(categoryOf(e), size);
export const groupTile = (gOrKey, size = 44) => {
  const key = typeof gOrKey === 'string' ? gOrKey : groupIconOf(gOrKey);
  return tile(key, GROUP_ICONS[key], size);
};
export const categoryLabel = key => (key === 'payment' ? PAYMENT.label : (CATEGORIES[key] || CATEGORIES.other).label);
