# DU-TE BĂ! – Jurnal de versiuni

## v4 – 14.12.2026
- **Coperta fără cifre.** Toate cifrele de pe traseul copertei au fost scoase (umplute local cu culoarea pătrățelei), iar din 2 în 2 pătrățele, pe pătrățele alese aleatoriu, sunt simboluri din cele 4 categorii (MIMEAZĂ, EXPLICĂ, DESENEAZĂ, FREDONEAZĂ). Aprobată de Anton.
- **Cartonașul FREDONEAZĂ de pe copertă**: înclinat cu 5° mai mult în sensul acelor de ceasornic, iar scrisul „FREDONEAZĂ” din el e rotit ca să fie paralel cu marginile cartonașului. Microfonul și scrisul sunt pixelii originali, doar mutați.
- **Numele rețelei Wi-Fi pe TV**: în lobby, sub codul QR, scrie „Conectează-te la Wi-Fi: <nume>”, pentru adresa aleasă. Urmează tasta N / butonul „altă adresă”. Pe Windows se citesc `netsh wlan show interfaces` (SSID) și PowerShell `Get-NetConnectionProfile`. Dacă nu se găsește niciun nume, linia se ascunde.
- Cartonașele FREDONEAZĂ Billie Jean (F67) și Bohemian Rhapsody (F68): scoasă nota „de confirmat de Anton”.
- Arena, tabla, melodiile și restul jocului sunt neschimbate față de v3.

## v3 – 14.12.2026
- **Conectare prin QR reparată.** Când PC-ul are și cablu (ex. Ethernet 2 = 192.168.1.129), și Wi-Fi (192.168.1.132), codul QR folosea adresa de pe cablu, iar telefoanele de pe Wi-Fi primeau ERR_ADDRESS_UNREACHABLE. Acum adaptorul Wi-Fi are prioritate clară față de cablu.
- Adaptoarele VPN (NordVPN, OpenVPN, TAP/TUN), adresele 10.100.x și adresele 169.254.x sunt excluse din listă. Logica nouă e în `lib/retea.js`.
- Consola listează la pornire toate adresele candidate și o marchează cu ► pe cea aleasă.
- Lobby TV: sub adresa de sub codul QR apare discret „alte adrese: …”, cu butonul „altă adresă (N)”. Tasta N sau butonul trece codul QR la următoarea adresă (ruta nouă `/qr/<ip>.svg`, evenimentul `retea:next`).
- Suprascriere manuală: variabila `HOST_IP` sau argumentul `--ip`. `DTB_IP` merge în continuare.
- Coperta, arena, tabla, cartonașele și melodiile sunt neschimbate față de v2.2.1.

## v2.2.1 – 14.12.2026
- **16 cartonașe FREDONEAZĂ noi** („Tranșa 2 lot 4”): 3 ALB și 13 NEGRU. Sunt înlocuirile aprobate de Anton (F46, F49, F51, F52, F53, F56, F57, F59, F60), melodiile propuse de el (MIROH – Stray Kids, Du Hast – Rammstein, „De-ai fi tu salcie la mal” – Mihaela Mihai, Tutti Frutti – Adrian Minune, Lonely – Nana) și două alese ca melodii foarte cunoscute (Billie Jean – Michael Jackson, Bohemian Rhapsody – Queen), pe care Anton trebuie să le confirme.
- **Start la refren.** Toate cele 60 de cartonașe FREDONEAZĂ au un timp de start (youtubeStart), iar playerul de pe telefon pornește melodia de acolo.
- Coperta, arena, tabla și restul jocului nu s-au schimbat. După rundă, cartonașul se vede pe toate telefoanele, ca înainte.

## v2.2 – 13.12.2026
- **Coperta TV aprobată.** `public/img/coperta-landscape.png` e acum exact `cover-final-2x.png` (identică pixel cu pixel). Coperta respinsă din v2.1 e păstrată în `public/img/originale/coperta-landscape-v2.1-respinsa.png`.
- **Arena aprobată (layout v3).** `public/img/arena-48.png` e acum exact `arena-layout-preview-v3.png`. Vechea arenă e în `public/img/originale/arena-48-v2.1.png`.
  - Pătrățele cu iconiță: MIMEAZĂ 13, 23, 28, 37 · EXPLICĂ 14, 21, 39, 47 · DESENEAZĂ 9, 18, 38, 43 · FREDONEAZĂ 7, 12, 22, 44 · TOȚI JOACĂ 8, 17, 29, 36, 45. Restul sunt simple.
  - Fiecare pătrățică își păstrează pachetul (ALB/NEGRU) și coordonatele. Centrele se potrivesc cu imaginea nouă.
  - Pe pătrățica FREDONEAZĂ se trage mereu un cartonaș Tip A FREDONEAZĂ (pe Tip B nu există FREDONEAZĂ).
