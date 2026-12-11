# Handikos Ferizaj — Monitorimi dhe vlerësimi

Aplikacion në shqip për stafin e Handikos Ferizaj. Frontend statik me HTML, CSS dhe JavaScript modular; të dhënat private ruhen në Firebase Authentication dhe Cloud Firestore.

Adresa: https://monitorimi-handikos.github.io/

Projekti Firebase: `handikos-ferizaj-monitorimi`, llogaria administruese `monitorimihandikos@gmail.com`. Firestore Standard, rajoni `europe-west3` (Frankfurt), plani Spark. Repository: https://github.com/monitorimi-handikos/monitorimi-handikos.github.io

## Fillimi

1. Hapni aplikacionin dhe shtypni **Vazhdo me Google**.
2. Hyni me `monitorimihandikos@gmail.com` për rolin e administratorit kryesor.
3. Te **Administrimi**, shtoni email-at e stafit. Zgjidhni Administrator, Redaktor ose Vetëm lexim. Secili përdor llogarinë e vet Google; mos ndani fjalëkalimin e administratorit.
4. Filloni me regjistrimin e pajisjeve, anëtarëve, marrëveshjeve ose aktiviteteve. Baza fillon pa të dhëna demonstrimi.

## Funksionet

- **Pajisjet:** emërtimi, lloji, burimi, sasia, data dhe gjendja në pranim; të dhënat e përfituesit, data dhe sasia e dorëzimit; kthime të pjesshme, gjendja pas kthimit dhe riparime. Stoku përditësohet në transaksione që parandalojnë shpërndarjen e së njëjtës sasi nga dy përdorues njëkohësisht. Çdo pranim i ri ruhet si regjistrim më vete. Sasia/data/gjendja e pranimit mund të korrigjohen para lëvizjes së parë; më pas mbeten historik. Lëvizjet futen sipas rendit kronologjik për të ruajtur saktësinë e raporteve historike.
- **Dokumentet për pajisjet:** te dorëzimi ose kthimi hapni “Dokumenti i dorëzimit dhe kthimit”. Dy kopje të një formulari me referencë DP-00001 përmbajnë dorëzimin, nënshkrimet dhe kthimet e pjesshme; printohet ose ruhet si PDF. Nënshkrimet plotësohen në letër. Kthimi duhet regjistruar veçmas në aplikacion për përditësimin e stokut.
- **Vauçerët e pagesave:** nga pagesa ose historiku i anëtarit hapni vauçerin VP-00001. Printohen kopja e anëtarit dhe kopja e Handikos Ferizaj. Mund të rihapen nga të gjithë përdoruesit e autorizuar; pagesat e anuluara shënohen si të pavlefshme. Dokumentet rigjenerohen nga regjistrimet aktuale, pa ruajtur kopje shtesë të të dhënave personale ose nënshkrime elektronike.
- **Anëtarësia:** të gjitha të dhënat personale dhe të kontaktit, periudha e anëtarësisë, tarifa, pagesa të pjesshme/të plota, data dhe mënyra e pagesës. Statusi llogaritet automatikisht. Pagesat e gabuara anulohen me arsye, duke ruajtur historikun. Për rinovim përdorni “Rinovo anëtarësinë”; periudha, tarifa dhe pagesat e vjetra mbeten në historik.
- **Marrëveshjet:** institucioni, lloji, referenca, qëllimi, datat, vlera, përgjegjësi dhe vazhdimi. Statuset varen nga datat; afati brenda 30 ditëve shfaqet si “Në përfundim”. PDF mund të bashkëngjitet pas ruajtjes së marrëveshjes.
- **Aktivitetet:** lloji, data, vendi, qëllimi, grupi i synuar, pjesëmarrësit, partnerët, përgjegjësit, financimi dhe rezultatet. Statuset: Realizuar, Planifikuar, Anuluar.
- **Kërkimi dhe redaktimi:** kërkim sipas emrit, numrit personal dhe të gjitha fushave tekstuale; filtra sipas statusit dhe datës; arkivim dhe rikthim. Formularët zbulojnë ndryshimet e njëkohshme dhe kërkojnë rihapje para mbishkrimit.
- **Raportet:** periudha të zgjedhura, muaji/tremujori/viti, tregues për çdo modul, gjendje e stokut në fund të periudhës, statistika të anëtarësisë dhe pjesëmarrjes. Eksport CSV dhe printim/ruajtje PDF përmes shfletuesit.
- **Administrimi:** autorizim/heqje e qasjes së stafit, historiku i 100 veprimeve të fundit, shkarkim i kopjes rezervë JSON me të gjitha regjistrimet dhe PDF-të.

