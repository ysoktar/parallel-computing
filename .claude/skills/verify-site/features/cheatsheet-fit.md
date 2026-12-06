# Final cheat sheet A4 fit

`final-cheatsheet.html` is the printable two-sided sheet students take into the exam. Each side must fit one A4 page.

## Sub-features

- `sheet-front` front side height within A4.
- `sheet-back` back side height within A4.

## How to get to it (user POV)

- Sidebar → Final cheat sheet; buttons "Ön yüz/Front", "Arka yüz/Back" (`[data-copy-view]`).

## Driving it with drive.mjs

Preconditions: viewport 1000×1200 (set by the driver).

- Click `[data-copy-view="front"]` → `.copy-sheet-page[data-sheet="front"]` is 794 px wide with scrollHeight ≤ 1121.
- Same for `back`.
- `node .claude/skills/verify-site/scripts/drive.mjs cheatsheet-fit` and again with `--lang en`; English lines wrap differently.

## Gotchas

- 1122 or more means the printed page overflows onto a third sheet; shorten text rather than shrink fonts below the legibility tests.
- The sheet HTML is generated; edit the generator, not the HTML, when one exists in the working notes.
