// Build the static site into dist/ (a plain copy of site/: no dependencies, no bundling).
import { cpSync, rmSync, readdirSync, statSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, relative, sep } from "node:path";

const root = join(import.meta.dirname, "..");
const out = join(root, "dist");
rmSync(out, { recursive: true, force: true });
cpSync(join(root, "site"), out, { recursive: true });
// Cache busting: every deploy gets its own ?v=… on stylesheets, scripts and module imports, so browsers that cached an
// older copy (GitHub Pages serves with max-age=600) always load the new files instead of mixing old and new modules.
let version;
try { version = execSync("git rev-parse --short HEAD", { cwd: root }).toString().trim(); } catch { version = String(Date.now()); }
const tag = (url) => `${url}?v=${version}`;
(function bust(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) { bust(p); continue; }
    if (f.endsWith(".html")) {
      // App mode: every page links the manifest (installable) and sets the theme colour of the app window.
      const pre = relative(out, d) ? "../".repeat(relative(out, d).split(sep).length) : "";
      const t = readFileSync(p, "utf8").replace(/(src|href)="((?:\.\.\/)?(?:js|css)\/[^"?]+\.(?:js|css))"/g, (_, attr, url) => `${attr}="${tag(url)}"`)
        .replace("</head>", `<link rel="manifest" href="${pre}manifest.webmanifest">\n<meta name="theme-color" content="#4d7c0f">\n</head>`);
      writeFileSync(p, t);
    } else if (f.endsWith(".js")) {
      const t = readFileSync(p, "utf8").replace(/(from\s*|import\(\s*)(["'])(\.{1,2}\/[^"'?]+\.js)\2/g, (_, pre, q, url) => `${pre}${q}${tag(url)}${q}`);
      writeFileSync(p, t);
    }
  }
})(out);
console.log(`cache-busting version: ${version}`);
let files = 0, bytes = 0;
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f), s = statSync(p);
    if (s.isDirectory()) walk(p); else { files++; bytes += s.size; }
  }
})(out);
console.log(`dist/: ${files} files, ${(bytes / 1024).toFixed(0)} KB`);

// Offline app: the service worker pre-downloads every file of this deploy (scripts and styles under their ?v= URL, as
// the pages request them), and a new deploy gets a new cache name.
const all = [];
(function list(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) list(p); else all.push(relative(out, p).split(sep).join("/"));
  }
})(out);
const precache = all.filter((f) => f !== "sw.js").map((f) => (/^(?:en\/)?(?:js|css)\//.test(f) ? tag(f) : f));
const swPath = join(out, "sw.js");
writeFileSync(swPath, readFileSync(swPath, "utf8")
  .replace('const VERSION = "dev";', `const VERSION = ${JSON.stringify(version)};`)
  .replace("const FILES = [];", `const FILES = ${JSON.stringify(["./", ...precache])};`));
console.log(`service worker: ${precache.length} files precached`);

// Downloadable copy: the whole site in one ZIP, with start scripts that serve it locally (pages use ES modules, which
// browsers refuse to load from file://).
const stage = join(root, ".zip-stage"), folder = join(stage, "parallel-computing");
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage);
cpSync(out, folder, { recursive: true });
writeFileSync(join(folder, "start.sh"), `#!/bin/sh
# Serves the site at http://localhost:8455 and opens it. Stop with Ctrl+C.
cd "$(dirname "$0")"
URL=http://localhost:8455/index.html
( sleep 1; (xdg-open "$URL" || open "$URL") >/dev/null 2>&1 ) &
python3 -m http.server 8455 --bind 127.0.0.1 || python -m http.server 8455 --bind 127.0.0.1
`, { mode: 0o755 });
writeFileSync(join(folder, "start-windows.bat"), `@echo off\r
rem Serves the site at http://localhost:8455 and opens it. Close this window to stop.\r
cd /d "%~dp0"\r
start "" http://localhost:8455/index.html\r
python -m http.server 8455 --bind 127.0.0.1 || py -m http.server 8455 --bind 127.0.0.1\r
pause\r
`);
writeFileSync(join(folder, "README.txt"), `Paralel Hesaplama · BİL 455/533 (TR/EN)

TR: Windows'ta start-windows.bat, macOS/Linux'ta start.sh dosyasını çalıştırın (Python 3 gerekir:
https://www.python.org). Site tarayıcıda http://localhost:8455 adresinde açılır; internet gerekmez.
index.html'e çift tıklamak işe yaramaz: tarayıcılar sayfaların modüllerini file:// üzerinden yüklemez.

EN: Run start-windows.bat on Windows or start.sh on macOS/Linux (needs Python 3: https://www.python.org).
The site opens in your browser at http://localhost:8455; no internet needed. Double-clicking index.html does
not work: browsers will not load the pages' modules over file://.

Online: https://ysoktar.github.io/parallel-computing/
`);
try {
  execSync(`zip -qr -X ${JSON.stringify(join(out, "parallel-computing-site.zip"))} parallel-computing`, { cwd: stage });
  console.log(`zip: ${(statSync(join(out, "parallel-computing-site.zip")).size / 1024).toFixed(0)} KB`);
} catch (e) {
  console.warn("zip not created (is the zip command installed?)", e.message);
}
rmSync(stage, { recursive: true, force: true });
