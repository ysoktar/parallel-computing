// Turns the pages' ES modules into one classic script per page, for the downloadable ZIP: browsers refuse to load
// modules from file://, so without this the copy only worked through a local web server.
// Handles the module syntax this site uses: named imports (`import { a, b as c } from "./x.js"`), side-effect
// imports, `export function/const/let/class`, `export { a, b as c }` and import.meta.url. Anything else is an error.
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname, relative, sep, posix } from "node:path";

const strip = (spec) => spec.replace(/\?v=[^"']*$/, "");

function transform(src, id) {
  const deps = [], exportsMap = [];
  const resolve = (spec) => posix.normalize(posix.join(posix.dirname(id), strip(spec)));
  let code = src.replace(/\bimport\s*\{([\s\S]*?)\}\s*from\s*(["'])([^"']+)\2\s*;?/g, (_, names, q, spec) => {
    const dep = resolve(spec); deps.push(dep);
    const list = names.split(",").map((n) => n.trim()).filter(Boolean).map((n) => n.replace(/^([\w$]+)\s+as\s+([\w$]+)$/, "$1: $2"));
    return `const { ${list.join(", ")} } = __req(${JSON.stringify(dep)});`;
  });
  code = code.replace(/\bimport\s*(["'])([^"']+)\1\s*;?/g, (_, q, spec) => {
    const dep = resolve(spec); deps.push(dep);
    return `__req(${JSON.stringify(dep)});`;
  });
  code = code.replace(/\bexport\s+((?:async\s+)?function\*?|const|let|var|class)\s+([\w$]+)/g, (_, kind, name) => {
    exportsMap.push([name, name]);
    return `${kind} ${name}`;
  });
  code = code.replace(/\bexport\s*\{([^}]*)\}\s*;?/g, (_, names) => {
    for (const n of names.split(",").map((s) => s.trim()).filter(Boolean)) {
      const m = n.match(/^([\w$]+)(?:\s+as\s+([\w$]+))?$/);
      exportsMap.push([m[2] || m[1], m[1]]);
    }
    return "";
  });
  code = code.replace(/\bimport\.meta\.url\b/g, `new URL(${JSON.stringify(id)}, __PC_JS).href`);
  if (/\b(?:import|export)\b\s*[\w{*"']/.test(code.replace(/\/\/.*$/gm, "").replace(/(["'`])(?:\\.|(?!\1).)*\1/g, "")))
    throw new Error(`classic-bundle: unsupported module syntax left in ${id}`);
  const getters = exportsMap.map(([out, local]) => `get ${out}() { return ${local}; }`).join(", ");
  return { deps, code: `__def(${JSON.stringify(id)}, function () {\n${code}\nreturn { ${getters} };\n});` };
}

function bundle(jsDir, entries) {
  // Every module reachable from the entries, defined once; __req runs each on first use, in import order, like ESM.
  const seen = new Map();
  const stack = [...entries];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    const t = transform(readFileSync(join(jsDir, id), "utf8"), id);
    seen.set(id, t.code);
    stack.push(...t.deps);
  }
  return `"use strict";
(function () {
var __PC_JS = document.currentScript.src.replace(/[^/]*$/, "");
var defs = {}, done = {};
function __def(id, f) { defs[id] = f; }
function __req(id) {
  if (!(id in done)) { done[id] = null; done[id] = defs[id](); }
  if (done[id] === null) throw new Error("circular import: " + id);
  return done[id];
}
${[...seen.values()].join("\n")}
${entries.map((e) => `__req(${JSON.stringify(e)});`).join("\n")}
})();
`;
}

// Rewrites every page under `folder`: its module scripts become one deferred classic script in js/.
export function classicBundles(folder) {
  const jsDir = join(folder, "js");
  const made = new Map();
  (function walk(d) {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!f.endsWith(".html")) continue;
      let html = readFileSync(p, "utf8");
      const re = /<script type="module" src="((?:\.\.\/)*)js\/([^"?]+\.js)(?:\?[^"]*)?"><\/script>\n?/g;
      const entries = [...html.matchAll(re)].map((m) => m[2]);
      if (!entries.length) continue;
      const pre = [...html.matchAll(re)][0][1];
      const key = createHash("sha1").update(entries.join("|")).digest("hex").slice(0, 8);
      if (!made.has(key)) { writeFileSync(join(jsDir, `page-${key}.js`), bundle(jsDir, entries)); made.set(key, entries); }
      let first = true;
      html = html.replace(re, () => (first ? ((first = false), `<script defer src="${pre}js/page-${key}.js"></script>\n`) : ""));
      writeFileSync(p, html);
    }
  })(folder);
  return made.size;
}
