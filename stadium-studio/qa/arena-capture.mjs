/** Reproducible Chromium software-WebGL QA, no third-party runner required. */
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const [base = 'http://127.0.0.1:5187', output = '/tmp/stp-stadium-qa'] = process.argv.slice(2);
const profile = await mkdtemp(join(tmpdir(), 'stp-chrome-'));
const chrome = spawn(process.env.CHROMIUM || 'chromium', [
  '--headless=new','--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader',
  '--use-angle=swiftshader',...(process.env.STP_CHROMIUM_PROXY?['--proxy-server='+process.env.STP_CHROMIUM_PROXY]:[]),'--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'
], {stdio:['ignore','ignore','pipe']});
let chromeLog = '';
chrome.stderr.on('data', chunk => {chromeLog = (chromeLog + chunk).slice(-6000);});
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const errors = [], metrics = [], files = [], tests = [];
const started = performance.now();
const partial=async()=>writeFile(join(output,'progress.json'),JSON.stringify({elapsedMs:Math.round(performance.now()-started),metrics,files,tests,errors},null,2));
let ws, seq = 0;
const pending = new Map();
try {
  await mkdir(output,{recursive:true});
  let port;
  for(let i=0;i<80;i++) {
    try {port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;} catch {await pause(100);}
  }
  if(!port) port=chromeLog.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/)?.[1];
  if(!port) throw new Error('Chromium debugging endpoint did not start: '+chromeLog);
  const pages = await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws = new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject) => {ws.onopen=resolve;ws.onerror=reject;});
  ws.onmessage = ({data}) => {
    const m=JSON.parse(data);
    if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text);
    if(m.id && pending.has(m.id)) {
      const [resolve,reject,timer]=pending.get(m.id);pending.delete(m.id);clearTimeout(timer);
      m.error?reject(new Error(JSON.stringify(m.error))):resolve(m.result);
    }
  };
  function cdp(method,params={}) {
    return new Promise((resolve,reject) => {
      const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(new Error(method+' timed out'));},Number(process.env.STP_QA_TIMEOUT_MS??25000));
      pending.set(id,[resolve,reject,timer]);ws.send(JSON.stringify({id,method,params}));
    });
  }
  async function js(expression) {
    const res=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description??res.exceptionDetails.text);
    return res.result.value;
  }
  async function test(name, fn) {
    try { if(!await fn()) throw Error('assertion failed'); tests.push({name,passed:true}); }
    catch(e){tests.push({name,passed:false,error:e.message});}
  }
  await cdp('Page.enable');await cdp('Runtime.enable');
  const browser=await cdp('Browser.getVersion');
  const staticRender=process.env.STP_QA_STATIC_RENDER==='1';
  if(staticRender)await cdp('Page.addScriptToEvaluateOnNewDocument',{source:'window.requestAnimationFrame = () => -1; window.cancelAnimationFrame = () => {}'});
  const width=Number(process.env.STP_QA_WIDTH||1080),height=Number(process.env.STP_QA_HEIGHT||720);
  const scope=(process.env.STP_QA_IDS||'marseille,bordeaux,dortmund,munich,milan,london,madrid,city').split(',');
  const views=(process.env.STP_QA_ANGLES||'overview,pitch,gameplay,night').split(',');
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false,screenWidth:width,screenHeight:height});
  await cdp('Page.navigate',{url:base});
  for(let i=0;i<80;i++){if(await js("Boolean(document.querySelector('#view canvas'))").catch(()=>false))break;await pause(100);}
  const renderer=await js("(()=>{const gl=document.querySelector('#view canvas')?.getContext('webgl2');const ext=gl?.getExtension('WEBGL_debug_renderer_info');return gl&&{vendor:gl.getParameter(gl.VENDOR),renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),version:gl.getParameter(gl.VERSION)}})()");
  if(!renderer?.version.includes('WebGL 2.0')) throw Error('WebGL 2 not available');
  const select=async(id,value)=>js(`(()=>{const el=document.getElementById(${JSON.stringify(id)}),v=${JSON.stringify(value)};if(!el||![...el.options].some(o=>o.value===v))throw Error('Missing option '+v);if(el.value===v&&el.id!=='preset')return;el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  for(const id of scope){
    await select('preset',id);
    for(let i=0;i<100;i++){if(await js(`document.querySelector('#view').dataset.ready===${JSON.stringify(id)}`))break;await pause(70);}
    if(!await js(`document.querySelector('#view').dataset.ready===${JSON.stringify(id)}`)) throw Error('Preset not ready: '+id);
    for(const angle of views){
      if(id==='city'&&!['overview','gameplay'].includes(angle))continue;
      await select('light',angle==='night'?'night':'day');
      await select('camera',angle==='night'?'gameplay':angle);
      // The app's production PNG handler calls renderer.render explicitly,
      // so selecting a camera does not depend on background queue timing.
      const captured=await js(`(async()=>{const result=await new Promise((resolve,reject)=>{const prev=HTMLAnchorElement.prototype.click;const timer=setTimeout(()=>{HTMLAnchorElement.prototype.click=prev;reject(Error('PNG export timeout'));},25000);
        HTMLAnchorElement.prototype.click=function(){clearTimeout(timer);HTMLAnchorElement.prototype.click=prev;resolve(fetch(this.href).then(r=>r.blob()).then(blob=>new Promise((res,rej)=>{const reader=new FileReader();reader.onload=()=>res(reader.result.split(',')[1]);reader.onerror=rej;reader.readAsDataURL(blob)})));};
        document.querySelector('#shot').click();});
        const s=window.__STP_STADIUM__.snapshot();return {bytes:result,render:s.render,loadMs:s.loadMs,size:s.size,error:document.querySelector('#error').textContent};
      })()`);
      if(captured.error)throw Error(id+' / '+angle+': '+captured.error);
      const file=id+'_'+angle+'.png';
      await writeFile(join(output,file),Buffer.from(captured.bytes,'base64'));
      files.push(file);delete captured.bytes;metrics.push({id,angle,...captured});await partial();
      console.log(file, captured.render.calls, captured.render.triangles);
    }
  }
  await writeFile(join(output,'report.json'),JSON.stringify({browser,renderer,base,width,height,sourceSha:process.env.STP_SOURCE_SHA,files,metrics,errors,elapsedMs:Math.round(performance.now()-started)},null,2));
  if(errors.length)process.exitCode=1;
} finally {
  ws?.close();chrome.kill();
  await pause(150);await rm(profile,{recursive:true,force:true,maxRetries:4}).catch(()=>{});
}
