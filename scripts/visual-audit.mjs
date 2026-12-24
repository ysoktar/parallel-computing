// Free Playwright/Chromium screenshot audit, run against the built static site.
// npm run build && npm install --no-save playwright && npx playwright install chromium
// npm start? Serve dist separately, then: node scripts/visual-audit.mjs
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const base=process.env.AUDIT_BASE_URL || "http://127.0.0.1:8000";
const out=process.env.AUDIT_OUT || "visual-audit";
// Every page the site ships; AUDIT_PAGES=a.html,b.html narrows a run.
const sitePages=process.env.AUDIT_PAGES?.split(",")
  ?? readdirSync(join(import.meta.dirname,"..","site")).filter(f=>f.endsWith(".html")).sort();
const sizes=[{name:"desktop",width:1440,height:900},{name:"mobile",width:390,height:844}];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const results=[];
let errors=0;
try {
 for(const locale of ["","en/"]){
  for(const file of sitePages) {
   for(const size of sizes) {
    const page=await browser.newPage({viewport:{width:size.width,height:size.height},deviceScaleFactor:1,
      reducedMotion:"reduce",colorScheme:"light"});
    const entry={page:locale+file,viewport:size.name,width:size.width,
      scriptErrors:[],consoleErrors:[],status:0,widgets:0,overflowPixels:0};
    page.on("pageerror",e=>entry.scriptErrors.push(e.message));
    page.on("console",e=>{if(e.type()==="error")entry.consoleErrors.push(e.text());});
    const url=base+"/"+locale+file;
    try{
      const response=await page.goto(url,{waitUntil:"networkidle",timeout:45000});
      entry.status=response?.status()??0;
      await page.locator(".learning-widget").first().waitFor({state:"visible",timeout:2000}).catch(()=>{});
      entry.widgets=await page.locator(".learning-widget").count();
      entry.overflowPixels=await page.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-window.innerWidth));
      const name=locale.replace("/","-")||"tr-";
      const prefix=`${name}${file.replace(".html","")}-${size.name}`;
      const path=join(out,prefix+".png");
      await page.screenshot({path,fullPage:true,animations:"disabled"});
      entry.screenshot=path;
      if(file==="mock-exam.html"){
        const questionCount=await page.locator(".mock-question").count();
        entry.mockQuestions=questionCount;
        if(questionCount!==12)entry.scriptErrors.push("Mock exam must render 12 questions, got "+questionCount);
        const first=page.locator('[data-question="cuda-kernel"]');
        const input=first.locator(".mock-inline-input").first();
        if(await input.count()){
          await input.fill("blockIdx.x*blockDim.x+threadIdx.x");
          await first.locator(".mock-actions button").nth(1).click();
          const shown=await first.locator(".mock-feedback").isVisible();
          if(!shown)entry.scriptErrors.push("Checking a code blank did not show feedback");
        }
        const tracing=page.locator('[data-question="trace-single"]');
        const cell=tracing.locator('.mock-grid-cell[aria-label*="1"][aria-label*="6"]').first();
        if(await cell.count()){
          await cell.click();
          if(await cell.getAttribute("aria-pressed")!=="true")
            entry.scriptErrors.push("Click did not pin a marked grid cell");
          await tracing.locator(".mock-actions button").nth(1).click();
          if(!await tracing.locator(".mock-feedback").isVisible())
            entry.scriptErrors.push("Grid scoring feedback was not displayed");
          await tracing.screenshot({path:join(out,prefix+"-trace-question.png"),animations:"disabled"});
        }
      }
      if(file==="final-cheatsheet.html"){
        // Inspect each actual filled side, not only the default visible side.
        const front=page.locator('.copy-sheet-page[data-sheet="front"]');
        const back=page.locator('.copy-sheet-page[data-sheet="back"]');
        entry.sheetCards=await page.locator("[data-copy-card]").count();
        if(entry.sheetCards!==15)entry.scriptErrors.push("Expected 15 filled cheat-sheet sections");
        await page.locator('[data-copy-view="front"]').click();
        await front.screenshot({path:join(out,prefix+"-copy-front.png"),animations:"disabled"});
        const frontDims=await front.evaluate(el=>{
          const rect=el.getBoundingClientRect();
          return {width:rect.width,height:rect.height,scrollHeight:el.scrollHeight};
        });
        entry.frontSheetRatio=Number((frontDims.height/frontDims.width).toFixed(3));
        if(size.name==="desktop" && entry.frontSheetRatio > 1.48)
          entry.scriptErrors.push("Front A4 page too tall: ratio "+entry.frontSheetRatio);
        if(size.name==="desktop" && frontDims.scrollHeight>frontDims.height+2)
          entry.scriptErrors.push("Front A4 content exceeds page height");
        await page.locator('[data-copy-view="back"]').click();
        await back.screenshot({path:join(out,prefix+"-copy-back.png"),animations:"disabled"});
        const dims=await back.evaluate(el=>{
          const rect=el.getBoundingClientRect();
          return {width:rect.width,height:rect.height,scrollHeight:el.scrollHeight};
        });
        entry.sheetRatio=Number((dims.height/dims.width).toFixed(3));
        if(size.name==="desktop" && entry.sheetRatio > 1.48)
          entry.scriptErrors.push("A4 page too tall: ratio "+entry.sheetRatio);
        if(size.name==="desktop" && dims.scrollHeight>dims.height+2)
          entry.scriptErrors.push("A4 content exceeds page height");
        entry.sheetBodyOverflow=Math.max(0,Math.ceil(dims.scrollHeight-dims.height));
        await page.locator('[data-copy-view="both"]').click();
      }
      if(entry.widgets){
        const widget=page.locator(".learning-widget").first();
        await widget.scrollIntoViewIfNeeded();
        const cell=widget.locator(".learning-cell").first();
        const code=widget.locator(".learning-code-line").first();
        if(await cell.count()) {
          await cell.hover({timeout:5000});
          entry.hoverLit=await widget.locator(".learning-code-line.is-lit").count();
          await cell.click({timeout:5000});
          entry.pinned=await cell.getAttribute("aria-pressed");
          await code.hover({timeout:5000});
          entry.codeHoverHits=await widget.locator(".learning-cell.is-row,.learning-cell.is-col,.learning-cell.is-active").count();
        }
        await widget.screenshot({path:join(out,prefix+"-widget.png"),animations:"disabled"});
      }
    } catch(e){entry.scriptErrors.push("Audit action: "+e.message);}
    if(entry.overflowPixels>0)entry.scriptErrors.push("Horizontal scroll: "+entry.overflowPixels+"px");
    if(entry.scriptErrors.length || entry.consoleErrors.length || entry.status!==200) errors++;
    results.push(entry);
    console.log(JSON.stringify({page:entry.page,viewport:entry.viewport,status:entry.status,
      widgets:entry.widgets,overflow:entry.overflowPixels,errors:[...entry.scriptErrors,...entry.consoleErrors].slice(0,2)}));
    await page.close();
   }
  }
 }
} finally {await browser.close();}
await writeFile(join(out,"report.json"),JSON.stringify({generatedAt:new Date().toISOString(),base,
  failedPages:errors,results},null,2));
if(errors)process.exitCode=1;
