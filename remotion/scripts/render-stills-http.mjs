// Render stills against an already-bundled serveUrl served over HTTP on loopback.
// Usage: SERVE_URL=http://127.0.0.1:PORT node scripts/render-stills-http.mjs <outPrefix> <frames> [scale] [compId]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { renderStill, selectComposition } from "@remotion/renderer";
const [prefix, frames, scale = "0.5", compId = "GimliShort"] = process.argv.slice(2);
const serveUrl = process.env.SERVE_URL;
if (!serveUrl) throw new Error("SERVE_URL env required (http://127.0.0.1:PORT)");
let raw = process.env.CHROME_BIN || execSync(`find "${path.join(os.homedir(), ".cache", "remotion")}" node_modules/.remotion -name chrome-headless-shell -type f 2>/dev/null | head -1`, { encoding: "utf8" }).trim();
if (!raw) { execSync("npx remotion browser ensure", { stdio: "inherit" }); raw = execSync(`find "${path.join(os.homedir(), ".cache", "remotion")}" node_modules/.remotion -name chrome-headless-shell -type f | head -1`, { encoding: "utf8" }).trim(); }
fs.writeFileSync("/tmp/chrome-swiftshader.sh", `#!/bin/sh\nexec "${raw}" --enable-unsafe-swiftshader "$@"\n`);
fs.chmodSync("/tmp/chrome-swiftshader.sh", 0o755);
const browserExecutable = "/tmp/chrome-swiftshader.sh";
const chromiumOptions = { gl: "swangle" };
const composition = await selectComposition({ serveUrl, id: compId, browserExecutable, chromiumOptions });
console.log("composition", composition.id, composition.durationInFrames, "frames");
const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300)); };
fs.mkdirSync(path.dirname(prefix), { recursive: true });
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 88, scale: Number(scale),
    browserExecutable, chromiumOptions, timeoutInMilliseconds: 180000, onBrowserLog });
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
