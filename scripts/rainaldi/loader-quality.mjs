import {chromium,expect} from "@playwright/test";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import sharp from "sharp";
const label=process.argv.includes("--before")?"before":"after";
const out=join("assets/3d-building/processed/home/v72",label);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
const base=process.env.RAINALDI_QA_URL ?? "http://127.0.0.1:3080";
const stats=[];
const heroSelector="[data-mode=editorial]";
function instrumentation(){
  if(window!==top)return;
  const sample=window.rainaldiQa={ready:0,firstVisual:0,tasks:[],shifts:[],scroll:[]};
  new PerformanceObserver(l=>sample.tasks.push(...l.getEntries().map(e=>[e.startTime,e.duration]))).observe({type:"longtask",buffered:true});
  new PerformanceObserver(l=>sample.shifts.push(...l.getEntries().filter(e=>!e.hadRecentInput).map(e=>[e.startTime,e.value]))).observe({type:"layout-shift",buffered:true});
  addEventListener("message",e=>{
    if(e.data?.channel==="rainaldi" && e.data.type==="ready")sample.ready=performance.now();
  });
  addEventListener("scroll",()=>sample.scroll.push([performance.now(),scrollY]),{passive:true});
}
async function inspect(page){
  return page.locator(heroSelector).evaluate(el=>{
    const f=el.querySelector("iframe"), c=f?.contentDocument?.querySelector("canvas");
    const strip=el.querySelector("[data-scroll-preview]");
    const row=el.querySelector("[data-scroll-preview-rows]");
    return {
      t:performance.now(),
      state:el.dataset.rainaldi,
      scroll:scrollY,
      loader:el.querySelector("[data-architectural-loader]")?.textContent ?? null,
      poster:el.querySelector("picture img")?.currentSrc,
      strip:strip ? [getComputedStyle(strip).backgroundImage,+getComputedStyle(row).opacity]:null,
      frame:f ? Number(getComputedStyle(f).opacity):null,
      canvas:c ? [c.width,c.height,c.clientWidth,c.clientHeight]:null,
      dpr:devicePixelRatio,
      draw:c?.dataset.rainaldiFrame ? JSON.parse(c.dataset.rainaldiFrame):null
    };
  });
}
async function move(page,p){
  await page.locator(heroSelector).evaluate((el,p)=>{
    const r=el.getBoundingClientRect(),top=document.querySelector(".site-header").offsetHeight;
    scrollTo({top:r.top+scrollY-top+p*(r.height-innerHeight+top),behavior:"instant"});
  },p);
}
const screenshot=(page,name)=>page.screenshot({path:join(out,name+".png")});
const cases=[
  ["cold-immediate",1440,900],
  ["cold-wait",1440,900],
  ["warm-reload",1440,900],
  ["slow-glb",1440,900],
  ["mobile",375,812],
  ["landscape",667,320],
];
try{
 for(const [name,width,height] of cases){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:width===375?2:1,hasTouch:width<800});
  await context.addInitScript(instrumentation);
  const page=await context.newPage(), cdp=await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled",{cacheDisabled:name!=="warm-reload"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(e.type()==="error")errors.push(e.text())});
  const hero=page.locator(heroSelector), ready=()=>expect(hero).toHaveAttribute("data-rainaldi","ready",{timeout:55000});
  const gate=Promise.withResolvers();
  if(name==="slow-glb")await page.route("**/construction.glb",async route=>{await gate.promise;await route.continue()});
  const url=base+"/?heroDebug=1";
  await page.goto(url,{waitUntil:"commit"});
  if(name==="warm-reload"){await ready();await page.reload({waitUntil:"commit"})}
  await expect.poll(()=>hero.evaluate(el=>el.offsetHeight>innerHeight)).toBe(true);
  if(name==="cold-wait")await ready();
  if(name==="slow-glb")await move(page,.4);
  else await page.mouse.wheel(0,Math.round(height*.52));
  if(name==="slow-glb"){
    await expect(hero).toHaveAttribute("data-rainaldi","loading");
    if(label==="before"){
      const strip=hero.locator("[data-scroll-preview]");
      await strip.evaluate(async el=>{const img=new Image();img.src=getComputedStyle(el).backgroundImage.slice(5,-2);await img.decode()});
    }
    await screenshot(page,"slow-glb-intermediate");
  }
  const during=await inspect(page);
  gate.resolve();
  await ready();
  const first=await inspect(page);
  await screenshot(page,name+"-first");
  const settled=await inspect(page);
  const firstCrop=await sharp(await page.screenshot()).resize(160,100).removeAlpha().raw().toBuffer();
  await move(page,.82);
  await expect.poll(async()=> (await inspect(page)).draw?.groups.filter(g=>g.visible).length).toBe(18);
  await page.evaluate(y=>scrollTo({top:y,behavior:"instant"}),first.scroll);
  await expect.poll(async()=> (await inspect(page)).draw?.progress).toBe(first.draw?.progress);
  const later=await inspect(page);
  const laterCrop=await sharp(await page.screenshot()).resize(160,100).removeAlpha().raw().toBuffer();
  const rgb=firstCrop.reduce((s,v,i)=>s+Math.abs(v-laterCrop[i]),0)/firstCrop.length;
  const perf=await page.evaluate(()=>({
    ...window.rainaldiQa,
    resources:performance.getEntriesByType("resource").filter(e=>e.name.includes("/__rainaldi/")||e.name.includes("/brand/")).map(e=>[new URL(e.name).pathname,e.transferSize,e.responseEnd])
  }));
  const renderer=await page.locator(heroSelector+" iframe").contentFrame().locator("canvas").evaluate(()=>({
    origin:performance.timeOrigin-parent.performance.timeOrigin,
    marks:performance.getEntriesByType("mark").map(e=>[e.name,e.startTime])
  }));
  await screenshot(page,name+"-return");
  stats.push({name,width,height,errors,during,first,settled,later,rgb,renderer,perf});
  console.log(name,during.state,during.loader??during.strip,Math.round(perf.ready),first.canvas,later.canvas,rgb.toFixed(2));
  expect(errors).toEqual([]);
  await context.close();
 }
}finally{
 await writeFile(join(out,"quality.json"),JSON.stringify(stats,null,2));
 await browser.close();
}

