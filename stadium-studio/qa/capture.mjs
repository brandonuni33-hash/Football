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
  let renderer;
  for(const [view,width,height] of [['desktop',Number(process.env.STP_QA_WIDTH??1366),Number(process.env.STP_QA_HEIGHT??850)],['mobile',390,844]]) {
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:view==='mobile',screenWidth:width,screenHeight:height});
    await cdp('Emulation.setTouchEmulationEnabled',{enabled:view==='mobile'});
    await cdp('Page.navigate',{url:base});
    for(let i=0;i<50;i++){if(await js("Boolean(document.querySelector('#view canvas'))").catch(()=>false))break;await pause(100);}
    await test(view+': WebGL 2 context and canvas',async()=>{
      renderer=await js("(()=>{const gl=document.querySelector('#view canvas')?.getContext('webgl2'); const ext=gl?.getExtension('WEBGL_debug_renderer_info');return gl&&{vendor:gl.getParameter(gl.VENDOR),renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),version:gl.getParameter(gl.VERSION)}})()");
      return renderer?.version.includes('WebGL 2.0');
    });
    if(!renderer) continue;
    const ids=await js("[...document.querySelector('#preset').options].map(o=>o.value)");
    await test(view+': preset selector populated',()=>ids.length>=16);
    const cameras=await js("[...document.querySelector('#camera').options].map(o=>o.value)");
    const featured=(process.env.STP_QA_FEATURED??'city,amateur,regional,munich,milan,london,marseille,bordeaux,buenosaires').split(',');
    async function select(id,value) {return js(`(()=>{const el=document.getElementById(${JSON.stringify(id)});if(!el)return false;el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return el.value===${JSON.stringify(value)}})()`);}
    async function shot(key) {
      if(process.env.STP_QA_NO_SHOTS==='1') return;
      // Canvas only: no viewport clipping, including after scrolling mobile controls.
      const data=await js("document.querySelector('#view canvas').toDataURL('image/png').split(',')[1]");
      const file=key+'.png';await writeFile(join(output,file),Buffer.from(data,'base64'));files.push(file);await partial();
    }
    const runIds=process.env.STP_QA_IDS ? ids.filter(x=>process.env.STP_QA_IDS.split(',').includes(x)) : ids;
    for(const id of view==='desktop'?runIds:runIds.filter(x=>['city','munich'].includes(x))) {
      await select('preset',id);await select('light',process.env.STP_QA_LIGHT??'day');await select('camera',cameras[0]);
      const row={view,id};
      for(let i=0;i<80;i++){if(await js(`!window.__STP_STADIUM__ || document.querySelector('#view').dataset.ready===${JSON.stringify(id)}`)) break;await pause(75);}
      row.sample=staticRender?await js("({stats:document.querySelector('#stats')?.textContent,error:document.querySelector('#error')?.textContent})"):await js(`new Promise(resolve=>{const frame=[];const start=performance.now();let prev=start;const sample=(t)=>{if(frame.length)frame.push(t-prev);else frame.push(0);prev=t;if(frame.length<14)requestAnimationFrame(sample);else {const times=frame.slice(2).sort((a,b)=>a-b);resolve({rafMedianMs:times[Math.floor(times.length/2)],rafP95Ms:times[Math.ceil(times.length*.95)-1],stats:document.querySelector('#stats')?.textContent,error:document.querySelector('#error')?.textContent})}};requestAnimationFrame(sample)})`);
      row.actual=await js('window.__STP_STADIUM__?.snapshot() && (()=>{const {render,loadMs,size}=window.__STP_STADIUM__.snapshot();return {render,loadMs,size}})()');
      metrics.push(row);await partial();await test(view+': '+id,()=>!row.sample.error && !!row.sample.stats);
      await shot(view+'_'+id+'_'+cameras[0]);
      if(view==='desktop'&&featured.includes(id)) {
        for(const cam of cameras.slice(1)){await select('camera',cam);await pause(115);await shot(view+'_'+id+'_'+cam);}
        await select('camera',cameras[0]);await select('light','night');await pause(115);await shot(view+'_'+id+'_night');
      }
    }
    await test(view+': editable pitch dimensions',async()=>{
      await select('preset','amateur'); const old=await js("document.querySelector('#length').value");
      await js("document.querySelector('#length').value=36;document.querySelector('#apply')?.click()");
      await pause(150);
      const result=await js("window.__STP_STADIUM__ ? window.__STP_STADIUM__.snapshot().preset.length===36 : document.querySelector('#stats')?.textContent.includes('36')");
      await select('preset','amateur');
      return old!=='36' && result;
    });
    await select('preset','city');
    for(let i=0;i<80;i++){if(await js("!window.__STP_STADIUM__ || document.querySelector('#view').dataset.ready==='city'")) break;await pause(75);}
    await test(view+': JSON and PNG export payload',async()=>{
      return await js(`(async()=>{const out=[];const prev=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){out.push({href:this.href,name:this.download, response: fetch(this.href)})};try{document.querySelector('#export').click();document.querySelector('#shot').click();for(let i=0;i<100&&out.length<2;i++)await new Promise(r=>setTimeout(r,40));if(out.length!==2)return false;const config=await (await out[0].response).json();const png=new Uint8Array(await (await out[1].response).arrayBuffer());return out[0].name.endsWith('.json')&&out[1].name.endsWith('.png')&&Object.keys(config).length>0&&png[0]===137&&png[1]===80;}finally{HTMLAnchorElement.prototype.click=prev}})()`);
    });
    if(await js("Boolean(document.querySelector('#glb'))")) {
      await test(view+': original city gameplay contract',()=>js("(()=>{const a=window.__STP_STADIUM__.snapshot();return a.preset.id==='city'&&a.gameplay.goals.length===2&&a.gameplay.goals[0].width>4&&a.gameplay.goals[0].width<5&&a.gameplay.spawn.tunnel===null})()"));
      await test(view+': comparison overlay',()=>js("(()=>{const c=document.querySelector('#compare'),i=document.querySelector('#compare-shot');c.click();const ok=!i.hidden&&i.src.startsWith('data:image/png');c.click();return ok&&i.hidden})()"));
      await test(view+': GLB binary export',()=>js(`(async()=>{let capture;const prev=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){capture={name:this.download,response:fetch(this.href)}};try {document.querySelector('#glb').click();for(let i=0;i<150&&!capture;i++)await new Promise(r=>setTimeout(r,50));if(!capture)return false;const binary=await (await capture.response).arrayBuffer();const hdr=new DataView(binary);window.qaGLBBytes=binary.byteLength;return capture.name.endsWith('.glb')&&hdr.getUint32(0,true)===0x46546c67&&hdr.getUint32(4,true)===2&&hdr.getUint32(8,true)===binary.byteLength;} finally{HTMLAnchorElement.prototype.click=prev}})()`));
      metrics.push({view,exportCityGlbBytes:await js("window.qaGLBBytes")});
      await select('preset','amateur');
      await select('weather','mist');
      await select('detail','low');
      await test(view+': weather and low-detail set',()=>js("(()=>{const p=window.__STP_STADIUM__.snapshot().preset;return p.weather==='mist'&&p.detail==='low'})()"));
      await test(view+': local library round-trip',async()=>{
        await js("document.querySelector('#save').click()");
        await select('preset','regional');
        await js("document.querySelector('#restore').click()");
        await pause(120);
        return js("(()=>{const p=window.__STP_STADIUM__.snapshot().preset;return p.id==='amateur'&&p.weather==='mist'&&p.detail==='low'})()");
      });
    }
    await test(view+': no horizontal overflow',()=>js('document.documentElement.scrollWidth <= innerWidth+1'));
  }
  await test('No uncaught exceptions',()=>errors.length===0);
  const report={date:new Date().toISOString(),elapsedMs:Math.round(performance.now()-started),base,browser,renderer,platform:'Chromium Linux headless, SwiftShader software WebGL; not a physical phone',timing:staticRender?'Single explicit scene render only (continuous rAF disabled); no FPS measurements.':'requestAnimationFrame intervals (includes browser/software GPU); 12 steady-state samples per preset',tests,metrics,files,errors};
  await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));
  console.log(`${tests.filter(t=>t.passed).length}/${tests.length} passed; ${files.length} screenshots; ${output}`);
  if(tests.some(t=>!t.passed))process.exitCode=1;
} finally {
  ws?.close();chrome.kill();
  await pause(150);await rm(profile,{recursive:true,force:true,maxRetries:4}).catch(()=>{});
}
