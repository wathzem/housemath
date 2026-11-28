// Builds the HouseFlip site into dist/index.html (one self-contained page).
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const res = await build({ entryPoints: ["src/lib/browser.ts"], bundle: true, format: "iife", globalName: "Deal", minify: true, target: "es2019", write: false });
const math = res.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const page = readFileSync("site/page.html", "utf8").replace("/*MATH*/", () => math);
mkdirSync("dist", { recursive: true });
writeFileSync("dist/artifact.html", page);
writeFileSync(
  "dist/index.html",
  `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n</head>\n<body>\n${page}\n</body>\n</html>\n`,
);
console.log("Built dist/index.html", (page.length / 1024).toFixed(1), "KB");
