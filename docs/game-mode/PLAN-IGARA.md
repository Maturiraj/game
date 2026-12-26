# Game Mode: igra za svaki predmet

Cilj je zaseban dio aplikacije na `/game` u kojem svaki predmet ima svoj svijet, a svi dijele isti pokretač, spremanje i nagrade. Ostajemo u ovom repozitoriju: prijava, runde, spremanje i anketa nakon igre već postoje.

## Svjetovi

| Predmet | Igra | Izvor |
|---|---|---|
| Povijest | Zračna fronta (Drugi svjetski rat, hladni rat) | `prototipovi/zracna-fronta-v2.html` |
| Hrvatski | Matura City | postojeća igra |
| Matematika | Orbitalna misija | `prototipovi/runner-templates.html` |
| Biologija | Misija krvotok | isto |
| Kemija | Reaktor | isto |
| Geografija | Oceanska ruta | isto |

Ostali predmeti dolaze kad imaju dovoljno provjerenih pitanja. Predmet bez pitanja ne prikazujemo kao dostupan.

## Pravila

1. **Pokretač ne zna za predmet.** Svijet je konfiguracija (boje, letjelica, okoliš, prepreke, tekstovi), a pitanja dolaze odvojeno.
2. **Učenje je ispred refleksa.** Pitanje se prvo pročita, tek onda se bira staza. Nakon pogreške igra stane i pokaže objašnjenje. Rezultat znanja ne ovisi o brzini.
3. **Pogrešna pitanja se vraćaju** u istoj rundi i u načinu „Ponovi pogreške”.
4. **Runda traje oko 5 minuta** i može se prekinuti bez gubitka.
5. **Pristupačnost:** tipke, dodir, način bez animacije i kviz bez igre daju istu vrijednost.
6. **Pitanja:** za objavu samo vlastita, s objašnjenjem i oznakom `approved`. Rješenja službenih ispita ne idu u klijentski kod.
7. **Bez kupovanja prednosti** i bez posuđenih likova, logotipa ili glazbe.

## Koraci (svaki je zaseban PR)

1. Pokretač odvojen od predmeta i Zračna fronta kao prvi svijet.
2. Izbornik predmeta na `/game` i prelazak hrvatskog na isti pokretač.
3. Matematika, zatim biologija, kemija i geografija.
4. Dnevni izazov, medalje i napredak po predmetu, povezani s nizom dana učenja.

Prototipovi služe kao uzor za izgled i osjećaj igre. Uklanjaju se kad njihov svijet uđe u aplikaciju.
