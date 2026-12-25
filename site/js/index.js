// Home page: part cards and the lecture list, built from the site map.
import { NAV } from "./layout.js";
import { h, $ } from "./lib/ui.js";
import { tx } from "./lib/i18n.js";

const parts = $("#parts");
for (const p of NAV.slice(1).filter((p) => !p.lecture)) {
  parts.append(h("div", { class: "card" },
    h("div", { class: "card-kicker" }, tx(p, "part") + (p.short ? ` · ${tx(p, "short")}` : "")),
    h("ol", {}, ...p.items.map((it) => h("li", {}, h("a", { href: `${it.id}.html` }, tx(it, "title")), h("div", { class: "small muted" }, tx(it, "desc")))))));
}

const lec = $("#lectures");
if (lec) for (const p of NAV.filter((p) => p.lecture)) {
  lec.append(h("li", { class: "lec-card" }, h("a", { class: "lec-card-title", href: `${p.items[0].id}.html` }, tx(p, "part")),
    h("ul", {}, ...p.items.map((it) => h("li", {}, h("a", { href: `${it.id}.html` }, h("span", { class: "lec-step-num" }, it.num), " ", tx(it, "title")))))));
}
