import fs from "node:fs";
import { spawnSync } from "node:child_process";

// Standalone preview worker for the 10 design variants gallery.
const NS = "2392c20b65634a6480f435338aa3e160";
const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const fonts = fs.readFileSync(new URL("../src/fonts.js", import.meta.url), "utf8").replace(/^export /gm, "");
const bundle = `
const html = ${JSON.stringify(html)};
${fonts}
const __b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const FONTS = {
  "/assets/Ravi-Regular.woff2": __b64(fontRegularB64),
  "/assets/Ravi-Bold.woff2": __b64(fontBoldB64),
  "/assets/Ravi-ExtraBlack.woff2": __b64(fontExtraBlackB64),
};
export default { async fetch(request) {
  const url = new URL(request.url);
  if (FONTS[url.pathname]) return new Response(FONTS[url.pathname],
    { headers: { "content-type": "font/woff2", "cache-control": "public, max-age=31536000, immutable" } });
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
} };`;
const bundleB64 = Buffer.from(bundle).toString("base64");
const CHUNK = 60000;
const chunks = [];
for (let i = 0; i < bundleB64.length; i += CHUNK) chunks.push(bundleB64.slice(i, i + CHUNK));

function exec(code) {
  const r = spawnSync("/opt/hatch/bin/cloudflare",
    ["execute", "--arguments-json", JSON.stringify({ code })],
    { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
  if (r.status !== 0) { console.error(r.stdout?.slice(0, 2000), r.stderr?.slice(0, 2000)); process.exit(1); }
  return r.stdout;
}
for (let i = 0; i < chunks.length; i++) {
  exec(`async () => { await cloudflare.request({method:"PUT",
    path:\`/accounts/\${accountId}/storage/kv/namespaces/${NS}/values/staging:variants:${i}\`,
    body:"${chunks[i]}", contentType:"text/plain"}); return "ok"; }`);
  console.log("staged", i + 1, "/", chunks.length);
}
console.log(exec(`async () => {
  let b64 = "";
  for (let i = 0; i < ${chunks.length}; i++) {
    const v = await cloudflare.request({method:"GET",
      path:\`/accounts/\${accountId}/storage/kv/namespaces/${NS}/values/staging:variants:\${i}\`});
    b64 += typeof v === "string" ? v : v.result;
  }
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const metadata = { main_module:"worker.js", compatibility_date:"2026-12-01" };
  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], {type:"application/json"}));
  form.append("worker.js", new Blob([bytes], {type:"application/javascript+module"}), "worker.js");
  const put = await cloudflare.request({method:"PUT",
    path:\`/accounts/\${accountId}/workers/scripts/hxcvii-variants\`, body:form});
  await cloudflare.request({method:"POST",
    path:\`/accounts/\${accountId}/workers/scripts/hxcvii-variants/subdomain\`,
    body:{enabled:true, previews_enabled:false}});
  for (let i = 0; i < ${chunks.length}; i++)
    await cloudflare.request({method:"DELETE",
      path:\`/accounts/\${accountId}/storage/kv/namespaces/${NS}/values/staging:variants:\${i}\`}).catch(()=>{});
  return { script: put.result?.id || "hxcvii-variants", bytes: bytes.length };
}`));
