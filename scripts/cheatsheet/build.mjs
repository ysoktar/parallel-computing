// Writes the card grids of the final cheat sheet from cards.mjs.
//   node scripts/cheatsheet/build.mjs          rewrite both pages
//   node scripts/cheatsheet/build.mjs --check  exit 1 if a page is out of date
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FRONT, BACK } from "./cards.mjs";

const site = join(import.meta.dirname, "..", "..", "site");
export const PAGES = { tr: join(site, "final-cheatsheet.html"), en: join(site, "en", "final-cheatsheet.html") };
const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function cards(list, lang, start) {
  return list.map(({ wide, title, code, note }, i) => {
    const n = start + i;
    return `<section class="copy-sheet-card${wide ? " wide" : ""}" data-copy-card="${n}">\n` +
      `<h3>${n}. ${escape(title[lang])}</h3>\n<pre class="copy-sheet-code">${escape(code[lang])}</pre>\n` +
      (note[lang] ? `<p>${escape(note[lang])}</p>\n` : "") + "</section>";
  }).join("\n");
}

// Replaces the inside of the page's two <div class="copy-sheet-grid"> blocks, keeping everything else.
export function render(lang, page) {
  const bodies = [cards(FRONT, lang, 1), cards(BACK, lang, FRONT.length + 1)];
  let i = 0;
  const out = page.replace(/(<div class="copy-sheet-grid">\n)([\s\S]*?)(\n<\/div>\n<footer)/g, (_, open, __, close) => open + bodies[i++] + close);
  if (i !== 2) throw new Error(`expected 2 card grids, found ${i}`);
  return out;
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  const check = process.argv.includes("--check");
  let stale = 0;
  for (const [lang, path] of Object.entries(PAGES)) {
    const page = readFileSync(path, "utf8"), next = render(lang, page);
    if (page === next) continue;
    if (check) { console.error(`${path} is out of date: npm run cheatsheet`); stale++; }
    else { writeFileSync(path, next); console.log(`wrote ${path}`); }
  }
  if (stale) process.exitCode = 1;
}