## Si llogariten raportet

- Pranimet përdorin datën e pranimit; dorëzimet datën e dorëzimit; kthimet datën e kthimit; pagesat datën e pagesës; marrëveshjet datën e nënshkrimit; aktivitetet datën e realizimit.
- Stoku në fund të periudhës rindërtohet nga pranimet, dorëzimet, kthimet dhe riparimet deri në atë datë. Pajisjet për riparim nuk numërohen si të disponueshme.
- Anëtarësia është e skaduar kur kalon data e përfundimit. Brenda periudhës është e papaguar nëse shuma e pagesave të vlefshme është nën tarifën, përndryshe aktive. Pagesat jashtë periudhës aktuale, të ardhshme ose të anuluara nuk mbulojnë tarifën aktuale.
- Arkivimi fsheh regjistrimin nga lista e zakonshme, por ruan të dhënat dhe historikun për raportim. Anëtarët e arkivuar përjashtohen nga numërimi i anëtarësive aktive/të skaduara/të papaguara.
- “Pjesëmarrje” nuk do të thotë persona unikë: një person mund të marrë pjesë disa herë.
- Rinovimi ruan periudhat dhe tarifat e mëparshme; raportet historike përdorin periudhën që vlen në datën përkatëse. Përdorni “Ndrysho” për korrigjime dhe “Rinovo anëtarësinë” për periudha të reja.

## Siguria dhe dokumentet

Të gjitha leximet dhe shkrimet në Firestore kontrollohen nga `firestore.rules`. Vizitorët anonimë dhe llogaritë e paautorizuara nuk lexojnë regjistrime ose PDF. Email-i duhet të jetë i verifikuar. Vetëm administratorët menaxhojnë përdoruesit dhe anonimizojnë të dhënat; redaktorët ndryshojnë regjistrimet; lexuesit shikojnë dhe eksportojnë. Regjistri i auditimit nuk përmban kopje të të dhënave personale.

Hyrja ruhet për sesionin e shfletuesit. Të dhënat e Firestore nuk ruhen në cache të qëndrueshme në disk. Ndryshimet kërkojnë internet. Burimi në GitHub është publik dhe nuk përmban regjistrime, dokumente ose kredenciale private. `firebase-config.js` është konfigurim publik i klientit, jo çelës administratori.

PDF deri në **5 MB për skedar** ruhet në Firestore, në blloqe binare deri në 450 KB, nën `agreements/{id}/files/{fileId}/chunks/{index}`. Metadata dhe blloqet ruhen në një shkrim atomik. PDF-të nuk kanë adresa publike; shkarkimi kërkon qasje të autorizuar. Kjo zgjidhje punon në Spark pa aktivizuar faturimin e Cloud Storage. PDF-të konsumojnë kuotën e ruajtjes dhe leximeve të Firestore. Nëse volumi rritet, përdorni Storage në një plan të përshtatshëm dhe përditësoni rregullat.

Anonimizimi është i pakthyeshëm për regjistrimin përkatës. Nëse personi është anëtar dhe përfitues, anonimizoni edhe regjistrimet përkatëse të dorëzimeve. Kopjet e shkarkuara më herët duhen menaxhuar veçmas.

