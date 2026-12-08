import fs from "node:fs";
import path from "node:path";
// Portable temp dir: under the project (works on this VM and on GitHub
// Actions runners). Vasa's version used an absolute /home/hatch path.
const TMP = path.resolve("tmp", "remotion-tmp");
fs.mkdirSync(TMP, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP = TMP;
import { bundle } from "@remotion/bundler";
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
console.log("SERVE_URL=" + serveUrl);
