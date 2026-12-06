# Conto

Mobilna PWA za deljenje troškova na putovanjima (kao Splitwise), u iOS stilu.

- Troškovi u **evrima i dinarima**, preračunavanje po kursu grupe
- Podela **jednako**, **po iznosima** ili **po udelima**, sa svima ili samo sa nekim
- **Smart Conto**: najmanji mogući broj uplata da se svi izmire (tačan optimum, ne aproksimacija)
- Pozivanje prijatelja linkom, rad bez interneta, tamni režim, add to home screen

Plain HTML/CSS/JS (ES moduli), bez build koraka. Firebase Auth (Google) + Firestore.

## Lokalno

```bash
python3 -m http.server 8000
```

- `http://localhost:8000` – prava aplikacija (Firebase)
- `http://localhost:8000/?demo` – demo podaci u memoriji, bez prijave
- `http://localhost:8000/?demo=login` – demo ekran za prijavu

Testovi logike (novac, podela, Smart Conto):

```bash
node --test test/*.test.mjs
```

## Firebase

Pravila za Firestore su u `firestore.rules`. Posle svake izmene: `firebase deploy --only firestore:rules`,
ili ih nalepi u Firebase konzoli: **Firestore Database → Rules → Publish**.

Za produkcijski domen (npr. Vercel) dodaj ga u
**Authentication → Settings → Authorized domains**.

## Push notifikacije

Kad neko doda trošak koji se deli i na tebe (ili ti vrati novac), stiže notifikacija.
Posle upisa aplikacija zove Vercel funkciju `api/notify.js`, a ona šalje push preko Firebase Cloud
Messaginga. Radi na besplatnom Spark planu, bez Cloud Functions i bez crona.
Uključuje se u aplikaciji: **Nalog → Notifikacije**. Na iPhoneu samo sa početnog ekrana (iOS 16.4+).

Jednokratno podešavanje:

1. Firebase konzola → **Project settings → Cloud Messaging → Web Push certificates → Generate key pair**.
   Javni ključ upiši u `VAPID_KEY` u `js/backend-firebase.js` (nije tajna).
2. Firebase konzola → **Project settings → Service accounts → Generate new private key**. Ceo sadržaj
   preuzetog JSON fajla nalepi u Vercel → projekat → **Settings → Environment Variables** kao
   `FIREBASE_SERVICE_ACCOUNT` (Production), pa uradi Redeploy. Ovo je tajna: ne commituj fajl.
3. Objavi nova pravila (`firestore.rules`, deo za `pushTokens`).

## Struktura

```
js/app.js              router i pokretanje
js/money.js            valute, parsiranje, konverzija, podela bez gubitka centi
js/balance.js          stanja, direktna dugovanja, Smart Conto algoritam
js/model.js            izvedeni podaci za prikaz
js/backend-*.js        Firebase i demo backend (isti API)
js/views/              ekrani: prijava, početna, grupa, poziv
js/sheets/             modali: trošak, detalji, izmirenje, podešavanja, nalog
css/app.css            iOS dizajn sistem (svetli i tamni režim)
api/notify.js          Vercel funkcija: push notifikacije za nove troškove
```
