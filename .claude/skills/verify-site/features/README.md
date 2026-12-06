# Study site verification map

Maintained source for verifying what a student sees on the site. Read this index, then use the matching feature file.

## Baseline preconditions

- A server started by this run on `PORT` serving `dist/` (after `npm run build`) or `site/`; `doctor.sh` passes.
- Fresh browser context (no stored theme), viewport 1280×900 unless the feature says otherwise.
- Turkish pages live at `/<page>.html`, English twins at `/en/<page>.html`.

## Driving conventions

- Use `drive.mjs <feature> [--lang en]`; every step pairs a user action with an observable result.
- Prefer accessible names (`getByLabel`, `getByRole`) and the `data-*` hooks named here over DOM position.
- Any page or console error fails the run.

## Proof and skip reporting

- Keep the log and PNGs from `$EVIDENCE` for every feature you claim.
- A feature checked in one language only is reported as such; do not claim the other.

## Features

- [Coalescing lane widget](./coalesce.md): stride/offset controls change segments, efficiency and lane pinning.
- [Final cheat sheet A4 fit](./cheatsheet-fit.md): both printed sides stay within one A4 page each.
- [Header theme and language](./lang-theme.md): theme cycles and survives the switch to the twin page.
- [Mock exam](./mock-exam.md): questions render and checking an answer shows feedback.
- [Page health](./page-health.md): every page loads clean at phone width.