## Zhvillimi lokal

Kërkohet Python 3 për serverin statik; nuk kërkohet build ose instalim për përdorim.

```sh
cd "/home/jonk/Desktop/Ongoing projects/Handikos Ferizaj"
python3 -m http.server 4173 --bind 127.0.0.1
```

Hapni http://localhost:4173. Firebase SDK 12.6.0 ngarkohet nga CDN zyrtar i Google. Domain-et `localhost` dhe `monitorimi-handikos.github.io` janë autorizuar te Authentication → Settings → Authorized domains. Për hyrjen lokale përdorni emrin `localhost`.

```sh
npm test
npm install
npm run test:rules
```

Testet e rregullave përdorin vetëm `demo-handikos-ferizaj`; kërkojnë Java 21+ dhe Firebase emulator. `browser.test.js` provon rrjedhat kryesore me Playwright, vetëm në emulator. Nuk fut të dhëna në projektin real. Për testet e shfletuesit instaloni `playwright`, siguroni Chromium dhe ekzekutoni:

```sh
firebase emulators:exec --only firestore --project demo-handikos-ferizaj 'node browser.test.js'
```

## Publikimi dhe mirëmbajtja

GitHub Pages përdor degën `main`, dosjen rrënjë. Nuk nevojitet backend në GitHub. Ndryshimet në frontend publikohen me commit/push në repository. Ndryshimet në rregullat e Firebase publikohen veçmas nga llogaria e projektit:

```sh
npx firebase login
npx firebase deploy --only firestore:rules --project handikos-ferizaj-monitorimi
```

Ruani kopje rezervë të rregullta nga Administrimi në një vend të kontrolluar. JSON përfshin regjistrimet, PDF-të, përdoruesit dhe 100 veprimet e fundit; rikthimi kërkon skript administrimi të verifikuar nga një administrator teknik. Projekti nuk aktivizon faturim, analitikë ose shërbime email.

## Udhëzuesi për stafin

Hapni `udhezuesi.html` nga menyja **Udhëzuesi**, ose shkarkoni `Udhezuesi_Handikos_Ferizaj.pdf` dhe `Udhezuesi_Handikos_Ferizaj.docx`. Dokumenti mbulon 17 kapituj për të gjitha veçoritë e aplikacionit. Për të rigjeneruar dokumentet nga HTML: instaloni `python-docx`, `reportlab` dhe `lxml`, pastaj ekzekutoni `python3 build-guide.py`.

Pamja përdor logon zyrtare të Handikos Ferizaj, paletën blu/cian të faqeve zyrtare dhe fontet Montserrat e Karla të ruajtura lokalisht. Burimet vizuale: https://handikosferizaj.org/ dhe https://handi-kos.org/.

Kontrolli i dokumenteve me të dhëna të izoluara (kërkon Playwright dhe Chromium):

```sh
HANDIKOS_BROWSER_MODULES=/path/to/playwright/package.json node documents.browser.test.js
```

Ky kontroll bllokon kërkesat jashtë serverit lokal dhe nuk lidhet me Firebase. PDF-të e kontrollit ruhen vetëm në `/tmp/handikos-document-qa`.

Referencat DP-/VP- caktohen një herë me numra rendorë sipas hapjes së dokumenteve, në transaksione atomike të ndara për secilin lloj. Numrat ruhen në `documentNumbers`, me numërues në `documentCounters`; nuk përsëriten ose ndryshohen. Numrat fillojnë me pesë shifra dhe zgjerohen automatikisht kur është e nevojshme. Edhe lexuesi mund të rezervojë vetëm këtë metadata të pandryshueshme gjatë printimit, pa ndryshuar regjistrimin burimor. Kopja rezervë përfshin numrat dhe numëruesit. Rregullat e Firebase duhen publikuar para frontend-it të ri.
