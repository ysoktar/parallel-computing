import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src=p=>readFileSync(new URL("../site/"+p,import.meta.url),"utf8");

test("the A4 cheat sheet is a complete hand-copyable two-sided reference in both languages",()=>{
 for(const file of ["final-cheatsheet.html","en/final-cheatsheet.html"]){
  const html=src(file);
  assert.match(html,/class="copy-sheet-page[^"]*"[^>]*data-sheet="front"/);
  assert.match(html,/class="copy-sheet-page[^"]*"[^>]*data-sheet="back"/);
  assert.equal((html.match(/data-copy-card="/g)||[]).length,15,file);
  assert.match(html,/(?:js|\.\.\/js)\/cheat-copy\.js/);
  for(const v of ["front","back","both"]) assert.match(html,new RegExp(`data-copy-view="${v}"`));
  for(const term of ["__syncthreads()","blockIdx.x*blockDim.x","__shfl_down_sync","cudaStreamCreate","cudaGetLastError"])
   assert.ok(html.includes(term),file+": "+term);
 }
});

test("copy page is legible and complete without JavaScript, with front/back switching on screen",()=>{
 const css=src("css/style.css"),js=src("js/cheat-copy.js");
 for(const name of [".copy-ready",".copy-sheet-page",".copy-sheet-grid",".copy-sheet-code",
  ".copy-sheet-controls","@media print"]) assert.ok(css.includes(name),name);
 assert.match(css,/210mm/);
 assert.match(css,/297mm/);
 assert.match(js,/aria-pressed/);
 assert.match(js,/data-copy-view/);
 assert.match(js,/data-copy-zoom/);
 assert.match(js,/localStorage/); // optional preference persistence, no server.
});
