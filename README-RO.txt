DU-TE BĂ! – Maidanu' de hârjoneală · versiunea v4 (beta locală, 18+)
=====================================================================

NOU ÎN v4
- Coperta de pe TV: s-au scos toate cifrele de pe traseu, iar din 2 în 2 pătrățele sunt simboluri din cele 4 categorii
  (MIMEAZĂ, EXPLICĂ, DESENEAZĂ, FREDONEAZĂ).
- Coperta: cartonașul FREDONEAZĂ e înclinat puțin mai mult, iar scrisul „FREDONEAZĂ” din el e acum paralel cu marginile cartonașului.
- Pe TV, în lobby, sub codul QR scrie „Conectează-te la Wi-Fi:” și numele rețelei la care trebuie să se conecteze telefoanele.
  Când se schimbă adresa cu tasta N, se schimbă și numele rețelei. Dacă numele nu se găsește, linia nu apare.
- Cartonașele FREDONEAZĂ Billie Jean (F67) și Bohemian Rhapsody (F68) nu mai au nota „de confirmat”.

NOU ÎN v3
- Conectarea telefoanelor: dacă PC-ul e conectat și prin cablu, și prin Wi-Fi, jocul alege acum adresa de Wi-Fi pentru codul QR.
  Adaptoarele VPN (NordVPN, OpenVPN) și cele fără rețea sunt ignorate.
- Fereastra neagră listează la pornire toate adresele găsite și o marchează cu ► pe cea din codul QR.
- Pe TV, în lobby, sub codul QR apare discret „alte adrese”. Dacă un telefon nu se poate conecta, apasă tasta N
  sau butonul „altă adresă (N)” și codul QR trece la următoarea adresă.
- Adresa se poate alege și manual: pornește cu  node server.js --ip 192.168.1.132  sau setează variabila HOST_IP.
- Coperta, arena, cartonașele și restul jocului sunt neschimbate față de v2.2.1.

NOU ÎN v2.2.1
- Încă 16 cartonașe FREDONEAZĂ (3 ALB, 13 NEGRU): înlocuirile aprobate plus melodiile propuse de Anton.
- Cu căști, melodiile pornesc direct de la refren (partea cea mai cunoscută).

NOU ÎN v2.2
- Coperta nouă pe TV și arena nouă (4 pătrățele pe fiecare mod, plus 5 TOȚI JOACĂ, inclusiv 4 pătrățele FREDONEAZĂ).
- 29 de cartonașe FREDONEAZĂ noi.
- FREDONEAZĂ cu căști: cine cântă alege pe telefon „Conectează căștile” (melodia pornește în telefon, din YouTube, și cântă odată cu ea)
  sau „Fără căști” (vede versul și titlul și fredonează din cap). Când cineva apasă AM GHICIT, TV-ul afișează „STOP! NU MAI CÂNTA!”
  și melodia se oprește singură. Melodia apare doar pe telefonul celui care cântă, niciodată pe TV.
  ATENȚIE: modul cu căști are nevoie de internet pe telefon (melodia vine de pe YouTube). Fără internet, joacă „Fără căști”.

NOU ÎN v2.1
- Coperta de pe TV e refăcută: traseu curat 1–33, START/FINISH în stânga sus și iconița nouă FREDONEAZĂ. Detalii în CHANGELOG.md.

