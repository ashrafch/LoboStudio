import { build } from "esbuild";
import { copyFile, rm } from "node:fs/promises";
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
await copyFile("home/frame.html", "dist/home/frame.html");