- **29 de cartonașe FREDONEAZĂ noi** („Tranșa 2 lot 4”: 22 ALB, 7 NEGRU), aprobate de Anton din propunerile F1–F45, cu F11, F15 și F21 corectate.
- **FREDONEAZĂ cu căști.** După tragerea unui cartonaș FREDONEAZĂ, cine cântă alege pe telefon:
  - „Fără căști”: vede versul și titlul și fredonează (ca până acum, cu numărătoarea 3-2-1).
  - „Conectează căștile”: apare „Conectează căștile” cu butonul „Am pus căștile”. Apăsarea pornește melodia într-un player YouTube din pagina /joc (nu în aplicația YouTube) și, în aceeași clipă, cronometrul rundei.
  - Ghicește cine ghicea și până acum: coechipierul, sau toată lumea la TOȚI JOACĂ și la runda bonus.
  - Când cineva apasă AM GHICIT sau PARTIKIPĂ, TV-ul afișează mare „STOP! NU MAI CÂNTA!” și melodia se oprește singură pe telefon. Dacă răspunsul e respins, melodia continuă. La ghicire, la expirarea timpului sau la sfârșitul rundei, melodia se oprește.
  - Melodia (versul, titlul, videoul) apare doar pe telefonul celui care cântă, niciodată pe TV.
  - Toate cele 44 de cartonașe FREDONEAZĂ au un video YouTube verificat (oficial sau foarte popular, cu embed permis). Un cartonaș fără video se joacă doar „Fără căști”.
  - Modul cu căști are nevoie de internet pe telefon.
- Mesajul BETA din lobby a rămas neschimbat. Versiunea e v2.2 (`package.json` 2.2.0).

## v2.1 – 13.12.2026
- **Coperta de pe TV (ecranul de start cu QR) refăcută.**
  - Scos FINISH-ul (steagul în carouri) dintre 16 și 17. Traseul trece direct din 16 în 17 printr-un colț curat.
  - Toate colțurile arată ca cel dintre 25 și 26 de pe vechea copertă: o singură căsuță pusă exact pe colț, fără bucăți colorate în plus (dispare căsuța roșie goală dintre 10 și 11).
  - Traseul e redesenat cu căsuțe la distanțe egale, numerotate 1–33 fără repetiții, în sensul acelor de ceasornic: 1–10 sus, 11 colț dreapta-sus, 12–16 dreapta, 17 colț dreapta-jos, 18–27 jos, 28 colț stânga-jos, 29–33 stânga.
  - În stânga sus, eticheta START a devenit START/FINISH, împărțită pe diagonală: START sus-stânga și FINISH jos-dreapta, pe o căsuță în carouri.
  - Iconița nouă **FREDONEAZĂ** e sus, la mijloc, între cei doi protagoniști, în locul decorului galben. Toate cele 5 iconițe de mod (MIMEAZĂ, EXPLICĂ, TOȚI JOACĂ, DESENEAZĂ, FREDONEAZĂ) au acum aceeași mărime și același stil de ramă și etichetă.
  - Vechea copertă v2 e păstrată în `public/img/originale/coperta-landscape-v2-renumerotata.png`.
- **Mesajul din lobby-ul TV** spune acum: „Aceasta este varianta BETA a jocului, doar Biggy poate fi Admin. Din motive legale, fără el nu pornește jocul.”
- Versiunea afișată (`/info`, consola) e v2.1, iar `package.json` e 2.1.0. Regulile și jocul în sine nu s-au schimbat.

## v2 – 12.12.2026
- **Adminul e mereu Biggy.** Porecla „Biggy” e rezervată (fără să conteze majusculele). Primul PIN cu care intră Biggy rămâne al lui, salvat doar ca hash în `date-salvate/admin.json`. Biggy e admin oricând ar intra. Nimeni altcineva nu poate fi admin, iar butonul „Fă-l admin” a dispărut. Jocul nu pornește fără Biggy conectat. Lobby-ul de pe TV și de pe telefoane spune asta.
- **Rundă bonus.** Când echipa la rând ghicește într-o rundă normală, mai joacă exact O rundă bonus. Bonusurile nu se înlănțuie.
  - Runda bonus se joacă stil TOȚI JOACĂ: PARTIKIPĂ e deschis tuturor, mai puțin performerului (îl joacă următorul coechipier).
  - Ghicește un coechipier: +1. Ghicește un adversar: echipa lui +2, echipa la rând +1. Nu ghicește nimeni: nu se mișcă nimeni și apare o dojană.
  - După bonus, rândul trece la echipa următoare.
  - Pătrățica TOȚI JOACĂ nu dă bonus. Nici victoria nu dă bonus.
  - La echipele de 1 jucător, bonusul vine când e validată ghicirea adversarului. Runda bonus e tot stil TOȚI JOACĂ.
  - Bannerul „RUNDĂ BONUS!” apare pe TV (popup, bandă și panoul lateral) și pe telefoane.
