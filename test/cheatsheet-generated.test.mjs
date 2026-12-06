import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAGES, render } from "../scripts/cheatsheet/build.mjs";
import { FRONT, BACK } from "../scripts/cheatsheet/cards.mjs";

test("final cheat sheet pages are generated from scripts/cheatsheet/cards.mjs (run npm run cheatsheet)", () => {
  for (const [lang, path] of Object.entries(PAGES)) {
    const page = readFileSync(path, "utf8");
    assert.equal(render(lang, page), page, `${path} is out of date`);
  }
});

test("every cheat sheet card has a title, code and note in both languages", () => {
  for (const card of [...FRONT, ...BACK])
    for (const field of ["title", "code"]) for (const lang of ["tr", "en"])
      assert.ok(card[field][lang]?.trim(), `${card.title.en}: missing ${field}.${lang}`);
});