CE ÎȚI TREBUIE
- PC-ul cu Windows pe care e instalat Node.js (versiunea LTS, 18 sau mai nouă: https://nodejs.org).
- PC-ul, televizorul și telefoanele în ACEEAȘI rețea Wi-Fi de acasă.
- Nu e nevoie de „npm install”: tot ce trebuie e deja în folderul node_modules.

PORNIRE
1. Dezarhivează du-te-ba-v4.zip oriunde (de ex. pe Desktop).
2. Intră în folderul du-te-ba-v4 și dă dublu-clic pe start.bat.
   - Se deschide o fereastră neagră care afișează adresele jocului, de exemplu:
       TV:        http://192.168.1.23:3000/
       Telefoane: http://192.168.1.23:3000/joc
   - Pe PC se deschide singur browserul cu ecranul de TV.
   - Fereastra neagră trebuie să rămână deschisă cât jucați. Închizând-o, oprești jocul.
3. Prima dată, Windows poate întreba dacă lași „Node.js” să comunice în rețea (Paravan de protecție Windows / Firewall).
   Bifează „Rețele private” și apasă „Permite accesul”. Fără asta, telefoanele și televizorul nu se pot conecta.
   Dacă rețeaua Wi-Fi de acasă e setată ca „Publică”, schimb-o în „Privată” din Setări > Rețea și internet.

PE TELEVIZOR
- Deschide browserul televizorului și scrie adresa de TV afișată în fereastra neagră (ex. 192.168.1.23:3000).
- Sau conectează PC-ul la televizor prin HDMI și folosește fereastra de browser care s-a deschis singură (apasă F11 pentru ecran complet).

PE TELEFOANE
- Fiecare jucător scanează codul QR de pe televizor (sau scrie adresa de telefon).
- Confirmă „Am peste 18 ani”, alege o poreclă, un PIN de 4 cifre și, dacă vrea, un simbol pentru monedă.
- PIN-ul te ajută să revii cu aceeași poreclă dacă ți se închide telefonul sau pagina.
- ADMINUL E MEREU „Biggy”. Porecla Biggy e rezervată (nu contează majusculele): primul PIN cu care intră Biggy devine PIN-ul lui pentru totdeauna
  (se salvează doar o amprentă/hash a PIN-ului în date-salvate/admin.json). Nimeni altcineva nu poate fi admin, oricine ar intra primul.
- Biggy face echipele (2–6 echipe, câte 1–5 jucători; merge și 1 contra 1) și pornește jocul. Fără Biggy conectat, jocul nu pornește.
- Ai uitat PIN-ul lui Biggy? Oprește jocul, șterge fișierul date-salvate/admin.json și pornește din nou: primul PIN folosit de Biggy devine cel nou.
- Meniul de jos (Joc, Clasament, Eu, Admin) e ascuns: atinge mânerul mic „▲ MENIU” de jos ca să-l deschizi.

CUM SE JOACĂ (pe scurt)
- Aplicația alege la întâmplare ordinea echipelor. Toate pleacă de pe START.
- Jucătorul la rând apasă „TRAGE CARTONAȘUL”. Cartonașul (alb sau negru, după pătrățica echipei) îl vede doar el.
- Pe pătrățelele cu iconiță, modul e obligatoriu. La un cartonaș Tip B, jucătorul alege întâi modul, apoi pornesc cele 60 de secunde.
- La DESENEAZĂ, telefonul jucătorului devine o planșă pe tot ecranul (culori, gros/subțire, gumă, anulează, șterge, GATA), iar desenul apare live pe televizor și pe telefoanele celorlalți.
- Coechipierul care ghicește apasă „AM GHICIT!”. Răspunsul se spune cu voce tare și e validat când îl confirmă oricare 2 jucători (inclusiv cel care a ghicit).
- La TOȚI JOACĂ, toți ceilalți au butonul PARTIKIPĂ. Dacă primul greșește, butonul se deblochează pentru ceilalți.
- Ghicit: +1. La TOȚI JOACĂ, dacă ghicește altă echipă: ea +2 și echipa la rând +1. Nu ghicește nimeni: nu se mișcă nimeni și televizorul vă ceartă.
- RUNDĂ BONUS: când echipa la rând ghicește într-o rundă normală, mai joacă EXACT O rundă (o joacă următorul coechipier).
  În runda bonus oricine poate apăsa PARTIKIPĂ (ca la TOȚI JOACĂ): coechipier ghicește = +1 pentru echipă;
  adversar ghicește = echipa lui +2 și echipa la rând +1. Nu ghicește nimeni = nu se mișcă nimeni. După bonus, rândul trece la echipa următoare.
  Nu există bonus după bonus și nici după pătrățica TOȚI JOACĂ. La echipele de 1 jucător, bonusul vine când adversarul ghicește și performerul validează.
- Două echipe nu pot sta pe aceeași pătrățică: echipa care era deja acolo e împinsă o pătrățică înapoi.
- Câștigă prima echipă ajunsă la FINISH. Apoi jocul revine la START, cu aceleași echipe.

ADMIN
- Tab-ul „Admin” de pe telefonul adminului arată cartonașele raportate, lista „service”, mesajele jucătorilor și statisticile.
- Rapoartele, lista service și statisticile se păstrează în folderul „date-salvate” (fișiere .json), și după repornire.
- Cartonașele din „service” nu mai apar în joc până le scoți din listă.

PROBLEME FRECVENTE
- Telefoanele nu se conectează: verifică Firewall-ul (punctul 3) și că sunt pe același Wi-Fi (nu pe date mobile).
- Portul 3000 e ocupat: jocul alege singur 3001, 3002… Folosește adresa afișată în fereastra neagră.
- Adresa afișată e greșită (de ex. PC-ul are și VPN sau mașini virtuale): fereastra listează și „Alte adrese găsite”. Încearcă-le pe acelea.
- Ecranul telefonului se stinge: mărește timpul de stingere a ecranului cât jucați.
