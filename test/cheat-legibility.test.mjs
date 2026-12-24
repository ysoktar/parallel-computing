import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const src=p=>readFileSync(new URL("../site/"+p,import.meta.url),"utf8");

test("handcopy reference uses comfortably legible fonts at real A4 screen width",()=>{
 const css=src("css/style.css");
 assert.match(css,/\.copy-sheet-page\s*\{[^}]*font-size:\s*calc\(13px\s*\*\s*var\(--copy-zoom\)\)/s);
 assert.match(css,/\.copy-sheet-code\s*\{[^}]*font:\s*calc\(11\.8px\s*\*\s*var\(--copy-zoom\)\)/s);
});
