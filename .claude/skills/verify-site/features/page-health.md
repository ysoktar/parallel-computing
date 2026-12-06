# Page health

Every page in `site/` loads with HTTP 200, no script or console errors, and no horizontal scroll on a 390 px phone.

## Sub-features

- `health-phone` all pages at 390×844 via `drive.mjs page-health`.
- `health-sweep` all pages × TR/EN × 1440/390 with screenshots via `scripts/visual-audit.mjs`.

## How to get to it (user POV)

- Any page from the sidebar, in either language.

## Driving it with drive.mjs

Preconditions: baseline.

- `node .claude/skills/verify-site/scripts/drive.mjs page-health` (add `--lang en`) → one PASS line per page.
- Full sweep: `AUDIT_BASE_URL=http://127.0.0.1:$PORT AUDIT_OUT=.verify-evidence/audit node scripts/visual-audit.mjs` → `report.json` with `failedPages: 0`.

## Gotchas

- The sweep takes a few minutes (172 page loads); narrow with `AUDIT_PAGES`.
