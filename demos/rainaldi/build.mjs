import { build } from "esbuild";
import { createHash } from "node:crypto";
import { copyFile, readFile, rm, writeFile } from "node:fs/promises";
await build({
  entryPoints: ["src.tsx"],
  bundle: true,
  minify: true,
  outfile: "dist/viewer.js",
  define: { "process.env.NODE_ENV": '"production"' },
});
await copyFile("index.html", "dist/index.html");
// Only generated cinematic bundles belong to this directory.
await rm(new URL("./dist/cinematic/", import.meta.url), {
  recursive: true,
  force: true,
});
await build({
  entryPoints: ["cinematic/main.tsx"],
  outdir: "dist/cinematic",
  format: "esm",
  splitting: true,
  assetNames: "fonts/[name]",
  bundle: true,
  minify: true,
  loader: { ".woff2": "file" },
  define: { "process.env.NODE_ENV": '"production"' },
});
await copyFile("cinematic/index.html", "dist/cinematic/index.html");
await build({
  entryPoints: ["home/frame.tsx"],
  outfile: "dist/home/frame.js",
  bundle: true,
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
});
const frameScript = await readFile("dist/home/frame.js");
const frameHash = createHash("sha256")
  .update(frameScript)
  .digest("hex")
  .slice(0, 16);
const frameHtml = await readFile("home/frame.html", "utf8");
await writeFile(
  "dist/home/frame.html",
  frameHtml.replace("./frame.js", "./frame.js?v=" + frameHash),
);
