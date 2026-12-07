# Multiplikationskollen

Enkel webbapp för att öva multiplikationstabellerna. Ren HTML, CSS och JavaScript – inga ramverk, inget byggsteg.

## Kör

Öppna `index.html` i en webbläsare, eller slå på GitHub Pages (Settings → Pages → branch `master`, mapp `/`).

## Funktioner

- Välj en eller flera tabeller (1–12). Väljer du flera slumpas frågorna mellan dem.
- **Öva**: oändligt många frågor, frågor du haft svårt för kommer oftare.
- **Gör prov**: 12 frågor, med eller utan timer (30 s, 1 min, 2 min). En tabell ger ×1 till ×12 i slumpad ordning; flera tabeller ger 12 olika frågor slumpade ur dem.
- **Öva svåra frågor**: 10 frågor bland de du oftast svarat fel på eller hoppat över.
- Svara genom att skriva (egen sifferknappsats) eller välja bland fyra alternativ.
- Topplista per tabellval (t.ex. "Tabell 3 och 8"), och lista över de svåraste frågorna.
- Allt sparas lokalt i webbläsaren (localStorage).

## Poäng (prov)

| Händelse | Poäng |
|---|---|
| Rätt svar | +10 |
| Fel svar | 0 |
| Hoppa över | −5 |
| Klar innan tiden tagit slut | +1 per sekund kvar |

Lägsta resultat är 0. Reglerna ligger överst i `app.js` och är lätta att ändra.
