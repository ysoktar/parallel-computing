---
name: verify-site
description: Launch and drive the BİL 455/533 Parallel Computing study site (static HTML/JS, Turkish site/ and English site/en/) in real Chromium to prove a change works — widgets, the two-page final cheat sheet, header theme/language controls, the mock exam, and page health. Use after editing anything under site/ or scripts/, before merging, or when asked to check the site.
---

# Verify the study site

The product is a static site: `site/*.html` (Turkish) with twins in `site/en/`, plain ES modules in `site/js/`, one stylesheet. There is no backend; the optional "run code" box talks to an external runner and is out of scope. `npm test` (node:test, no browser) checks structure; this skill checks the rendered result.

## Launch

Serve the build exactly as GitHub Pages will (preferred), or the source tree for a quick look:

```bash
npm run build                       # writes dist/ (also checks bundles)
PORT=8123 node scripts/serve.mjs dist   # or: PORT=8123 node scripts/serve.mjs  (serves site/)
```

Run the server as a background task, not with `&` in a subshell. Ready when it prints `Serving … at http://localhost:8123/`. Pick another `PORT` if 8123 is taken; every helper reads `PORT`.

Playwright comes preinstalled globally. ES modules ignore `NODE_PATH`, so link it once (node_modules is gitignored):

```bash
mkdir -p node_modules && ln -sfn "$(npm root -g)/playwright" node_modules/playwright
```

## Doctor

```bash
PORT=8123 .claude/skills/verify-site/scripts/doctor.sh
```

Read-only. Passes only if the port answers 200, the served `index.html` is byte-identical to this checkout's `site/` or `dist/` copy (so you are not driving someone else's server or a stale build), and Playwright resolves. Run it first, and again whenever a result looks odd. After editing `site/`, rebuild before trusting a `dist` server.

## Drive

```bash
PORT=8123 node .claude/skills/verify-site/scripts/drive.mjs <feature> [--lang en]
```

Features (details and selectors in [features/](features/README.md)): `coalesce`, `cheatsheet-fit`, `lang-theme`, `mock-exam`, `page-health`. Each prints `PASS`/`FAIL` lines and exits non-zero on any failure, including any page or console error.

Whole-site sweep (all pages × TR/EN × 1440/390 px, full-page screenshots, hover/click on the first widget):

```bash
AUDIT_BASE_URL=http://127.0.0.1:8123 AUDIT_OUT=.verify-evidence/audit node scripts/visual-audit.mjs
```

It fails on HTTP errors, script or console errors, and any horizontal scroll. `AUDIT_PAGES=a.html,b.html` narrows it.

## Evidence

- Driver output goes to `$EVIDENCE` (default `.verify-evidence/<timestamp>/`, gitignored): one `<feature>-<lang>.log` with every PASS/FAIL line and before/after PNGs of the element acted on.
- Prove through the user path: select controls by their accessible label, click real buttons, read rendered text. Do not call widget functions or set state from `page.evaluate`.
- A cheat-sheet change is proven only by `cheatsheet-fit` in both languages: each side must be 794 px wide with scrollHeight ≤ 1121 (two A4 pages when printed).
- Look at the PNGs: a PASS proves the numbers, the picture proves it is readable.

## Cleanup

Stop the server task you started (by its task/PID, never `pkill node`). Leave `.verify-evidence/` in place: it is the proof. `node_modules/playwright` is a harmless gitignored symlink.

## Gotchas

- `data-learning="…"` placeholders are replaced by `.learning-widget` on mount; select the mounted widget (for example by a child class), not the placeholder.
- Number inputs in widgets commit on `change`, not `input`: `fill()` then `dispatchEvent("change")`.
- Element screenshots can show the sticky site header over the widget's top edge; that is a capture artefact, not a layout bug.
- Turkish and English pages must stay in parity (`npm test` checks headings, quizzes, widgets); verify both languages when a widget's text changes.
