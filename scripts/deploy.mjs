import fs from "node:fs";
import { spawnSync } from "node:child_process";

// Deploys via the Cloudflare connector CLI. The bundle is staged in KV in
// chunks because a single CLI argument has a ~128KB limit.
const scriptName = process.argv[2] || "hxcvii-booking-preview";
const NS = "2392c20b65634a6480f435338aa3e160";
const bundleB64 = fs.readFileSync(new URL("../dist/worker.bundle.js", import.meta.url)).toString("base64");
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
  exec(`async () => {
    await cloudflare.request({method:"PUT",
      path:\`/accounts/\${accountId}/storage/kv/namespaces/${NS}/values/staging:bundle:${i}\`,
      body:"${chunks[i]}", contentType:"text/plain"});
    return "chunk ${i} stored";
  }`);
  console.log("staged chunk", i + 1, "/", chunks.length);
}

const out = exec(`async () => {
  let b64 = "";
  for (let i = 0; i < ${chunks.length}; i++) {
    const v = await cloudflare.request({method:"GET",
      path:\`/accounts/\${accountId}/storage/kv/namespaces/${NS}/values/staging:bundle:\${i}\`});
    b64 += typeof v === "string" ? v : v.result;
  }
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const metadata = { main_module:"worker.js", compatibility_date:"2026-12-01",
    bindings:[{type:"kv_namespace", name:"LEADS", namespace_id:"${NS}"}] };
  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], {type:"application/json"}));
  form.append("worker.js", new Blob([bytes], {type:"application/javascript+module"}), "worker.js");
  const put = await cloudflare.request({method:"PUT",
    path:\`/accounts/\${accountId}/workers/scripts/${scriptName}\`, body:form});
  const sub = await cloudflare.request({method:"POST",
    path:\`/accounts/\${accountId}/workers/scripts/${scriptName}/subdomain\`,
    body:{enabled:true, previews_enabled:false}});
  for (let i = 0; i < ${chunks.length}; i++)
    await cloudflare.request({method:"DELETE",
      path:\`/accounts/\${accountId}/storage/kv/namespaces/${NS}/values/staging:bundle:\${i}\`}).catch(()=>{});
  return { script: put.result?.id || "${scriptName}", bytes: bytes.length, subdomain: sub.result };
}`);
console.log(out);
