# Maturiraj/game

Učenje kroz igru

Ovo je modul aplikacije Maturiraj. Paketi, okvir i zaključane verzije modula su u [app](https://github.com/Maturiraj/app), koji mora biti kloniran pokraj ovog repozitorija, na grani `plan/v1-integracija`.

## Opseg

- Mape: `app/api/game/`, `app/game/`, `components/learning/`, `lib/game-mode/`, `lib/learning/`.
- Pojedinačne datoteke: `scripts/game-content-report.ts`.
- Uvoz `@/...` može voditi u drugi modul. Vlasnika pokazuje `../app/integration/ownership.json`, a tuđu datoteku mijenjaj u njezinu repozitoriju.

## Provjera

Jednom pokreni `npm ci` u `../app`, zatim iz ovog repozitorija:

```
node ../app/scripts/integration/provjeri-modul.mjs game-mode
```

- Bez područja pokreće sve testove aplikacije.
- `--dev` pokreće aplikaciju i prati izmjene.

## Rad

- Jedan zadatak, jedna grana (`feat/`, `fix/` ili `chore/`), PR prema `main`. Ne spajaj bez izričitog zahtjeva.
- PR se spaja opcijom *Create a merge commit*, jer `app` pamti točan commit.
- Nakon spajanja `app` preuzima verziju: `npm run sastavi -- --zakljucaj game` i PR u `app`.
- Traži simbol (`rg -l`), zatim čitaj samo potreban raspon redaka.
