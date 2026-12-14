# 🛒 Korpa — mesečna potrošačka korpa

Aplikacija za telefon (PWA): lista za kupovinu, mesečni budžet po grupama i statistika potrošnje.

**Otvori:** https://tr1fa.github.io/Korpa/ → u Safariju *Podeli → Dodaj na početni ekran*, u Chrome-u *Instaliraj aplikaciju*.

## Šta ume
- **Lista** — pločice po grupama (Hemija, Hrana, Mlečni proizvodi, Piće, Voće i povrće, Mačići). Dodir na pločicu = upiši koliko je kupljeno i po kojoj ceni; ✓ u uglu = kupljeno sve što fali. Pretraga, filteri *Za kupovinu / Kupljeno*, slanje liste (Viber, poruka).
- **Skeniranje računa** — fotografiši QR kod sa fiskalnog računa (ili nalepi link); stavke se preuzmu od Poreske uprave, povežu sa artiklima iz korpe (izbor se pamti) i upišu kao kupljene u mesecu sa računa.
- **Budžet** — plan kao u Excelu: količina × cena = ukupno, zbir po grupi i za mesec. Novi artikli i grupe sa ikonicom i bojom.
- **Statistika** — potrošnja po grupama (krug), plan naspram potrošnje, ko je koliko kupio, poslednjih 6 meseci, najveće stavke.
- **Podešavanja** — ukućani, svetla/tamna tema, link za slanje plana ukućanima, izvoz za Excel (CSV), rezervna kopija.

Radi i bez interneta. Podaci se čuvaju samo na telefonu (localStorage) — ništa ne ide na server.

## Razvoj
Bez build koraka: `index.html`, `styles.css`, `app.js`, `data.js` (početni plan iz Excela), `sw.js`.
- Lokalno: `py -m http.server` pa http://localhost:8000
- Ikonice: `py tools/make_icons.py`
- Pri svakom izdanju povećaj `CACHE` u `sw.js`.
- `supabase/functions/korpa-racun` — posrednik do suf.purs.gov.rs (PURS ne dozvoljava CORS); prima samo linkove fiskalnih računa, ništa ne čuva. Objava: `py -I tools/proxy.py deploy`.
- `vendor/jsQR.min.js` — čitač QR koda (jsQR 1.4.0, Apache 2.0).
