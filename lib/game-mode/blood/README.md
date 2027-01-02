# Game

Blood prijenos FNV-1a hashSeed i jednog koraka seededRandom iz Maturiraj/game, lib/game-mode/seeded.ts, blob 9715286fc1985de3452fc7483196db0455e8782c. Hash prihvaća ASCII sjeme. Unicode UTF-16 i shuffledCopy nisu obuhvaćeni.

## Provjera

Blood 0.0.30 uz Clang i Node 24. Iz korijena repozitorija pokrenuti

```sh
bash lib/game-mode/blood/run.sh
```

Usporedba koristi izvor iz iste revizije. Ovaj izdvojeni kod još nije povezan s aktivnim rutama.
