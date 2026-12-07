# Multiplikationskollen

Enkel webbapp för att öva multiplikationstabellerna. Ren HTML, CSS och JavaScript – inga ramverk, inget byggsteg.

## Kör

Öppna `index.html` i en webbläsare, eller slå på GitHub Pages (Settings → Pages → branch `master`, mapp `/`).

## Funktioner

- Välj tabell 1–12 eller "Blandat".
- **Öva**: oändligt många frågor, frågor du haft svårt för kommer oftare.
- **Gör prov**: 12 frågor (×1 till ×12 i slumpad ordning), med eller utan timer (30 s, 1 min, 2 min).
- **Öva svåra frågor**: 10 frågor bland de du oftast svarat fel på eller hoppat över.
- Svara genom att skriva (egen sifferknappsats) eller välja bland fyra alternativ.
- Topplista per tabell, och lista över de svåraste frågorna.
- Allt sparas lokalt i webbläsaren (localStorage).

## Poäng (prov)

| Händelse | Poäng |
|---|---|
| Rätt svar | +10 |
| Fel svar | 0 |
| Hoppa över | −5 |
| Klar innan tiden tagit slut | +1 per sekund kvar |

Lägsta resultat är 0. Reglerna ligger överst i `app.js` och är lätta att ändra.
