# Mock exam

`mock-exam.html` renders 12 graded questions with code blanks, grids and essays, and gives feedback on demand.

## Sub-features

- `mock-render` 12 `.mock-question` cards.
- `mock-check` filling a code blank and pressing check shows `.mock-feedback`.

## How to get to it (user POV)

- Sidebar → Mock exam.

## Driving it with drive.mjs

Preconditions: baseline.

- Count `.mock-question` → 12.
- In `[data-question="cuda-kernel"]`, fill the first `.mock-inline-input` with `blockIdx.x*blockDim.x+threadIdx.x`, click the second `.mock-actions` button → `.mock-feedback` visible.
- `node .claude/skills/verify-site/scripts/drive.mjs mock-exam`

## Gotchas

- Answers persist in `localStorage`; use a fresh context to see the empty state.
