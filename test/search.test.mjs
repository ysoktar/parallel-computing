// Site search: the generated index is current, every indexed section resolves to a real anchor, and ranking behaves.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build, OUT } from "../scripts/search/build.mjs";
import { rank, fold } from "../site/js/search.js";

test("site/js/search-index.js is up to date (run npm run search-index)", () => {
  assert.equal(readFileSync(OUT, "utf8"), build());
});

test("the index covers every page in both languages with the same sections count", () => {
  const window = {};
  new Function("window", readFileSync(OUT, "utf8"))(window);
  const { tr, en } = window.PC_SEARCH;
  assert.equal(tr.pages.length, en.pages.length);
  assert.ok(tr.pages.length >= 38);
  assert.equal(tr.entries.length, en.entries.length);
  for (const lang of [tr, en]) for (const [p, label, id] of lang.entries) assert.ok(label && id && lang.pages[p], `${label} ${id}`);
});

test("search folds Turkish letters and case, and ranks label matches first", () => {
  assert.equal(fold("ÖZET ve Sınama"), "ozet ve sinama");
  assert.equal(fold("İndeks"), "indeks");
  const items = [
    { kind: "section", label: "Bank conflict", context: "shared memory" },
    { kind: "page", label: "Shared memory ile tiling", context: "" },
    { kind: "term", label: "Warp", context: "32 thread" },
  ];
  assert.deepEqual(rank(items, "shared").map((x) => x.label), ["Shared memory ile tiling", "Bank conflict"]);
  assert.deepEqual(rank(items, "sHaReD   memory").map((x) => x.label)[0], "Shared memory ile tiling");
  assert.deepEqual(rank(items, "warp 32").map((x) => x.label), ["Warp"]);
  assert.deepEqual(rank(items, "   "), []);
  assert.deepEqual(rank(items, "texture"), []);
});
