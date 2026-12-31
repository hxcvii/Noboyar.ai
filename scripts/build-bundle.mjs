import fs from "node:fs";
const root = new URL("../", import.meta.url);
const html = fs.readFileSync(new URL("src/index.html", root), "utf8");
const fonts = fs.readFileSync(new URL("src/fonts.js", root), "utf8").replace(/^export /gm, "");
let worker = fs.readFileSync(new URL("src/worker.js", root), "utf8");
worker = worker
  .replace('import html from "./index.html";', "const html = " + JSON.stringify(html) + ";")
  .replace(/import \{[^}]+\} from "\.\/fonts\.js";/, fonts);
if (worker.includes("import ")) throw new Error("unresolved import left in bundle");
fs.writeFileSync(new URL("dist/worker.bundle.js", root), worker);
console.log("bundle bytes", worker.length);
