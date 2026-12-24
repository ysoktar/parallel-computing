// Offline copy and downloadable ZIP: the service worker precaches every file of the deploy (including the en/ folder
// URL), and the ZIP's pages run from file:// because their modules are bundled into classic scripts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync, mkdtempSync, cpSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import vm from "node:vm";
import { classicBundles } from "../scripts/classic-bundle.mjs";

const root = join(import.meta.dirname, "..");
const files = (d, base = d) => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? files(p, base) : [relative(base, p).split(sep).join("/")];
});

test("the service worker template has the placeholders the build fills in", () => {
  const sw = readFileSync(join(root, "site", "sw.js"), "utf8");
  assert.match(sw, /^const VERSION = "dev";$/m);
  assert.match(sw, /^const FILES = \[\];$/m);
  // a folder URL such as en/ must fall back to its index.html when offline
  assert.match(sw, /index\.html/);
});

test("the build precaches every file, the en/ folder URL and a ZIP", () => {
  execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { cwd: root, stdio: "pipe" });
  const dist = join(root, "dist");
  const sw = readFileSync(join(dist, "sw.js"), "utf8");
  assert.doesNotMatch(sw, /const VERSION = "dev"/, "VERSION was not filled in");
  const list = JSON.parse(sw.match(/const FILES = (\[.*?\]);/)[1]);
  assert.ok(list.includes("./") && list.includes("en/"), "the site root and en/ must be precached");
  const cached = new Set(list.map((f) => f.replace(/\?v=.*$/, "")));
  for (const f of files(dist)) {
    if (f === "sw.js" || f === "404.html" || f.endsWith(".zip")) continue;   // 404.html is for GitHub Pages only
    assert.ok(cached.has(f), `not precached: ${f}`);
  }
  for (const f of cached) if (!f.endsWith("/")) assert.ok(existsSync(join(dist, f)), `precached but missing: ${f}`);
  assert.ok(existsSync(join(dist, "parallel-computing-site.zip")), "the ZIP was not built");
  assert.match(readFileSync(join(dist, "404.html"), "utf8"), /"final-calc": "calculations"/, "the not-found page forwards renamed pages");
});

test("ZIP pages use classic bundles that compile and contain no module syntax", () => {
  const tmp = mkdtempSync(join(tmpdir(), "pc-zip-"));
  try {
    cpSync(join(root, "site"), tmp, { recursive: true });
    assert.ok(classicBundles(tmp) > 0);
    for (const f of files(tmp).filter((f) => f.endsWith(".html"))) {
      const html = readFileSync(join(tmp, f), "utf8");
      assert.doesNotMatch(html, /<script type="module"/, `${f} still loads a module`);
    }
    const bundles = files(join(tmp, "js")).filter((f) => /^page-[0-9a-f]+\.js$/.test(f));
    assert.ok(bundles.length > 0);
    for (const b of bundles) {
      const src = readFileSync(join(tmp, "js", b), "utf8");
      assert.doesNotThrow(() => new vm.Script(src, { filename: b }), `${b} does not compile`);
      assert.doesNotMatch(src, /^\s*(?:import|export)\s[\w{*]/m, `${b} still contains module syntax`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
