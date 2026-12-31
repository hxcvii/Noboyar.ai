import fs from "node:fs";
import { spawnSync } from "node:child_process";

// Builds the full Noboyar page in each of the 5 approved looks and deploys
// them to the variants worker: / (list), /t1 /t3 /t4 /t8 /t10.
const NS = "2392c20b65634a6480f435338aa3e160";
const base = fs.readFileSync(new URL("../src/index.html", import.meta.url), "utf8");

const THEMES = [
  { id: "t1", num: "۱", name: "گرم کرم و سفالی", map: {}, css: "" },
  { id: "t3", num: "۳", name: "مشکی و طلایی لوکس",
    map: { "#2b1d16":"#f3ead9", "#a84a26":"#c6a15b", "#fbf6ee":"#12100e", "#fffdf9":"#1d1915",
      "#eadbc8":"#3a3227", "#7a6a5e":"#b8ab94", "#f6e7d8":"#2a241d", "#f6ede0":"#171410",
      "#f4ead8":"#2a241d", "#4a382c":"#e6dbc6", "#5d4a3c":"#cfc0a6", "#f3e8d8":"#2a241d",
      "#d8c3a8":"#4a4033", "#ddc9ae":"#4a4033", "#ab9782":"#8d7f68", "#b7a48e":"#6f6350",
      "#f6eee1":"#211c16", "#3a281c":"#12100e", "#54382a":"#3a3227", "#a68d76":"#8d7f68",
      "#f7ecdd":"#f3ead9", "#e8d5bd":"#cfc0a6", "#c9ab8a":"#b8ab94", "#e08a5a":"#c6a15b",
      "#f0b48c":"#e6c98a", "#e0c9a8":"#cfc0a6", "#fbf4e2":"#2a241d", "#e3d2ae":"#4a4033", "#7a5c22":"#e6c98a" },
    css: `.btn-primary,.sticky-cta{background:#c6a15b;color:#171310}
      .btn-primary:hover{background:#e6c98a}
      .hero-cta .btn-primary{background:#c6a15b;color:#171310}
      .brand .mark{background:#c6a15b}
      .svc,.day,.time,.cmp,.calc,.field input,.field select{background:#1d1915;color:#f3ead9}
      .seg{background:#2a241d}.seg button.on{background:#c6a15b;color:#171310}
      .day.sel{background:#c6a15b;color:#171310}.day.sel small{color:#4a4033}
      .time.sel{background:#c6a15b;color:#171310;border-color:#c6a15b}
      .manager,.cta,.cmp.us{background:#1d1915;border:1px solid #3a3227}
      .manager .btn{background:#c6a15b;color:#171310}
      .cta .btn-primary{background:#c6a15b;color:#171310}
      .phone{border-radius:10px}.btn{border-radius:6px}.cmp,.calc{border-radius:8px}
      header{background:rgba(18,16,14,.92)}` },
  { id: "t4", num: "۴", name: "صورتی ملایم و رزگلد",
    map: { "#2b1d16":"#4a2430", "#a84a26":"#b44d6b", "#fbf6ee":"#fdf3f1", "#fffdf9":"#ffffff",
      "#eadbc8":"#f2d9dc", "#7a6a5e":"#97707c", "#f6e7d8":"#fbe7ea", "#f6ede0":"#fbeef0",
      "#f4ead8":"#f7e3e0", "#b98f45":"#c08a6d", "#4a382c":"#5d3542", "#5d4a3c":"#73505d",
      "#f3e8d8":"#fbe7ea", "#d8c3a8":"#e8bfc6", "#ddc9ae":"#eac6cb", "#ab9782":"#c39aa4",
      "#b7a48e":"#cdb0b6", "#f6eee1":"#fbf0f1", "#3a281c":"#5d2c3c", "#54382a":"#7c4457",
      "#a68d76":"#c39aa4", "#f7ecdd":"#fdf3f1", "#e8d5bd":"#f2d9dc", "#c9ab8a":"#e0b7bf",
      "#e08a5a":"#e58aa5", "#f0b48c":"#f4c3d0", "#e0c9a8":"#f2d9dc", "#fbf4e2":"#fdf3f1",
      "#e3d2ae":"#e8bfc6", "#7a5c22":"#8e3b52" },
    css: `.hero-grid{text-align:center}.lead{margin-inline:auto}
      .hero-cta,.trust{justify-content:center}.eyebrow{justify-content:center}
      .phone{border-radius:42px}.cmp,.calc,.cta{border-radius:30px}
      .svc,.day{border-radius:18px}` },
  { id: "t8", num: "۸", name: "نارنجی گرم بنتو",
    map: { "#2b1d16":"#3a2410", "#a84a26":"#d95f14", "#fbf6ee":"#fff6ec", "#fffdf9":"#ffffff",
      "#eadbc8":"#f3d9bd", "#7a6a5e":"#8a6f57", "#f6e7d8":"#ffe9d2", "#f6ede0":"#ffefdd",
      "#f4ead8":"#ffe3c4", "#b98f45":"#e08a3a", "#4a382c":"#54381e", "#5d4a3c":"#6b4c2e",
      "#f3e8d8":"#ffe9d2", "#d8c3a8":"#eec39a", "#ddc9ae":"#f0c9a2", "#ab9782":"#bd9a76",
      "#b7a48e":"#c9ab8a", "#f6eee1":"#fff1e2", "#3a281c":"#4a2c12", "#54382a":"#6b4423",
      "#a68d76":"#bd9a76", "#f7ecdd":"#fff6ec", "#e8d5bd":"#f3d9bd", "#c9ab8a":"#eec39a",
      "#e08a5a":"#f08a3c", "#f0b48c":"#ffc491", "#e0c9a8":"#f3d9bd", "#fbf4e2":"#fff6ec",
      "#e3d2ae":"#eec39a", "#7a5c22":"#9a4a10" },
    css: `.how{border:0;gap:12px}.how article{background:#ffe9d2;border:0;border-radius:22px;padding:26px}
      .cmp{border:0;background:#ffe9d2}.cmp.us{background:#3a2410}
      .lock{background:#ffe9d2;border:0;border-radius:22px;padding:24px}
      .phone{border:0}.terms li{border-bottom-color:#f3d9bd}` },
  { id: "t10", num: "۱۰", name: "شکلاتی و بژ بوتیکی",
    map: { "#2b1d16":"#33241a", "#a84a26":"#8a5527", "#fbf6ee":"#efe6da", "#fffdf9":"#fbf5ec",
      "#eadbc8":"#ddcbb2", "#7a6a5e":"#7d6a58", "#f6e7d8":"#e7d9c4", "#f6ede0":"#e9ddcb",
      "#f4ead8":"#e7d9c4", "#b98f45":"#a67c44", "#4a382c":"#4a3626", "#5d4a3c":"#5f4832",
      "#f3e8d8":"#e7d9c4", "#d8c3a8":"#c9ae8c", "#ddc9ae":"#cfb691", "#ab9782":"#a68d76",
      "#b7a48e":"#b39a7d", "#f6eee1":"#f0e7d8", "#3a281c":"#2a1d13", "#54382a":"#4a3626",
      "#a68d76":"#a68d76", "#f7ecdd":"#fbf5ec", "#e8d5bd":"#ddcbb2", "#c9ab8a":"#c9ae8c",
      "#e08a5a":"#c98d54", "#f0b48c":"#e0b98c", "#e0c9a8":"#ddcbb2", "#fbf4e2":"#fbf5ec",
      "#e3d2ae":"#cfb691", "#7a5c22":"#6b4423" },
    css: `h1{font-size:clamp(40px,7vw,64px);line-height:1.28}
      h2{font-size:clamp(30px,4.4vw,44px)}
      .phone{border-radius:22px}.btn{padding:13px 28px}` },
];

