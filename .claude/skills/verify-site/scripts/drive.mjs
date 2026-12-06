#!/usr/bin/env node
// Drive one mapped feature in real Chromium and write evidence.
//   node .claude/skills/verify-site/scripts/drive.mjs <feature> [--lang tr|en]
// Features: coalesce, cheatsheet-fit, lang-theme, mock-exam, page-health
// Env: PORT (default 8123), EVIDENCE (default .verify-evidence/<timestamp>)
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const [feature, ...rest] = process.argv.slice(2);
const lang = rest.includes("--lang") && rest[rest.indexOf("--lang") + 1] === "en" ? "en" : "tr";
const base = `http://127.0.0.1:${process.env.PORT || 8123}/${lang === "en" ? "en/" : ""}`;
const out = process.env.EVIDENCE || join(".verify-evidence", new Date().toISOString().replace(/[:.]/g, "-"));
await mkdir(out, { recursive: true });

const log = [];
const check = (ok, what) => { log.push(`${ok ? "PASS" : "FAIL"} ${what}`); if (!ok) process.exitCode = 1; };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
const shot = (name, target = page) => target.screenshot({ path: join(out, `${feature}-${lang}-${name}.png`) });

const features = {
  // Coalescing lane widget on coalescing.html: stride changes the segment count and the efficiency fact.
  async coalesce() {
    await page.goto(base + "coalescing.html", { waitUntil: "networkidle" });
    // The mount replaces <div data-learning="coalesce-lanes"> with a .learning-widget.
    const w = page.locator(".learning-widget", { has: page.locator(".learning-lanes") });
    await w.scrollIntoViewIfNeeded();
    const segs = () => w.locator(".learning-seg").count();
    check(await segs() === 4, `stride 1 offset 0 shows 4 segments (got ${await segs()})`);
    await shot("stride1", w);
    await w.getByLabel("stride", { exact: true }).selectOption("32");
    check(await segs() === 32, `stride 32 shows 32 segments (got ${await segs()})`);
    const facts = await w.locator(".learning-fact").allInnerTexts();
    check(facts.some((f) => /128 \/ 1024/.test(f)), "efficiency fact reads 128 / 1024");
    await shot("stride32", w);
    await w.getByLabel("stride", { exact: true }).selectOption("1");
    await w.getByLabel("offset", { exact: true }).fill("1");
    await w.getByLabel("offset", { exact: true }).dispatchEvent("change");
    check(await segs() === 5, `offset 1 crosses a boundary: 5 segments (got ${await segs()})`);
    await w.locator(".learning-lane").nth(8).click();
    check(await w.locator(".learning-lane").nth(8).getAttribute("aria-pressed") === "true", "clicking lane 8 pins it");
    await shot("offset1-lane8", w);
  },
  // Final cheat sheet must stay exactly two A4 pages (scrollHeight <= 1121 at 794 px width).
  async "cheatsheet-fit"() {
    await page.setViewportSize({ width: 1000, height: 1200 });
    await page.goto(base + "final-cheatsheet.html", { waitUntil: "networkidle" });
    for (const side of ["front", "back"]) {
      await page.click(`[data-copy-view="${side}"]`);
      const el = page.locator(`.copy-sheet-page[data-sheet="${side}"]`);
      const [w, h] = await el.evaluate((e) => [Math.round(e.getBoundingClientRect().width), e.scrollHeight]);
      check(w === 794 && h <= 1121, `${side}: ${w} x ${h} fits A4 (794 x <=1121)`);
      await shot(side, el);
    }
  },
  // Header controls: theme button cycles data-theme, language link opens the twin page.
  async "lang-theme"() {
    await page.goto(base + "l8-streams.html", { waitUntil: "networkidle" });
    const theme = page.getByRole("button", { name: lang === "en" ? "Colour theme" : "Renk teması" });
    const before = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    await theme.click();
    const after = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    check(before !== after, `theme button changes data-theme (${before} -> ${after})`);
    await shot("theme");
    await page.locator("a.lang-btn").click();
    await page.waitForLoadState("networkidle");
    const twin = lang === "en" ? /\/l8-streams\.html$/ : /\/en\/l8-streams\.html$/;
    check(twin.test(page.url()) && !/\/en\/en\//.test(page.url()), `language link opens the twin page (${page.url()})`);
    check(await page.evaluate(() => document.documentElement.getAttribute("data-theme")) === after, `theme survives the language switch (${after})`);
    await shot("twin");
  },
  // Mock exam: 12 questions render, a correct code blank gets feedback.
  async "mock-exam"() {
    await page.goto(base + "mock-exam.html", { waitUntil: "networkidle" });
    const n = await page.locator(".mock-question").count();
    check(n === 12, `12 questions render (got ${n})`);
    const q = page.locator('[data-question="cuda-kernel"]');
    await q.locator(".mock-inline-input").first().fill("blockIdx.x*blockDim.x+threadIdx.x");
    await q.locator(".mock-actions button").nth(1).click();
    check(await q.locator(".mock-feedback").isVisible(), "checking a blank shows feedback");
    await shot("kernel-question", q);
  },
  // Every page: HTTP 200, no script/console error, no horizontal scroll at 390 px.
  async "page-health"() {
    const { readdirSync } = await import("node:fs");
    await page.setViewportSize({ width: 390, height: 844 });
    for (const f of readdirSync("site").filter((x) => x.endsWith(".html")).sort()) {
      errors.length = 0;
      const r = await page.goto(base + f, { waitUntil: "networkidle" });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(r.status() === 200 && over <= 0 && errors.length === 0, `${f}: status ${r.status()}, hscroll ${over}, errors ${errors.length}`);
    }
  },
};

if (!features[feature]) { console.error(`unknown feature '${feature}'. One of: ${Object.keys(features).join(", ")}`); process.exit(2); }
try { await features[feature](); } catch (e) { check(false, `driver threw: ${e.message}`); }
if (feature !== "page-health") check(errors.length === 0, `no page or console errors ${errors.length ? JSON.stringify(errors.slice(0, 3)) : ""}`);
await browser.close();
await writeFile(join(out, `${feature}-${lang}.log`), log.join("\n") + "\n");
console.log(log.join("\n") + `\nevidence: ${out}`);
