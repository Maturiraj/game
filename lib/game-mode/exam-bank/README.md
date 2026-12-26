# Banka ispitnih pitanja za igru

Pitanja višestrukog izbora iz provedenih ispita državne mature (NCVVO, od 2010.). Datoteke `*.json` sadrže ključ i čita ih samo poslužitelj preko `../exam-bank.ts`.

U banku ulazi pitanje koje se može riješiti bez slike, karte, teksta, tablice ili zvuka, ima najviše 180 znakova i odgovore do 60 znakova. Prijevodi na jezike manjina i pitanja čiji odgovor zastarijeva izbačeni su. Hrvatski koristi postojeći registar, a logika i likovna umjetnost gotovo nemaju takvih pitanja.

## Obnova

Potrebni su `pdftotext`, Python s paketom `pymupdf` i kopija repozitorija `Maturiraj/podaci`. U praznoj radnoj mapi, uz datoteke iz `izrada/`:

```
ROKOVI=/put/do/podaci/rokovi python3 dohvati.py POV GEO
bash tekst.sh POV GEO
python3 parsiraj.py POV GEO
BANKA_IZLAZ=/put/do/lib/game-mode/exam-bank/ python3 banka.py
```

- `usporedi.py POV GEO` neovisno provjerava banku drugim čitačem PDF-a: ključ po položaju na stranici i tekst svih odgovora.
- `indeksi.py` vraća eksponente i indekse prema položaju znakova u PDF-u. Nesigurna pitanja odbacuje.
- `odbaceno.txt` navodi pitanja izbačena nakon pregleda, s razlogom. `slova.txt` navodi pitanja iz kojih je uklonjena zalutala oznaka.
