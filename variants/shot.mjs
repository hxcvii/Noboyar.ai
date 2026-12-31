import { spawn } from "node:child_process";
import fs from "node:fs";
const CHROME = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell";
const TARGET = process.argv[2];
const chrome = spawn(CHROME, ["--no-sandbox","--disable-gpu","--remote-debugging-port=9334","about:blank"], {stdio:"ignore"});
const sleep = ms => new Promise(r=>setTimeout(r,ms));
let wsUrl;
for (let i=0;i<50;i++){ try{ const j=await (await fetch("http://localhost:9334/json/list")).json();
  if(j[0]?.webSocketDebuggerUrl){wsUrl=j[0].webSocketDebuggerUrl;break;} }catch{} await sleep(200); }
const ws = new WebSocket(wsUrl); await new Promise(r=>ws.onopen=r);
let id=0; const pending=new Map(); const errors=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);
  if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}
  if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails?.exception?.description||"err");};
const send=(method,params={})=>new Promise(res=>{const i=++id;pending.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const ev=async expr=>{const r=await send("Runtime.evaluate",{expression:expr,returnByValue:true});return r.result?.result?.value;};
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:2,mobile:true});
await send("Page.navigate",{url:TARGET}); await sleep(3000);
console.log("items", await ev("document.querySelectorAll('.item').length"),
  "scrollW", await ev("document.documentElement.scrollWidth"));
await ev("document.querySelector('[data-pick=\"3\"]').click()");
console.log("bar", await ev("document.querySelector('#bar').textContent"));
for (const [name,y] of [["v-top",0],["v-mid",2600],["v-end",99999]]) {
  await ev(`scrollTo(0,${y})`); await sleep(500);
  const shot=await send("Page.captureScreenshot",{format:"png"});
  fs.writeFileSync(new URL(`./${name}.png`,import.meta.url),Buffer.from(shot.result.data,"base64"));
}
console.log("errors",errors);
ws.close(); chrome.kill();