- **TV.** Arena e scalată (1560×878) și nu mai e acoperită: informațiile rundei stau într-o bandă dedesubt, iar echipele, clasamentul și notificările într-un panou lateral. Fiecare pătrățică ocupată are un contur fluorescent care pulsează în culoarea echipei. Footerul „★ Designed by Biggy ★” apare pe toate ecranele TV.
- **Telefon.** Fiecare fază de joc încape pe un singur ecran, fără scroll, verificat la 360×640, 390×844 și 412×915. Totul e puțin mai mic. Raportarea cartonașului e un buton-iconiță 🚩, iar formularul se deschide ca panou de jos. Meniul de jos e ascuns și urcă la atingerea mânerului „▲ MENIU”.
- **Desen.** La DESENEAZĂ, performerul are o planșă pe tot ecranul, cu controale plutitoare: culori, gros/subțire, gumă, anulează, șterge și GATA (✏️ redeschide planșa). Desenul păstrează proporțiile telefonului pe TV și pe telefoanele celorlalți.

## v1.1 – 12.12.2026
- **1 contra 1 și echipe mixte.** O echipă poate avea acum 1–5 jucători (2 echipe de câte 1 funcționează, ca și 1 contra 2 etc.). Eroarea „are 1 jucător, minim 2” a dispărut.
  - Când echipa care joacă nu are niciun coechipier al performerului, orice jucător din altă echipă poate apăsa „AM GHICIT!”. Dacă răspunsul e validat: **+1 pătrățică pentru echipa performerului și +1 pentru echipa celui care a ghicit** (regula individuală, nu furtul de +2).
  - Validarea cere tot 2 aprobări, iar cel care a ghicit contează ca prima. Performerul îi dă a doua aprobare, deci cu doar 2 jucători nu se blochează niciodată (performerul poate respinge, iar cel care a ghicit poate retrage).
  - TOȚI JOACĂ merge ca înainte, inclusiv cu 2 jucători (+1 / +2 la furt). Echipele cu coechipieri rămân cu regula veche.
- **Coperta.** Imaginea dublă a fost tăiată în două: portretul (pentru telefon) și landscape-ul (pentru TV).
  - TV: pe ecranul de start cu QR apare doar coperta landscape, pe toată înălțimea ecranului, nedeformată. Codul QR, adresa și lista jucătorilor sunt într-un panou lateral care nu acoperă logoul.
  - Telefon: pe poarta 18+ și pe ecranul de intrare se vede coperta portret.
  - Căsuțele de pe coperta landscape au fost renumerotate fără repetiții: 1–33, în sensul acelor de ceasornic, de la START (rândul de sus, coloana din dreapta, rândul de jos de la dreapta la stânga, coloana din stânga de jos în sus). Doar cifrele s-au schimbat. Originalele sunt în `public/img/originale/`.
- Scos mesajul „Toți în aceeași cameră, pe același Wi-Fi” din lobby-ul TV. A rămas „18+ · Doar pentru adulți”.

## v1 – 12.12.2026 (beta locală, 18+)
Prima versiune care rulează de pe PC, cu televizorul ca planșă și telefoanele ca telecomenzi.

- Server local Node.js (Express + Socket.IO), fără bază de date. Pornire cu dublu-clic pe `start.bat` (golește `NODE_OPTIONS`), port 3000 cu rezervă automată 3001–3010.
- TV: coperta originală și codul QR pentru telefoane în lobby. În joc, arena originală `arena-48.png` nemodificată, cu monedele echipelor calibrate pe cele 49 de pătrățele (START–FINISH). Valorile live sunt suprapuse în casetele SCOR, TURĂ și TIMP.
- Telefon: poartă 18+, poreclă + PIN de 4 cifre + simbol opțional, reconectare cu același PIN. Primul intrat e admin.
- Echipe: 2–6 echipe a câte 2–5 jucători, cu culori unice de monedă. Ordinea e aleasă aleator și afișată pe TV și pe telefoane.
- Runde:
  - Culoarea cartonașului e cea a pătrățicii (START = negru). Tip A sau B se alege aleator, iar cartonașele nu se repetă în același joc.
  - Pe pătrățelele cu iconiță, modul e forțat. La Tip B pe pătrățică simplă, jucătorul alege întâi modul.
  - Desenul de la DESENEAZĂ e transmis live pe TV.
  - La TOȚI JOACĂ apare butonul PARTIKIPĂ. Dacă cineva greșește, e blocat, iar butonul se deblochează pentru ceilalți.
  - Validarea cere 2 jucători. Când nu ghicește nimeni apare unul din 48 de mesaje de dojană.
  - Coliziunile împing înapoi echipa care era deja pe pătrățică, iar câștigul e celebrat pe TV, urmat de reset.
- Extra: note 1–5 pentru performer, clasament, cele 12 insigne aprobate, raportarea cartonașelor cu motiv, lista „service” (admin), mesaje pentru admin și statistici. Toate se salvează în `date-salvate/*.json`.
