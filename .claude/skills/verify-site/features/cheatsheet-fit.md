# A4 cheat sheet fit

`final-cheatsheet.html` is the printable two-sided sheet students take into the exam. Each side must fit one A4 page.

## Sub-features

- `sheet-front` front side height within A4.
- `sheet-back` back side height within A4.

## How to get to it (user POV)

- Sidebar → Practice and exam prep → A4 cheat sheet (CUDA); buttons "Ön yüz/Front", "Arka yüz/Back" (`[data-copy-view]`).

## Driving it with drive.mjs

Preconditions: viewport 1000×1200 (set by the driver).

- Click `[data-copy-view="front"]` → `.copy-sheet-page[data-sheet="front"]` is 794 px wide with scrollHeight ≤ 1121.
- Same for `back`.
- `node .claude/skills/verify-site/scripts/drive.mjs cheatsheet-fit` and again with `--lang en`; English lines wrap differently.

## Gotchas

- 1122 or more means the printed page overflows onto a third sheet; shorten text rather than shrink fonts below the legibility tests.
- The card grids are generated: edit `scripts/cheatsheet/cards.mjs`, run `npm run cheatsheet`, then this check. `npm test` fails if the HTML is out of date.
