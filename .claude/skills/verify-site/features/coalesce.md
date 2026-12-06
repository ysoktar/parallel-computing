# Coalescing lane widget

On `coalescing.html` (also `l6-memory-types.html`), a student picks a stride and an offset and sees which 32-byte segments the warp's 32 loads hit, how many bytes move, and the efficiency, with a sentence explaining the result.

## Sub-features

- `coal-stride` changing stride changes the segment count (1 → 4, 32 → 32).
- `coal-offset` an offset not divisible by 8 adds a fifth segment.
- `coal-pin` clicking a lane pins it and highlights its segment and slot.
- `coal-facts` the facts read `128 / <bytes>` and the summary sentence matches.

## How to get to it (user POV)

- Sidebar → Coalescing (TR "Coalescing", EN "Coalescing"), first interactive widget.
- Sidebar → 6.3 Memory types, "Dene:" widget.

## Driving it with drive.mjs

Preconditions: baseline.

- Open the page → widget with `.learning-lanes` visible; 4 `.learning-seg` cards.
- Select stride `32` (label `stride`) → 32 cards; a fact contains `128 / 1024`.
- Set stride `1`, offset `1` (label `offset`, commit with change) → 5 cards.
- Click lane 8 → it has `aria-pressed="true"`.
- `node .claude/skills/verify-site/scripts/drive.mjs coalesce` (add `--lang en` for the twin).

## Gotchas

- The placeholder `div[data-learning="coalesce-lanes"]` disappears after mount.
- Segment colours cycle through 8 tokens; more than 8 segments repeat colours by design.
