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

// ---- Noboyar app v2: business link, manager panel, waitlist, follow-up, report ----
const BUSINESSES = {
  demo: {
    slug: "demo", name: "سالن نمونه نوبویار", area: "مشهد · سجاد", type: "salon",
    color: "#8a5527", pin: "1234", sample: true,
    services: [
      { id: "color", name: "رنگ و لایت", price: 2500000 },
      { id: "keratin", name: "کراتین", price: 4000000 },
      { id: "nails", name: "ناخن", price: 900000 },
    ],
    times: ["10:00", "12:00", "14:00", "16:00", "18:00"],
  },
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const faNum = (n) => Number(n).toLocaleString("fa-IR");
async function getBiz(env, slug) {
  if (env.LEADS) {
    const raw = await env.LEADS.get("biz:" + slug);
    if (raw) { try { return JSON.parse(raw); } catch {} }
  }
  return BUSINESSES[slug] || null;
}
function nextDays() {
  const out = [], fmt = new Intl.DateTimeFormat("fa-IR", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Tehran" });
  for (let i = 0; i < 4; i++) {
    const d = new Date(Date.now() + i * 864e5);
    const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(d);
    out.push({ iso, label: (i === 0 ? "امروز · " : i === 1 ? "فردا · " : "") + fmt.format(d) });
  }
  return out;
}
async function listBookings(env, slug) {
  const out = [];
  let cursor;
  do {
    const page = await env.LEADS.list({ prefix: "booking:" + slug + ":", cursor });
    for (const k of page.keys) {
      const raw = await env.LEADS.get(k.name);
      if (raw) { try { out.push(JSON.parse(raw)); } catch {} }
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
const pageShell = (title, color, body, script = "") => new Response(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | نوبویار</title>
<link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#33241a">
<style>@font-face{font-family:Ravi;src:url(/assets/Ravi-Regular.woff2) format("woff2");font-weight:400}
@font-face{font-family:Ravi;src:url(/assets/Ravi-Bold.woff2) format("woff2");font-weight:700}
@font-face{font-family:Ravi;src:url(/assets/Ravi-ExtraBlack.woff2) format("woff2");font-weight:900}
*{box-sizing:border-box}body{margin:0;font-family:Ravi,Tahoma,sans-serif;background:#efe6da;color:#33241a}
.wrap{max-width:520px;margin:auto;padding:18px 16px 110px}.hero{background:linear-gradient(150deg,${color},#33241a);color:#fff8ee;border-radius:26px;padding:26px 22px}
.hero h1{margin:0 0 6px;font-size:30px;font-weight:900}.hero p{margin:0;opacity:.85}
.card{background:#fffaf2;border:1px solid #e3d3bd;border-radius:20px;padding:18px;margin-top:14px}
h2{font-size:19px;margin:0 0 12px}.svc,.slot,.day{border:1.5px solid #e3d3bd;background:#fff;border-radius:14px;padding:12px;cursor:pointer;font-family:inherit;font-size:16px;color:#33241a}
.svc{display:flex;justify-content:space-between;width:100%;margin-bottom:8px;text-align:right}
.sel{border-color:${color};background:#f6ead9;font-weight:700}.grid{display:flex;flex-wrap:wrap;gap:8px}
input{width:100%;padding:13px;border:1.5px solid #e3d3bd;border-radius:14px;font-family:inherit;font-size:16px;margin-bottom:10px;background:#fff}
.cta{position:fixed;bottom:14px;right:16px;left:16px;max-width:488px;margin:auto;background:${color};color:#fff;border:0;border-radius:16px;padding:16px;font-family:inherit;font-size:18px;font-weight:800;cursor:pointer}
.btn{background:${color};color:#fff;border:0;border-radius:12px;padding:9px 14px;font-family:inherit;font-weight:700;cursor:pointer}
.ghost{background:#fff;color:#33241a;border:1.5px solid #e3d3bd}.row{display:flex;gap:8px;flex-wrap:wrap}
.badge{display:inline-block;background:#f6ead9;border-radius:99px;padding:2px 10px;font-size:13px}
.muted{color:#7a6753;font-size:14px}.ok{color:#1d7a3a;font-weight:700}.err{color:#b3261e;font-weight:700}
.bk{border-bottom:1px solid #eee0cb;padding:12px 0}.bk:last-child{border:0}
.stat{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #eee0cb}
</style></head><body><div class="wrap">${body}</div><script>${script}</script></body></html>`,
  { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

async function bookingPage(env, slug) {
  const biz = await getBiz(env, slug);
  if (!biz) return new Response("Not found", { status: 404 });
  const body = `<div class="hero"><h1>${esc(biz.name)}</h1><p>${esc(biz.area)}${biz.sample ? " · نمونه آزمایشی" : ""}</p></div>
  <div class="card"><h2>۱. خدمت را انتخاب کنید</h2><div id="svcs"></div></div>
  <div class="card"><h2>۲. روز و ساعت خالی</h2><div class="grid" id="days"></div><div class="grid" id="slots" style="margin-top:10px"></div>
  <p class="muted" id="waitNote"></p></div>
  <div class="card"><h2>۳. مشخصات شما</h2><input id="name" placeholder="نام و نام خانوادگی"><input id="phone" inputmode="tel" placeholder="شماره موبایل 09…">
  <p class="muted">یادآوری نوبت از چه طریقی بیاید؟</p>
  <div class="grid" id="channels">
    <button class="slot sel" data-ch="bale">بله</button>
    <button class="slot" data-ch="telegram">تلگرام</button>
    <button class="slot" data-ch="none">نمی‌خواهم</button>
  </div><p id="msg"></p></div>
  <button class="cta" id="go">ثبت درخواست نوبت</button>`;
  const script = `const slug=${JSON.stringify(slug)};let svc=null,day=null,time=null,wait=false,data=null,channel='bale';
  document.querySelectorAll('#channels .slot').forEach(b=>b.onclick=()=>{channel=b.dataset.ch;document.querySelectorAll('#channels .slot').forEach(x=>x.classList.toggle('sel',x===b))});
  const $=id=>document.getElementById(id);
  fetch('/api/biz/'+slug).then(r=>r.json()).then(d=>{data=d;render()});
  function render(){ $('svcs').innerHTML=data.biz.services.map(s=>'<button class="svc'+(svc===s.id?' sel':'')+'" onclick="pickSvc(\\''+s.id+'\\')"><span>'+s.name+'</span><b>'+s.price.toLocaleString('fa-IR')+' تومان</b></button>').join('');
   $('days').innerHTML=data.days.map(d=>'<button class="day'+(day===d.iso?' sel':'')+'" onclick="pickDay(\\''+d.iso+'\\')">'+d.label+'</button>').join('');
   const taken=data.taken[day]||[],blocked=data.blocked[day]||[];
   $('slots').innerHTML=day?data.biz.times.map(t=>{const full=taken.includes(t)||blocked.includes(t);
     return '<button class="slot'+(time===t?' sel':'')+'" onclick="pickTime(\\''+t+'\\','+full+')">'+t+(full?' · پر':'')+'</button>'}).join(''):'<span class="muted">اول روز را انتخاب کنید</span>';
   $('waitNote').textContent=wait?'این ساعت پر است؛ در لیست انتظار ثبت می‌شوید و اگر خالی شد خبرتان می‌کنیم.':'';}
  window.pickSvc=id=>{svc=id;render()};window.pickDay=d=>{day=d;time=null;wait=false;render()};
  window.pickTime=(t,full)=>{time=t;wait=full;render()};
  $('go').onclick=async()=>{const name=$('name').value.trim(),phone=$('phone').value.trim();
   if(!svc||!day||!time||name.length<2){$('msg').innerHTML='<span class="err">خدمت، روز، ساعت و نام را کامل کنید.</span>';return}
   $('go').disabled=true;
   const r=await fetch('/api/book',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug,svc,day,time,name,phone,waitlist:wait,notifyChannel:channel})});
   const d=await r.json();$('go').disabled=false;
   if(d.ok){document.querySelector('.wrap').innerHTML='<div class="card" style="text-align:center;padding:34px 18px"><h2 class="ok">'+(d.waitlist?'در لیست انتظار ثبت شدید':'درخواست نوبت ثبت شد')+'</h2><p>کد پیگیری شما:</p><p style="font-size:30px;font-weight:900">'+d.code+'</p><p class="muted">مدیر مجموعه تأیید می‌کند و قبل از نوبت یادآوری می‌فرستیم.</p><p><a href="/c/'+d.code+'">پیگیری نوبت من</a></p>'+(channel!=='none'&&data.notify&&data.notify[channel]?'<p><a class="btn" style="display:inline-block;text-decoration:none" href="'+data.notify[channel]+'?start='+d.code+'">فعال کردن یادآوری در '+(channel==='bale'?'بله':'تلگرام')+'</a></p>':'')+'</div>';$('go').remove()}
   else $('msg').innerHTML='<span class="err">'+(d.error||'خطا؛ دوباره تلاش کنید')+'</span>';};`;
  return pageShell(biz.name, biz.color, body, script);
}

async function handleApp(request, env, url) {
  const p = url.pathname;
  if (p === "/manifest.webmanifest") return json({ name: "نوبویار", short_name: "نوبویار", start_url: "/", display: "standalone", dir: "rtl", lang: "fa", background_color: "#efe6da", theme_color: "#33241a", icons: [] });
  if (p === "/sw.js") return new Response("self.addEventListener('fetch',e=>{});self.addEventListener('push',e=>{const d=e.data?e.data.json():{};e.waitUntil(self.registration.showNotification(d.title||'نوبویار',{body:d.body||''}))});", { headers: { "content-type": "application/javascript" } });
  let m;
  if ((m = p.match(/^\/b\/([a-z0-9-]+)$/))) return bookingPage(env, m[1]);
  if ((m = p.match(/^\/api\/biz\/([a-z0-9-]+)$/))) {
    const biz = await getBiz(env, m[1]); if (!biz) return json({ ok: false }, 404);
    const bookings = env.LEADS ? await listBookings(env, m[1]) : [];
    const taken = {};
    for (const b of bookings) if (["pending", "confirmed"].includes(b.status)) (taken[b.date] ||= []).push(b.time);
    const blockedRaw = env.LEADS ? await env.LEADS.get("blocked:" + m[1]) : null;
    const { pin, ...pub } = biz;
    const cfgN = JSON.parse((await env.LEADS.get("notify:" + m[1])) || "{}");
    const notify = {};
    if (cfgN.bale?.username) notify.bale = "https://ble.ir/" + cfgN.bale.username;
    if (cfgN.telegram?.username) notify.telegram = "https://t.me/" + cfgN.telegram.username;
    return json({ ok: true, biz: pub, days: nextDays(), taken, blocked: blockedRaw ? JSON.parse(blockedRaw) : {}, notify });
  }
  if (p === "/api/book" && request.method === "POST") {
    let d; try { d = JSON.parse(await request.text()); } catch { return json({ ok: false }, 400); }
    const biz = await getBiz(env, String(d.slug || "")); if (!biz || !env.LEADS) return json({ ok: false, error: "مجموعه پیدا نشد" }, 404);
    const svc = biz.services.find((s) => s.id === d.svc);
    const phone = faDigits(String(d.phone || "")).replace(/[\s-]/g, "");
    const name = String(d.name || "").trim().slice(0, 60);
    if (!svc || !nextDays().some((x) => x.iso === d.day) || !biz.times.includes(d.time) || name.length < 2 || !/^09\d{9}$/.test(phone))
      return json({ ok: false, error: "اطلاعات کامل نیست؛ شماره موبایل را درست وارد کنید" }, 422);
    const bookings = await listBookings(env, biz.slug);
    const full = bookings.some((b) => b.date === d.day && b.time === d.time && ["pending", "confirmed"].includes(b.status));
    if (full && !d.waitlist) return json({ ok: false, error: "این ساعت پر شد؛ ساعت دیگری انتخاب کنید یا لیست انتظار" }, 409);
    const code = "NB-" + Math.random().toString(36).slice(2, 7).toUpperCase();
    const bk = { code, slug: biz.slug, service: svc.name, price: svc.price, date: d.day, time: d.time, name, phone,
      status: full ? "waitlist" : "pending", notifyChannel: ["bale","telegram","none"].includes(d.notifyChannel) ? d.notifyChannel : "none", createdAt: new Date().toISOString(),
      reminderAt: d.day + "T" + d.time + ":00+03:30", followUp: "pending" };
    await env.LEADS.put("booking:" + biz.slug + ":" + code, JSON.stringify(bk));
    await env.LEADS.put("code:" + code, biz.slug);
    await notifyManager(env, biz, bk, full ? "⏳ مشتری تازه در لیست انتظار" : "🔔 نوبت تازه در نوبویار");
    return json({ ok: true, code, waitlist: full });
  }
  if ((m = p.match(/^\/panel\/([a-z0-9-]+)$/))) {
    const biz = await getBiz(env, m[1]); if (!biz) return new Response("Not found", { status: 404 });
    const body = `<div class="hero"><h1>پنل مدیر</h1><p>${esc(biz.name)}${biz.sample ? " · نمونه (رمز 1234)" : ""}</p></div>
    <div class="card" id="login"><h2>رمز ورود</h2><input id="pin" inputmode="numeric" type="password" placeholder="رمز مدیر"><button class="btn" id="enter">ورود</button><p id="msg"></p></div>
    <div id="app" style="display:none"><div class="card"><h2>نوبت‌ها</h2><div id="list"></div></div>
    <div class="card"><h2>گزارش پایلوت</h2><div id="report"></div></div>
    <div class="card"><h2>اعلان‌ها</h2>
    <p class="muted">۱. اعلان روی همین گوشی (PWA): اول پنل را از منوی مرورگر «نصب» کنید، بعد دکمه زیر را بزنید.</p>
    <button class="btn" id="pushBtn">فعال کردن اعلان گوشی</button>
    <p class="muted" style="margin-top:16px">۲. تلگرام و بله: توکن ربات/بازو را وارد و ذخیره کنید، بعد در تلگرام/بله ربات را Start کنید تا وصل شود.</p>
    <label class="muted"><input type="checkbox" id="pushOn" checked style="width:auto"> اعلان گوشی (PWA)</label><br>
    <label class="muted"><input type="checkbox" id="tgOn" checked style="width:auto"> تلگرام</label>
    <input id="tgToken" placeholder="توکن ربات تلگرام"><input id="tgUser" placeholder="نام کاربری ربات تلگرام (بدون @)">
    <label class="muted"><input type="checkbox" id="baleOn" checked style="width:auto"> بله</label>
    <input id="baleToken" placeholder="توکن بازوی بله"><input id="baleUser" placeholder="نام کاربری بازوی بله (بدون @)">
    <div class="row"><button class="btn" id="saveNotify">ذخیره و اتصال</button><button class="btn ghost" id="testNotify">ارسال اعلان آزمایشی</button></div>
    <p id="notifyMsg"></p></div></div>`;
    const script = `const slug=${JSON.stringify(m[1])};let pin='';const $=id=>document.getElementById(id);
    const fa=n=>Number(n).toLocaleString('fa-IR');
    async function load(){const r=await fetch('/api/panel/'+slug,{headers:{'x-pin':pin}});const d=await r.json();
     if(!d.ok){$('msg').innerHTML='<span class="err">رمز درست نیست</span>';return}
     $('login').style.display='none';$('app').style.display='block';
     const st={pending:'در انتظار تأیید',confirmed:'تأییدشده',waitlist:'لیست انتظار',cancelled:'کنسل',done:'انجام‌شده',customer_done:'مشتری گفت انجام شد',customer_no:'مشتری گفت انجام نشد'};
     $('list').innerHTML=d.bookings.length?d.bookings.map(b=>'<div class="bk"><b>'+b.name+'</b> <span class="badge">'+st[b.status]+'</span><br><span class="muted">'+b.service+' · '+b.date+' ساعت '+b.time+' · '+fa(b.price)+' تومان · '+b.phone+' · کد '+b.code+'</span><div class="row" style="margin-top:8px">'
      +(b.status==='pending'||b.status==='waitlist'?'<button class="btn" onclick="act(\\''+b.code+'\\',\\'confirm\\')">تأیید نوبت</button>':'')
      +(b.status==='confirmed'?'<button class="btn" onclick="act(\\''+b.code+'\\',\\'done\\')">انجام شد</button>':'')
      +(!['cancelled','done','customer_done'].includes(b.status)?'<button class="btn ghost" onclick="act(\\''+b.code+'\\',\\'cancel\\')">کنسل</button>':'')+'</div></div>').join(''):'<p class="muted">هنوز نوبتی ثبت نشده است.</p>';
     const r2=d.report;$('report').innerHTML=
      '<div class="stat"><span>کل ثبت‌ها</span><b>'+fa(r2.total)+'</b></div>'
      +'<div class="stat"><span>انجام‌شده (مبنای پرداخت)</span><b>'+fa(r2.done)+'</b></div>'
      +'<div class="stat"><span>درآمد خدمات انجام‌شده</span><b>'+fa(r2.revenue)+' تومان</b></div>'
      +'<div class="stat"><span>کارمزد نوبویار (۸٪ با سقف)</span><b>'+fa(r2.fee)+' تومان</b></div>'
      +'<div class="stat"><span>لیست انتظار</span><b>'+fa(r2.waitlist)+'</b></div>'
      +'<div class="stat"><span>کنسلی</span><b>'+fa(r2.cancelled)+'</b></div>';}
    window.act=async(code,action)=>{await fetch('/api/panel/'+slug+'/act',{method:'POST',headers:{'content-type':'application/json','x-pin':pin},body:JSON.stringify({code,action})});load()};
    $('enter').onclick=()=>{pin=$('pin').value.trim();load()};
    $('pushBtn').onclick=async()=>{try{
      const reg=await navigator.serviceWorker.register('/sw.js');
      const perm=await Notification.requestPermission();
      if(perm!=='granted'){$('notifyMsg').innerHTML='<span class="err">اجازه اعلان داده نشد</span>';return}
      const {publicKey}=await (await fetch('/api/push/key')).json();
      const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
      const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      const r=await fetch('/api/push/subscribe/'+slug,{method:'POST',headers:{'content-type':'application/json','x-pin':pin},body:JSON.stringify(sub)});
      $('notifyMsg').innerHTML=r.ok?'<span class="ok">اعلان گوشی فعال شد ✅</span>':'<span class="err">خطا در فعال‌سازی</span>';
    }catch(e){$('notifyMsg').innerHTML='<span class="err">این مرورگر اعلان PWA را پشتیبانی نمی‌کند؛ پنل را نصب کنید و دوباره تلاش کنید</span>'}};
    $('saveNotify').onclick=async()=>{const r=await fetch('/api/notify/config/'+slug,{method:'POST',headers:{'content-type':'application/json','x-pin':pin},
      body:JSON.stringify({telegramToken:$('tgToken').value,baleToken:$('baleToken').value,telegramUsername:$('tgUser').value,baleUsername:$('baleUser').value,telegramEnabled:$('tgOn').checked,baleEnabled:$('baleOn').checked,pushEnabled:$('pushOn').checked})});
      $('notifyMsg').innerHTML=r.ok?'<span class="ok">ذخیره شد؛ حالا در تلگرام/بله ربات را Start کنید</span>':'<span class="err">خطا</span>'};
    $('testNotify').onclick=async()=>{const r=await fetch('/api/notify/test/'+slug,{method:'POST',headers:{'x-pin':pin}});
      const d=await r.json();$('notifyMsg').textContent='نتیجه ارسال: '+JSON.stringify(d.results||d)};`;
    return pageShell("پنل مدیر", biz.color, body, script);
  }
  if ((m = p.match(/^\/api\/panel\/([a-z0-9-]+)(\/act)?$/))) {
    const biz = await getBiz(env, m[1]); if (!biz || !env.LEADS) return json({ ok: false }, 404);
    if (request.headers.get("x-pin") !== biz.pin) return json({ ok: false }, 401);
    if (m[2] && request.method === "POST") {
      let d; try { d = JSON.parse(await request.text()); } catch { return json({ ok: false }, 400); }
      const key = "booking:" + biz.slug + ":" + String(d.code || "");
      const raw = await env.LEADS.get(key); if (!raw) return json({ ok: false }, 404);
      const bk = JSON.parse(raw);
      bk.status = { confirm: "confirmed", cancel: "cancelled", done: "done" }[d.action] || bk.status;
      await env.LEADS.put(key, JSON.stringify(bk));
      return json({ ok: true });
    }
    const bookings = await listBookings(env, biz.slug);
    const done = bookings.filter((b) => ["done", "customer_done"].includes(b.status));
    const cap = biz.type === "clinic" ? 350000 : 250000;
    const fee = done.reduce((s, b) => s + Math.min(cap, Math.max(70000, Math.round(b.price * 0.08 / 1000) * 1000)), 0);
    return json({ ok: true, bookings, report: { total: bookings.length, done: done.length,
      revenue: done.reduce((s, b) => s + b.price, 0), fee,
      waitlist: bookings.filter((b) => b.status === "waitlist").length,
      cancelled: bookings.filter((b) => b.status === "cancelled").length } });
  }
  if ((m = p.match(/^\/c\/([A-Z0-9-]+)$/))) {
    const slug = env.LEADS ? await env.LEADS.get("code:" + m[1]) : null;
    const raw = slug ? await env.LEADS.get("booking:" + slug + ":" + m[1]) : null;
    if (!raw) return pageShell("پیگیری نوبت", "#8a5527", `<div class="card"><h2>نوبتی با این کد پیدا نشد</h2></div>`);
    const bk = JSON.parse(raw), biz = await getBiz(env, slug);
    const st = { pending: "در انتظار تأیید مدیر", confirmed: "تأیید شده", waitlist: "در لیست انتظار", cancelled: "کنسل شده", done: "انجام شده", customer_done: "شما گفتید انجام شد", customer_no: "شما گفتید انجام نشد" }[bk.status];
    const body = `<div class="hero"><h1>${esc(biz?.name || "نوبویار")}</h1><p>پیگیری نوبت ${esc(bk.code)}</p></div>
    <div class="card"><div class="stat"><span>خدمت</span><b>${esc(bk.service)}</b></div>
    <div class="stat"><span>زمان</span><b>${esc(bk.date)} ساعت ${esc(bk.time)}</b></div>
    <div class="stat"><span>مبلغ خدمت</span><b>${faNum(bk.price)} تومان</b></div>
    <div class="stat"><span>وضعیت</span><b>${esc(st)}</b></div>
    <p class="muted">قبل از نوبت یادآوری می‌فرستیم. بعد از انجام خدمت، همین‌جا نتیجه را ثبت کنید؛ مبنای شمارش شفاف نوبویار پاسخ شماست.</p>
    <div class="row"><button class="btn" id="yes">خدمت انجام شد</button><button class="btn ghost" id="no">انجام نشد</button></div><p id="msg"></p></div>`;
    const script = `const send=async(v)=>{const r=await fetch('/api/customer/${bk.code}',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({done:v})});
     document.getElementById('msg').innerHTML=r.ok?'<span class="ok">ثبت شد، ممنون.</span>':'<span class="err">خطا؛ دوباره تلاش کنید</span>'};
     document.getElementById('yes').onclick=()=>send(true);document.getElementById('no').onclick=()=>send(false);`;
    return pageShell("پیگیری نوبت", biz?.color || "#8a5527", body, script);
  }
  if ((m = p.match(/^\/api\/customer\/([A-Z0-9-]+)$/)) && request.method === "POST") {
    const slug = env.LEADS ? await env.LEADS.get("code:" + m[1]) : null;
    const key = slug ? "booking:" + slug + ":" + m[1] : null;
    const raw = key ? await env.LEADS.get(key) : null;
    if (!raw) return json({ ok: false }, 404);
    let d; try { d = JSON.parse(await request.text()); } catch { return json({ ok: false }, 400); }
    const bk = JSON.parse(raw);
    bk.status = d.done ? "customer_done" : "customer_no";
    bk.followUp = "answered";
    await env.LEADS.put(key, JSON.stringify(bk));
    return json({ ok: true });
  }
  return null;
}

// ---- Notifications: PWA Web Push + Bale bot + Telegram bot ----
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uDec = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4)), (c) => c.charCodeAt(0));
async function vapidKeys(env) {
  let raw = await env.LEADS.get("secret:vapid");
  if (raw) return JSON.parse(raw);
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = await crypto.subtle.exportKey("raw", kp.publicKey);
  const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  const keys = { publicKey: b64u(pub), privateJwk: jwk };
  await env.LEADS.put("secret:vapid", JSON.stringify(keys));
  return keys;
}
async function vapidJwt(env, audience) {
  const { privateJwk } = await vapidKeys(env);
  const key = await crypto.subtle.importKey("jwk", privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const head = enc({ typ: "JWT", alg: "ES256" });
  const body = enc({ aud: audience, exp: Math.floor(Date.now() / 1000) + 43200, sub: "mailto:hello@hxcvii.ir" });
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(head + "." + body));
  return head + "." + body + "." + b64u(sig);
}
async function hkdf(salt, ikm, info, len) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, len * 8));
}
async function sendPush(env, sub, payload) {
  // RFC 8291 aes128gcm
  const uaPub = b64uDec(sub.keys.p256dh), auth = b64uDec(sub.keys.auth);
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, kp.privateKey, 256));
  const keyInfo = new Uint8Array([...new TextEncoder().encode("WebPush: info\0"), ...uaPub, ...asPub]);
  const ikm = await hkdf(auth, secret, keyInfo, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, new TextEncoder().encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, new TextEncoder().encode("Content-Encoding: nonce\0"), 12);
  const aesKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const plain = new Uint8Array([...new TextEncoder().encode(JSON.stringify(payload)), 2]);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, plain));
  const header = new Uint8Array(16 + 4 + 1 + 65);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = 65; header.set(asPub, 21);
  const { publicKey } = await vapidKeys(env);
  const aud = new URL(sub.endpoint).origin;
  const jwt = await vapidJwt(env, aud);
  const res = await fetch(sub.endpoint, { method: "POST",
    headers: { "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "86400",
      authorization: `vapid t=${jwt}, k=${publicKey}` },
    body: new Uint8Array([...header, ...cipher]) });
  return res.status;
}
async function botSend(channel, token, chatId, text, code) {
  const base = channel === "bale" ? "https://tapi.bale.ai/bot" : "https://api.telegram.org/bot";
  const body = { chat_id: chatId, text };
  if (code) body.reply_markup = { inline_keyboard: [[
    { text: "✅ تأیید نوبت", callback_data: "confirm:" + code },
    { text: "❌ کنسل", callback_data: "cancel:" + code }]] };
  const r = await fetch(`${base}${token}/sendMessage`, { method: "POST",
    headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return r.status;
}
async function notifyManager(env, biz, bk, title) {
  const text = `${title}\n${bk.name} · ${bk.service}\n${bk.date} ساعت ${bk.time}\nموبایل: ${bk.phone}\nکد: ${bk.code}`;
  const results = {};
  const cfgRaw = await env.LEADS.get("notify:" + biz.slug);
  const cfg = cfgRaw ? JSON.parse(cfgRaw) : {};
  for (const ch of ["telegram", "bale"]) {
    if (cfg[ch]?.token && cfg[ch]?.chatId && cfg[ch]?.enabled !== false) {
      try { results[ch] = await botSend(ch, cfg[ch].token, cfg[ch].chatId, text, bk.status === "pending" ? bk.code : null); }
      catch { results[ch] = "error"; }
    }
  }
  const subsRaw = cfg.pushEnabled === false ? null : await env.LEADS.get("pushsubs:" + biz.slug);
  const subs = subsRaw ? JSON.parse(subsRaw) : [];
  results.push = [];
  for (const s of subs) {
    try { results.push.push(await sendPush(env, s, { title, body: `${bk.name} · ${bk.service} · ${bk.date} ${bk.time}`, url: "/panel/" + biz.slug })); }
    catch { results.push.push("error"); }
  }
  return results;
}
async function handleNotify(request, env, url) {
  const p = url.pathname; let m;
  if (p === "/api/push/key") { const { publicKey } = await vapidKeys(env); return json({ ok: true, publicKey }); }
  if ((m = p.match(/^\/api\/push\/subscribe\/([a-z0-9-]+)$/)) && request.method === "POST") {
    const biz = await getBiz(env, m[1]);
    if (!biz || request.headers.get("x-pin") !== biz.pin) return json({ ok: false }, 401);
    let sub; try { sub = JSON.parse(await request.text()); } catch { return json({ ok: false }, 400); }
    if (!sub.endpoint || !sub.keys?.p256dh) return json({ ok: false }, 422);
    const raw = await env.LEADS.get("pushsubs:" + biz.slug);
    const subs = raw ? JSON.parse(raw) : [];
    if (!subs.some((s) => s.endpoint === sub.endpoint)) subs.push(sub);
    await env.LEADS.put("pushsubs:" + biz.slug, JSON.stringify(subs.slice(-5)));
    return json({ ok: true, count: subs.length });
  }
  if ((m = p.match(/^\/api\/notify\/config\/([a-z0-9-]+)$/))) {
    const biz = await getBiz(env, m[1]);
    if (!biz || request.headers.get("x-pin") !== biz.pin) return json({ ok: false }, 401);
    const raw = await env.LEADS.get("notify:" + biz.slug);
    const cfg = raw ? JSON.parse(raw) : {};
    if (request.method === "GET") return json({ ok: true, config: {
      telegram: { linked: !!cfg.telegram?.chatId, hasToken: !!cfg.telegram?.token, enabled: cfg.telegram?.enabled !== false, username: cfg.telegram?.username || "" },
      bale: { linked: !!cfg.bale?.chatId, hasToken: !!cfg.bale?.token, enabled: cfg.bale?.enabled !== false, username: cfg.bale?.username || "" },
      pushEnabled: cfg.pushEnabled !== false } });
    let d; try { d = JSON.parse(await request.text()); } catch { return json({ ok: false }, 400); }
    for (const ch of ["telegram", "bale"]) {
      if (typeof d[ch + "Token"] === "string" && d[ch + "Token"].trim())
        (cfg[ch] ||= {}).token = d[ch + "Token"].trim().slice(0, 120);
      if (typeof d[ch + "Enabled"] === "boolean") (cfg[ch] ||= {}).enabled = d[ch + "Enabled"];
      if (typeof d[ch + "Username"] === "string" && d[ch + "Username"].trim())
        (cfg[ch] ||= {}).username = d[ch + "Username"].trim().replace(/^@/, "").slice(0, 40);
    }
    if (typeof d.pushEnabled === "boolean") cfg.pushEnabled = d.pushEnabled;
    await env.LEADS.put("notify:" + biz.slug, JSON.stringify(cfg));
    // Register webhooks so /start and confirm buttons reach us
    const origin = url.origin, hooks = {};
    for (const ch of ["telegram", "bale"]) {
      if (cfg[ch]?.token) {
        const base = ch === "bale" ? "https://tapi.bale.ai/bot" : "https://api.telegram.org/bot";
        try {
          const r = await fetch(`${base}${cfg[ch].token}/setWebhook`, { method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ url: `${origin}/hook/${ch}/${biz.slug}` }) });
          hooks[ch] = r.status;
        } catch { hooks[ch] = "error"; }
      }
    }
    return json({ ok: true, hooks });
  }
  if ((m = p.match(/^\/api\/notify\/test\/([a-z0-9-]+)$/)) && request.method === "POST") {
    const biz = await getBiz(env, m[1]);
    if (!biz || request.headers.get("x-pin") !== biz.pin) return json({ ok: false }, 401);
    const results = await notifyManager(env, biz,
      { name: "مشتری آزمایشی", service: "خدمت نمونه", date: "امروز", time: "16:00", phone: "09…", code: "TEST", status: "pending" },
      "🔔 اعلان آزمایشی نوبویار");
    return json({ ok: true, results });
  }
  if ((m = p.match(/^\/hook\/(telegram|bale)\/([a-z0-9-]+)$/)) && request.method === "POST") {
    const [, channel, slug] = m;
    const biz = await getBiz(env, slug); if (!biz) return json({ ok: true });
    let upd; try { upd = JSON.parse(await request.text()); } catch { return json({ ok: true }); }
    const cfgRaw = await env.LEADS.get("notify:" + slug);
    const cfg = cfgRaw ? JSON.parse(cfgRaw) : {};
    const token = cfg[channel]?.token;
    const startArg = upd.message?.text?.match(/^\/start\s+(NB-[A-Z0-9]+)/)?.[1];
    if (startArg) {
      const key = "booking:" + slug + ":" + startArg;
      const rawBk = await env.LEADS.get(key);
      if (rawBk) {
        const bk = JSON.parse(rawBk);
        bk.customerChat = { channel, chatId: upd.message.chat.id };
        bk.notifyChannel = channel;
        await env.LEADS.put(key, JSON.stringify(bk));
        if (token) await botSend(channel, token, upd.message.chat.id,
          `یادآوری نوبت شما (${bk.service}، ${bk.date} ساعت ${bk.time}) از همین‌جا می‌آید ✅`, null);
      }
    } else if (upd.message?.text?.startsWith("/start")) {
      (cfg[channel] ||= {}).chatId = upd.message.chat.id;
      await env.LEADS.put("notify:" + slug, JSON.stringify(cfg));
      if (token) await botSend(channel, token, upd.message.chat.id,
        `سلام! اعلان‌های نوبت «${biz.name}» به اینجا وصل شد ✅\nهر مشتری تازه ثبت کند، همین‌جا خبرتان می‌کنیم.`, null);
    }
    if (upd.callback_query?.data) {
      const [action, code] = upd.callback_query.data.split(":");
      const key = "booking:" + slug + ":" + code;
      const raw = await env.LEADS.get(key);
      if (raw && ["confirm", "cancel"].includes(action)) {
        const bk = JSON.parse(raw);
        bk.status = action === "confirm" ? "confirmed" : "cancelled";
        await env.LEADS.put(key, JSON.stringify(bk));
        if (token) await botSend(channel, token, upd.callback_query.message.chat.id,
          action === "confirm" ? `نوبت ${bk.name} تأیید شد ✅` : `نوبت ${bk.name} کنسل شد.`, null);
      }
    }
    return json({ ok: true });
  }
  return null;
}

export default {
  async scheduled(event, env) {
    const now = Date.now();
    const page = await env.LEADS.list({ prefix: "booking:" });
    for (const k of page.keys) {
      const raw = await env.LEADS.get(k.name); if (!raw) continue;
      const bk = JSON.parse(raw);
      const slot = new Date(bk.date + "T" + bk.time + ":00+03:30").getTime();
      const biz = await getBiz(env, bk.slug); if (!biz) continue;
      if (bk.status === "confirmed" && !bk.reminded && slot - now < 3 * 3600e3 && slot > now) {
        bk.reminded = true; await env.LEADS.put(k.name, JSON.stringify(bk));
        await notifyManager(env, biz, bk, "⏰ یادآوری نوبت نزدیک");
        const cfgR = JSON.parse((await env.LEADS.get("notify:" + bk.slug)) || "{}");
        if (bk.customerChat && cfgR[bk.customerChat.channel]?.token)
          await botSend(bk.customerChat.channel, cfgR[bk.customerChat.channel].token, bk.customerChat.chatId,
            `⏰ یادآوری: نوبت ${bk.service} شما امروز ساعت ${bk.time} در ${biz.name} است.`, null);
      }
      if (["confirmed", "pending"].includes(bk.status) && !bk.followUpSent && now - slot > 2 * 3600e3) {
        bk.followUpSent = true; await env.LEADS.put(k.name, JSON.stringify(bk));
        await notifyManager(env, biz, bk, "❓ پیگیری: خدمت انجام شد؟ از مشتری بپرسید");
      }
    }
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/lead") return handleLead(request, env);
    const notifyRes = await handleNotify(request, env, url);
    if (notifyRes) return notifyRes;
    const appRes = await handleApp(request, env, url);
    if (appRes) return appRes;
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
