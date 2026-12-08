// Resilient per-frame render (resilient_long_renders skill).
// Renders a frame range to individual JPEGs, one file per frame, as soon as
// each frame finishes — so a restart resumes from the last saved frame
// instead of redoing a whole chunk. Frames already on disk are NEVER
// re-rendered: only missing frames are rendered, in sub-batches of at most
// 10 frames, so a kill loses at most 10 frames of work.
// Usage: SERVE_URL=http://127.0.0.1:PORT node scripts/render-frames.mjs <framesDir> <frames "a-b"> [compId]
// Scale is fixed at 1.3333 (1440x2560), concurrency 1, jpeg quality default.
// CHROME_BIN: optional path to chrome-headless-shell; if unset, Remotion
// uses its own installed browser (GitHub Actions: `npx remotion browser ensure`).
// Progress is written to <framesDir>/progress.json after every sub-batch.
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { renderFrames, selectComposition } from "@remotion/renderer";

// Two modes:
// 1) args mode: SERVE_URL=... node render-frames.mjs <framesDir> <a-b> [compId]
// 2) env mode (GitHub workflow variant): CHUNK_START/CHUNK_END/SCALE set, no
//    args — bundle + serve locally, render, and also copy frames to
//    out/frames/%05d.jpeg for the stitch job.
const envMode = !process.argv[2] && process.env.CHUNK_START !== undefined;
let [framesDir, range, compId = "GimliShort"] = process.argv.slice(2);
if (envMode) {
  framesDir = "out/frames-raw";
  range = `${process.env.CHUNK_START}-${process.env.CHUNK_END}`;
}
if (!framesDir || !range) throw new Error("usage: render-frames.mjs <framesDir> <a-b> [compId]");
let serveUrl = process.env.SERVE_URL;
let httpServer = null;
if (!serveUrl) {
  const { bundle } = await import("@remotion/bundler");
  const bundleDir = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
  const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".woff": "font/woff", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".wav": "audio/wav" };
  httpServer = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split("?")[0]);
    const file = path.join(bundleDir, urlPath === "/" ? "index.html" : urlPath);
    if (!file.startsWith(bundleDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => httpServer.listen(8931, "127.0.0.1", r));
  serveUrl = "http://127.0.0.1:8931";
  console.log(`bundled+serving ${bundleDir} at ${serveUrl}`);
}
let rawBrowserExecutable = process.env.CHROME_BIN || undefined;
if (!rawBrowserExecutable) {
  const cacheDir = path.join(os.homedir(), ".cache", "remotion");
  const findChrome = () => {
    try {
      const out = execSync(`find "${cacheDir}" node_modules/.remotion -name chrome-headless-shell -type f 2>/dev/null | head -1`, { encoding: "utf8" }).trim();
      return out || undefined;
    } catch { return undefined; }
  };
  rawBrowserExecutable = findChrome();
  if (!rawBrowserExecutable) {
    execSync("npx remotion browser ensure", { stdio: "inherit" });
    rawBrowserExecutable = findChrome();
  }
  if (rawBrowserExecutable) console.log(`chrome: ${rawBrowserExecutable}`);
}
// Chrome 139+ blocks software WebGL without --enable-unsafe-swiftshader,
// and Remotion 4.0.340 ChromiumOptions has no `args` field to pass it.
// Wrap the Chrome binary so every launch gets the flag.
let browserExecutable = rawBrowserExecutable;
if (rawBrowserExecutable) {
  const wrapper = "/tmp/chrome-swiftshader.sh";
  fs.writeFileSync(wrapper, `#!/bin/sh\nexec "${rawBrowserExecutable.replace(/"/g, "")}" --enable-unsafe-swiftshader "$@"\n`);
  fs.chmodSync(wrapper, 0o755);
  browserExecutable = wrapper;
  console.log(`Chrome wrapped for SwiftShader: ${wrapper}`);
}
const [A, B] = range.split("-").map(Number);
const TOTAL = B - A + 1;
fs.mkdirSync(framesDir, { recursive: true });

const existing = new Set(
  fs.readdirSync(framesDir).filter((f) => /^element-\d+\.jpeg$/.test(f)).map((f) => Number(f.match(/(\d+)\.jpeg$/)[1])),
);
const missing = [];
for (let f = A; f <= B; f++) if (!existing.has(f)) missing.push(f);
console.log(`frames ${A}-${B}: ${TOTAL - missing.length}/${TOTAL} already on disk, ${missing.length} to render`);
const progressPath = path.join(framesDir, "progress.json");
const writeProgress = () => {
  const done = fs.readdirSync(framesDir).filter((f) => /^element-\d+\.jpeg$/.test(f)).length;
  fs.writeFileSync(progressPath, JSON.stringify({ range: [A, B], total: TOTAL, done, lastFrame: Math.max(A, ...[...existing]), updatedAt: new Date().toISOString() }, null, 1));
};
const finishEnvMode = () => {
  if (!envMode) return;
  fs.mkdirSync("out/frames", { recursive: true });
  let n = 0;
  for (let f = A; f <= B; f++) {
    // Remotion pads element-<N> to the width of the batch/range end
    // (e.g. element-094, element-0996) — accept any padding.
    const candidates = [0, 2, 3, 4, 5, 6].map((w) => path.join(framesDir, `element-${String(f).padStart(w, "0")}.jpeg`));
    const src = candidates.find((c) => fs.existsSync(c));
    if (!src) throw new Error(`missing frame ${f}`);
    fs.copyFileSync(src, path.join("out/frames", `${String(f).padStart(5, "0")}.jpeg`));
    n++;
  }
  console.log(`env mode: copied ${n} frames to out/frames/%05d.jpeg`);
};
if (missing.length === 0) { writeProgress(); finishEnvMode(); console.log("all frames already saved — nothing to render"); process.exit(0); }

const composition = await selectComposition({ serveUrl, id: compId, ...(browserExecutable ? { browserExecutable } : {}), chromiumOptions: { gl: "swangle" } });
const t0 = Date.now();
// Sub-batches of <=10 consecutive missing frames: a kill mid-batch loses
// at most that batch, never the whole range.
const batches = [];
let cur = [missing[0]];
for (const f of missing.slice(1)) {
  if (f === cur[cur.length - 1] + 1 && cur.length < 10) cur.push(f);
  else { batches.push(cur); cur = [f]; }
}
batches.push(cur);
for (const batch of batches) {
  const [a, b] = [batch[0], batch[batch.length - 1]];
  await renderFrames({
    composition, serveUrl, outputDir: framesDir, imageFormat: "jpeg",
    scale: Number(process.env.SCALE || 1.3333), concurrency: 1, frameRange: [a, b],
    timeoutInMilliseconds: 180000,
    ...(browserExecutable ? { browserExecutable } : {}),
    chromiumOptions: { gl: "swangle" },
    onFrameUpdate: (done, frame) => process.stdout.write(`\rframe ${frame} (${done}/${TOTAL} in range)`),
  });
  for (const f of batch) existing.add(f);
  writeProgress();
  console.log(`\nbatch ${a}-${b} saved (${existing.size}/${TOTAL} frames on disk)`);
}
const secs = (Date.now() - t0) / 1000;
console.log(`\nFRAMES done ${framesDir} range=${range} rendered=${missing.length} seconds=${secs.toFixed(1)} sec_per_frame=${(secs / Math.max(1, missing.length)).toFixed(2)}`);
finishEnvMode();
if (httpServer) httpServer.close();
