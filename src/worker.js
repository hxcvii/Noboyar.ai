// نوبویار (Noboyar) — hxcvii.ir
// Serves the landing page and stores pilot leads in KV (binding: LEADS).
// No public read endpoint: leads are read by the owner via the Cloudflare API.
import html from "./index.html";
import { fontRegularB64, fontMediumB64, fontBoldB64, fontExtraBlackB64 } from "./fonts.js";

const __b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const FONTS = {
  "/assets/Ravi-Regular.woff2": __b64(fontRegularB64),
  "/assets/Ravi-Medium.woff2": __b64(fontMediumB64),
  "/assets/Ravi-Bold.woff2": __b64(fontBoldB64),
  "/assets/Ravi-ExtraBlack.woff2": __b64(fontExtraBlackB64),
};

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const faDigits = (s) =>
  String(s)
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));

async function handleLead(request, env) {
  if (request.method !== "POST") return json({ ok: false }, 405);
  let data;
  try {
    const text = await request.text();
    if (text.length > 4000) return json({ ok: false }, 413);
    data = JSON.parse(text);
  } catch {
    return json({ ok: false }, 400);
  }
  // Honeypot: bots fill the hidden field; pretend success, store nothing.
  if (data.website) return json({ ok: true });

  const business = String(data.business || "").trim().slice(0, 80);
  const type = data.type === "clinic" ? "clinic" : "salon";
  const contact = String(data.contact || "").trim().slice(0, 60);
  const service = String(data.service || "").trim().slice(0, 80);
  const digits = faDigits(contact).replace(/[\s-]/g, "");
  const contactOk = /^09\d{9}$/.test(digits) || /^@?[A-Za-z0-9._]{3,30}$/.test(contact);
  if (business.length < 2 || !contactOk) return json({ ok: false }, 422);
  if (!env.LEADS) return json({ ok: false }, 503);

  const id = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  await env.LEADS.put(
    "lead:" + id,
    JSON.stringify({ business, type, contact, service, at: new Date().toISOString() })
  );
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/lead") return handleLead(request, env);
    if (FONTS[url.pathname])
      return new Response(FONTS[url.pathname], {
        headers: {
          "content-type": "font/woff2",
          "cache-control": "public, max-age=31536000, immutable",
        },
      });
    if (url.pathname === "/robots.txt")
      return new Response("User-agent: *\nAllow: /\nSitemap: https://hxcvii.ir/sitemap.xml\n", {
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    if (url.pathname === "/sitemap.xml")
      return new Response(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://hxcvii.ir/</loc></url></urlset>\n',
        { headers: { "content-type": "application/xml; charset=utf-8" } }
      );
    if (url.pathname === "/" || url.pathname === "/index.html")
      return new Response(html, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, max-age=300",
          "x-content-type-options": "nosniff",
          "referrer-policy": "strict-origin-when-cross-origin",
        },
      });
    return new Response("Not found", { status: 404 });
  },
};
