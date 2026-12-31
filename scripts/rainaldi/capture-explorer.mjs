// Record the Explorer teaser and poster from the running 3D frame.
// Needs the local preview on 127.0.0.1:3080. From the repository root:
//   node scripts/rainaldi/capture-explorer.mjs [poster] [teaser]
// Browser time is stepped by hand, so every frame is rendered in full and the
// result does not depend on the speed of this machine.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const origin = process.env.PREVIEW_URL ?? "http://127.0.0.1:3080";
const web = "assets/3d-building/processed/floors/web";
const tmp = "assets/3d-building/processed/floors/teaser";
const revision = "orbit-4";
const jobs = process.argv.slice(2);
const wants = (job) => !jobs.length || jobs.includes(job);

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"],
});

async function open(width, height, scale) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: scale,
  });
  await page.route("**/__capture", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<body style="margin:0;background:#ece7db"><iframe style="border:0;width:100vw;height:100vh" src="/__rainaldi/frame.html?mode=orbit&rev=${revision}"></iframe><script>
        window.log=[];
        window.post=m=>document.querySelector("iframe").contentWindow.postMessage({channel:"rainaldi",mode:"orbit",revision:"${revision}",...m},location.origin);
        addEventListener("message",e=>{log.push(e.data.type);if(e.data.type==="listening")post({progress:1,compact:false})})
      </script>`,
    }),
  );
  await page.goto(origin + "/__capture");
  return page;
}
const seen = (page, type) =>
  page.waitForFunction((t) => window.log?.includes(t), type, {
    timeout: 60_000,
  });

if (wants("poster")) {
  const page = await open(1200, 900, 2);
  await seen(page, "ready");
  await page.waitForTimeout(800);
  await sharp(await page.screenshot())
    .webp({ quality: 84 })
    .toFile(join(web, "poster.webp"));
  await page.close();
  console.log("poster.webp");
}

if (wants("teaser")) {
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const page = await open(1280, 800, 1.25);
  await seen(page, "ready");
  await page.frames()[1].addStyleTag({ content: ".labels{display:none}" });
  // Fetch every asset first: the recorded move never waits for the network.
  await page.evaluate(() => post({ explore: { floor: "P2" } }));
  await seen(page, "focus");
  await page.evaluate(() => post({ explore: {} }));
  await page.waitForFunction(
    () => log.filter((type) => type === "focus").length === 2,
  );
  await page.waitForTimeout(500);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const fps = 24;
  const at = (seconds) => Math.round(seconds * fps);
  const cues = new Map([
    [at(0.7), { hover: "P1" }],
    [at(1.3), { hover: "P2" }],
    [at(2.2), { explore: { floor: "P2" } }],
    [at(5.6), { explore: { floor: "P2", unit: "B" } }],
    [at(8.1), { explore: { floor: "P2", unit: "B", room: "soggiorno" } }],
    [at(12.6), { explore: {} }],
  ]);
  const total = at(16.4);
  for (let i = 0; i < total; i++) {
    const cue = cues.get(i);
    if (cue) {
      await page.evaluate((message) => post(message), cue);
      await page.evaluate(() => null);
    }
    await page.clock.runFor(1000 / fps);
    await page.screenshot({
      path: join(tmp, String(i).padStart(4, "0") + ".jpg"),
      type: "jpeg",
      quality: 95,
    });
  }
  await page.close();
  const frames = ["-framerate", String(fps), "-i", join(tmp, "%04d.jpg")];
  for (const [name, args] of [
    [
      "teaser-av1.mp4",
      "-c:v libaom-av1 -crf 38 -b:v 0 -cpu-used 6 -row-mt 1 -threads 8 -g 96",
    ],
    ["teaser.mp4", "-c:v libx264 -preset slow -crf 26 -threads 8"],
  ])
    execFileSync("ffmpeg", [
      ...["-loglevel", "error", "-y"],
      ...frames,
      // The JPEG frames are full range: convert and say so, or colours shift.
      ...[
        "-vf",
        "scale=1280:-2:flags=lanczos:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p",
      ],
      ..."-color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709".split(
        " ",
      ),
      ...args.split(" "),
      ...["-movflags", "+faststart", join(web, name)],
    ]);
  await sharp(join(tmp, String(at(5.2)).padStart(4, "0") + ".jpg"))
    .webp({ quality: 84 })
    .toFile(join(web, "teaser.webp"));
  console.log("teaser", total, "frames");
}
await browser.close();
