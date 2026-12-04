// Bira backend: Firebase u produkciji, a lokalno sa ?demo podaci u memoriji
// (za proveru dizajna bez prijave). Oba imaju isti API.
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const DEMO = local && new URLSearchParams(location.search).has('demo');

export function loadBackend() {
  return DEMO ? import('./backend-demo.js') : import('./backend-firebase.js');
}
