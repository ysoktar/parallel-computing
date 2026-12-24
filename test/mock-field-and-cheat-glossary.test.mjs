import {test} from "node:test";
import assert from "node:assert/strict";
import {suggestedAnswerWidth} from "../site/js/mock-field-width.js";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../site/"+p,import.meta.url),"utf8");

test("blank fields have readable defaults and grow for long CUDA expressions",()=>{
 assert.equal(suggestedAnswerWidth(""),22);
 assert.equal(suggestedAnswerWidth("row*W+col"),22);
 assert.ok(suggestedAnswerWidth("blockIdx.x*blockDim.x+threadIdx.x")>=37);
 assert.equal(suggestedAnswerWidth("x".repeat(100)),58);
});

test("exam fields can be dragged wider, expanded by touch, and remain keyboard-friendly",()=>{
 const js=read("js/mock-exam.js");
 const css=read("css/style.css");
 assert.match(js,/mock-inline-input/);
 assert.match(js,/h\("textarea"/);
 assert.match(js,/suggestedAnswerWidth/);
 assert.match(js,/mock-field-expand/);
 assert.match(js,/aria-expanded/);
 assert.match(js,/keydown/);
 assert.match(js,/localStorage/);
 assert.match(css,/\.mock-inline-input\s*\{[^}]*resize:\s*horizontal/s);
 assert.match(css,/\.mock-inline-input\.is-expanded/);
 assert.match(css,/\.mock-field-expand/);
});
