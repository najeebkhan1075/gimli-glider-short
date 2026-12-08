// Local stills: bundle + serve loopback + renderStill (scale 0.5 default)
// Usage: node scripts/stills-local.mjs <outPrefix> <frames csv> [scale]
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import os from "node:os";
import { execSync } from "node:child_process";
const [prefix, frames, scale="0.5"] = process.argv.slice(2);
const { bundle } = await import("@remotion/bundler");
const bundleDir = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".jpg":"image/jpeg",".glb":"model/gltf-binary"};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split("?")[0]);const f=path.join(bundleDir,u==="/"? "index.html":u);
 if(!f.startsWith(bundleDir)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{"Content-Type":mime[path.extname(f)]||"application/octet-stream"});fs.createReadStream(f).pipe(res);});
await new Promise(r=>srv.listen(8947,"127.0.0.1",r));
const serveUrl="http://127.0.0.1:8947";
let raw=process.env.CHROME_BIN||execSync(`find "${path.join(os.homedir(),".cache","remotion")}" node_modules/.remotion -name chrome-headless-shell -type f 2>/dev/null | head -1`,{encoding:"utf8"}).trim();
if(!raw){execSync("npx remotion browser ensure",{stdio:"inherit"});raw=execSync(`find "${path.join(os.homedir(),".cache","remotion")}" node_modules/.remotion -name chrome-headless-shell -type f | head -1`,{encoding:"utf8"}).trim();}
fs.writeFileSync("/tmp/chrome-swiftshader.sh",`#!/bin/sh\nexec "${raw}" --enable-unsafe-swiftshader "$@"\n`);fs.chmodSync("/tmp/chrome-swiftshader.sh",0o755);
const {renderStill,selectComposition}=await import("@remotion/renderer");
const composition=await selectComposition({serveUrl,id:"GimliShort",browserExecutable:"/tmp/chrome-swiftshader.sh",chromiumOptions:{gl:"swangle"}});
console.log("composition",composition.id,composition.durationInFrames);
fs.mkdirSync(path.dirname(prefix),{recursive:true});
for(const f of frames.split(",").map(Number)){
 const t0=Date.now();
 await renderStill({composition,serveUrl,frame:f,output:`${prefix}${f}.jpg`,imageFormat:"jpeg",jpegQuality:88,scale:Number(scale),browserExecutable:"/tmp/chrome-swiftshader.sh",chromiumOptions:{gl:"swangle"},timeoutInMilliseconds:180000,onBrowserLog:l=>{if(l.type==="error")console.log("[error]",l.text.slice(0,300));}});
 console.log("still",f,((Date.now()-t0)/1000).toFixed(1)+"s");
}
srv.close();
