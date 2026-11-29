import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const baseline = process.argv.includes("--before");
const mode = baseline ? "immersive" : "editorial";
const base = "http://127.0.0.1:3080";
const out = "assets/3d-building/processed/home/v6/" + (baseline ? "before" : "after");
await mkdir(out, { recursive: true });
const browser = await chromium.launch({channel:"chrome", args:["--enable-unsafe-swiftshader"]});
const errors = [];
const measures = [];
const pages = ["/progetti","/studio","/servizi","/contatti","/clienti","/rassegna-stampa","/privacy","/note-legali","/competenze/sisma-emilia-2012","/admin"];
try {
 for (const [width,height] of [[1440,900],[375,812],[768,1024],[667,320],[1920,1080]]) {
  const context = await browser.newContext({viewport:{width,height}});
  const page = await context.newPage();
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
  await page.goto(base+"/?hero="+mode+"&heroDebug=1",{waitUntil:"domcontentloaded"});
  const hero = page.locator("[data-rainaldi]");
  await expect(hero).toHaveAttribute("data-rainaldi","ready",{timeout:45000});
  const readyMs = await page.evaluate(()=>performance.now());
  const state = page.frameLocator("iframe[title*=Rainaldi]").locator("canvas");
  const scroll = async p => page.evaluate(p=>{
    const r=document.querySelector("[data-rainaldi]").getBoundingClientRect();
    scrollTo({top:p===0?0:r.top+scrollY-80+p*(r.height-innerHeight+80),behavior:"instant"});
  },p);
  const points = [[0,2],[.2,6],[.4,10],[.6,15],[.82,18],[1,18]];
  for(const [p,count] of [...points,...points.toReversed()]){
   await scroll(p);
   await expect.poll(async()=>{
     const sample=JSON.parse(await state.getAttribute("data-rainaldi-frame"));
     return (p===0 ? sample.progress<.03 : Math.abs(sample.progress-p)<.003) && sample.groups.filter(g=>g.visible).length===count;
   }).toBe(true);
   if(p===0 || width===375 || width===1440){
    await page.waitForTimeout(400);
    await page.screenshot({caret:"initial",path:out+"/hero-"+width+"-"+Math.round(100*p)+".jpg"});
   }
  }
  const p95=await page.evaluate(async()=>{
   const r=document.querySelector("[data-rainaldi]").getBoundingClientRect();
   const times=[];
   for(let i=0;i<=80;i++){
    times.push(await new Promise(requestAnimationFrame));
    scrollTo({top:i/80*(r.height-innerHeight+80),behavior:"instant"});
   }
   return times.slice(1).map((v,i)=>v-times[i]).sort((a,b)=>a-b)[75];
  });
  measures.push({width,height,readyMs,p95});
  if(width===375 || width===1440){
   await page.locator("#home-in-evidenza").scrollIntoViewIfNeeded();
   await page.screenshot({caret:"initial",path:out+"/home-"+width+".jpg"});
   for(const path of pages){
    const response=await page.goto(base+path,{waitUntil:"domcontentloaded"});
    expect(response.status()).toBe(200);
    if(path==="/progetti" && width===1440){
      const links=await page.locator("main a[href^='/progetti/']").evaluateAll(list=>list.map(a=>a.pathname));
      pages.push(...new Set(links.filter(h=>h.includes("/categoria/"))),links.find(h=>!h.includes("/categoria/")));
    }
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(200);
    await page.screenshot({caret:"initial",path:out+"/"+path.slice(1).replaceAll("/","-")+"-"+width+".jpg"});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path).toBe(true);
   }
  }
  await context.close();
 }
} finally {
 await writeFile(out+"/metrics.json",JSON.stringify({measures,errors},null,2));
 await browser.close();
}
expect(errors).toEqual([]);
