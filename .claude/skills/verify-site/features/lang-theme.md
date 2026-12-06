# Header theme and language

Every page header has a theme button (Auto → Light → Dark) and a language link to the twin page.

## Sub-features

- `theme-cycle` clicking the theme button changes `html[data-theme]`.
- `lang-twin` the language link opens the same page in the other language.
- `theme-persist` the chosen theme is still applied on the twin page.

## How to get to it (user POV)

- Header, right side: button named "Renk teması" / "Colour theme"; link `a.lang-btn` ("EN"/"TR").

## Driving it with drive.mjs

Preconditions: fresh context (no stored theme).

- Click the theme button → `data-theme` goes from none to `light`.
- Click `a.lang-btn` → URL becomes `/en/l8-streams.html` (or back to TR); `data-theme` still `light`.
- `node .claude/skills/verify-site/scripts/drive.mjs lang-theme`

## Gotchas

- The theme is stored in `localStorage`; reuse of a browser context carries it over.