function themed(t) {
  let html = base;
  for (const [a, b] of Object.entries(t.map)) html = html.split(a).join(b);
  html = html.replace("rgba(251,246,238,.92)", "var(--bg)");
  const badge = `<a href="/" style="position:fixed;bottom:calc(76px + env(safe-area-inset-bottom));inset-inline-end:14px;z-index:60;background:#2b2118;color:#fff;border-radius:999px;padding:8px 16px;font-weight:800;font-size:13.5px;box-shadow:0 12px 30px rgba(0,0,0,.25);text-decoration:none">نمونه ${t.num} — ${t.name} · همه نمونه‌ها</a>`;
  html = html.replace("</style>", t.css + "\n</style>");
  html = html.replace("<body>", "<body>" + badge);
  html = html.replace(/<title>[^<]*<\/title>/, `<title>نوبویار — نمونه ${t.num}: ${t.name}</title>`);
  return html;
}

const list = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>نوبویار — ۵ ظاهر تأییدشده</title>
<meta name="robots" content="noindex"><style>
@font-face{font-family:Ravi;src:url(/assets/Ravi-Regular.woff2) format("woff2");font-weight:400}
@font-face{font-family:Ravi;src:url(/assets/Ravi-ExtraBlack.woff2) format("woff2");font-weight:900}
body{margin:0;background:#ece7df;color:#2b2118;font-family:Ravi,Tahoma,sans-serif;line-height:1.9}
.wrap{width:min(640px,100% - 32px);margin-inline:auto;padding:44px 0 70px}
h1{font-weight:900;font-size:30px;margin:0 0 8px}p{color:#6f6154;margin:0 0 28px}
a.card{display:flex;align-items:center;gap:14px;background:#fff;border:1px solid #ddd2c2;border-radius:20px;
padding:20px;margin-bottom:14px;text-decoration:none;color:inherit;box-shadow:0 12px 30px rgba(70,48,28,.08)}
.num{width:40px;height:40px;flex:none;border-radius:50%;background:#2b2118;color:#fff;display:grid;place-items:center;font-weight:900;font-size:17px}
a.card b{font-size:18px}a.card small{display:block;color:#7d6f60}
.go{margin-inline-start:auto;font-weight:900;color:#a84a26}
</style></head><body><div class="wrap">
<h1>۵ ظاهر تأییدشده نوبویار</h1>
<p>هر کدام یک صفحه کامل سایت است؛ بازش کن، تا پایین اسکرول کن و نمونه رزرو را هم تست کن. بعد شماره ظاهر نهایی را بگو.</p>
${THEMES.map(t => `<a class="card" href="/${t.id}"><span class="num">${t.num}</span><span><b>${t.name}</b><small>صفحه کامل سایت با این ظاهر</small></span><span class="go">دیدن ←</span></a>`).join("\n")}
</div></body></html>`;

const pages = { "/": list };
for (const t of THEMES) pages["/" + t.id] = themed(t);

const fonts = fs.readFileSync(new URL("../src/fonts.js", import.meta.url), "utf8").replace(/^export /gm, "");
const bundle = `
const PAGES = ${JSON.stringify(pages)};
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
  const page = PAGES[url.pathname] || PAGES["/"];
  return new Response(page, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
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
    path:\`/accounts/\${accountId}/storage/kv/namespaces/${NS}/values/staging:themes:${i}\`,
    body:"${chunks[i]}", contentType:"text/plain"}); return "ok"; }`);
  console.log("staged", i + 1, "/", chunks.length);
}
console.log(exec(`async () => {
  let b64 = "";
  for (let i = 0; i < ${chunks.length}; i++) {
    const v = await cloudflare.request({method:"GET",
      path:\`/accounts/\${accountId}/storage/kv/namespaces/${NS}/values/staging:themes:\${i}\`});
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
      path:\`/accounts/\${accountId}/storage/kv/namespaces/${NS}/values/staging:themes:\${i}\`}).catch(()=>{});
  return { script: put.result?.id || "hxcvii-variants", bytes: bytes.length };
}`));
