// Serve only the runtime files in the new archive, on loopback, in a new
// browser profile. No packaging secrets or filesystem paths are served.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const {extname}=require('node:path');
const {once}=require('node:events');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const J=require('../src/game.js');
const archive='besniffajewled-site.tar';
function get(file) {
  const data=execFileSync('tar',['-xOf',archive,'dist/'+file],{maxBuffer:25*1024*1024,windowsHide:true});
  assert.ok(data.equals(fs.readFileSync('site-publish/dist/'+file)),file+' differs from the website');
  return data;
}
const mime={'.css':'text/css','.js':'application/javascript','.webp':'image/webp','.png':'image/png',
  '.mp3':'audio/mpeg','.html':'text/html','.webmanifest':'application/manifest+json'};
const html=get('index.html');
const files=new Map([['/',html],['/index.html',html],['/worker.js',get('worker.js')]]);
const personal=get('pipsniff/index.html');
files.set('/pipsniff/',personal);
files.set('/pipsniff/index.html',personal);
assert.ok(personal.toString().includes('data-start="pipsniff"'));
for(const [,asset] of html.toString().matchAll(/(?:src|href)="((?:src|assets)\/[^"]+)"/g)) {
  const name=asset.split('?')[0];
  assert.match(name,/^(assets|src)\/[\w-]+\.(mp3|webp|png|js|css)$/);
  files.set('/'+asset,get(name));
}
const url=html.toString().match(/rel="manifest" href="([^"]+)"/)[1];
const manifest=get('game.webmanifest');
files.set('/'+url,manifest);
const install=JSON.parse(manifest.toString());
assert.equal(install.display,'standalone');
assert.equal(install.name,"Rotunda's Rush");
assert.equal(install.short_name,install.name);
for(const page of [html,personal]){
  assert.ok(page.toString().includes("<title>Rotunda's Rush</title>"));
  assert.ok(page.toString().includes("alt=\"Rotunda's Rush\""));
}
for(const icon of install.icons) {
  assert.match(icon.src,/^assets\/app-(192|512)\.png\?v=[\da-f]+$/);
  files.set('/'+icon.src,get(icon.src.split('?')[0]));
}
let connected=true;
const server=http.createServer((req,res)=>{
  if(!connected) {req.socket.destroy();return;}
  if(req.url==='/favicon.ico') return res.writeHead(204).end();
  if(req.url==='/api/scores' && req.method==='GET') {
    return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({
      scores:[{name:'Ruby',score:75460,date:'2026-01-01T00:00:00Z'}]
    }));
  }
  const body=files.get(req.url);
  if (!body) return res.writeHead(404).end();
  const ext=req.url.endsWith('/')?'.html':extname(req.url.split('?')[0]);
  res.setHeader('Content-Type',mime[ext]);
  res.setHeader('Accept-Ranges','bytes');
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  if (range) {
    const a=Number(range[1]), b=range[2]?Number(range[2]):body.length-1;
    res.setHeader('Content-Range','bytes '+a+'-'+b+'/'+body.length);
    res.setHeader('Content-Length',b-a+1);
    res.writeHead(206).end(body.subarray(a,b+1));
  } else res.end(body);
});
async function test() {
  const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
  try {
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port+'/';
    const p=await browser.newPage({viewport:{width:853,height:393},isMobile:true,hasTouch:true,deviceScaleFactor:2,
      reducedMotion:'reduce'});
    const issues=[];
    p.on('pageerror',e=>issues.push(e.message));
    p.on('response',r=>{if(!r.ok())issues.push(r.status()+' '+r.url());});
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.goto(base);
    await p.waitForFunction(()=>navigator.serviceWorker.controller,{},{timeout:10000});
    await p.waitForFunction(()=>document.getElementById('topScore').textContent==='75,460');
    assert.equal(await p.innerText('#topName'),'Ruby');
    assert.equal(await p.innerText('#score'),'0');
    assert.ok(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches));
    assert.equal(await p.locator('#gentle').isChecked(),false,'New players start with full effects');
    assert.equal(await p.locator('body.gentle').count(),0);
    const backend=await p.locator('#jewels').isVisible();
    assert.equal(await p.inputValue('#renderer'),'full');
    assert.equal(await p.isEnabled('#renderer'),backend);
    assert.ok(await p.evaluate(()=>Array.from(document.images).every(i=>i.naturalWidth>0)));
    await p.locator('#hint').tap();
    await p.waitForFunction(()=>document.getElementById('ambience').currentTime>.1);
    assert.ok(await p.evaluate(()=>document.getElementById('ambience').duration>470));
    await p.locator('#settings').tap();
    if(backend) await p.selectOption('#renderer','hybrid');
    await p.locator('#piece').tap();
    await p.waitForFunction(()=>document.getElementById('ambience').currentTime>235.75);
    await p.locator('#return').tap();
    const original=await p.evaluate(()=>JSON.parse(localStorage.getItem('beSinffaJewled.v1.board')));
    async function followHint(game) {
      const g=await p.locator('#grid').boundingBox(),{a,b}=J.hint(game);
      for(const i of [a,b]) await p.touchscreen.tap(g.x+(i%8+.5)*g.width/8,g.y+(Math.floor(i/8)+.5)*g.height/8);
    }
    await followHint(original);
    await p.waitForSelector('#hint:disabled');
    await p.setViewportSize({width:393,height:853});
    await p.waitForSelector('#hint:enabled',{timeout:25000});
    const score=await p.innerText('#score');
    assert.ok(Number(score.replaceAll(',',''))>0);
    const heard=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('beSinffaJewled.v1.crew')));
    const firstJoke=await heard();
    assert.equal(firstJoke.length,1);
    connected=false;
    await p.context().setOffline(true);
    const page=await p.reload();
    assert.ok(page.fromServiceWorker(),'Offline game shell did not come from the worker');
    assert.equal(await p.innerText('#topScore'),'75,460','Offline play retains the shared target');
    assert.equal(await p.innerText('#topName'),'Ruby');
    assert.equal(await p.inputValue('#renderer'),backend?'hybrid':'full');
    assert.equal(await p.innerText('#score'),score);
    assert.deepEqual(await heard(),firstJoke);
    await p.waitForFunction(()=>document.getElementById('ambience').currentTime>235);
    const from=await p.evaluate(()=>document.getElementById('ambience').currentTime);
    await p.locator('#hint').tap();
    await p.waitForFunction(t=>document.getElementById('ambience').currentTime>t+.12,from);
    const range=await p.evaluate(async()=>{
      const src=document.getElementById('ambience').src;
      const r=await fetch(src,{headers:{Range:'bytes=1600-1711'}});
      return [r.status,(await r.arrayBuffer()).byteLength];
    });
    assert.deepEqual(range,[206,112]);
    assert.ok(await p.evaluate(()=>Array.from(document.images).every(i=>i.naturalWidth>0)));
    // Even offline, the new entry must not pick up the original board.
    const fresh=await p.goto(base+'pipsniff/');
    assert.ok(fresh.fromServiceWorker());
    assert.equal(await p.innerText('#score'),'0');
    assert.equal(await p.innerText('#level'),'Level 1');
    assert.equal(await p.innerText('#topScore'),'75,460','Both entry routes share the same target');
    assert.equal(await p.innerText('#topName'),'Ruby');
    const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('beSinffaJewled.v1.pipsniff.board')));
    const opening=await state();
    assert.notDeepEqual(opening.board.map(g=>g.colour),original.board.map(g=>g.colour));
    assert.deepEqual(opening.board.map(g=>g.power).filter(Boolean).sort(),['flame','nova','star']);
    assert.equal(await p.innerText('#toast'),'Welcome, Pipsniff!');
    await p.locator('#settings').tap();
    assert.match(await p.innerText('.summary'),/Version 10\.2\.1/);
    assert.equal(await p.inputValue('#renderer'),backend?'hybrid':'full');
    if(backend) await p.selectOption('#renderer','full');
    assert.equal(await p.locator('#gentle').isChecked(),false);
    await p.locator('#gentle').tap();
    await p.locator('#return').tap();
    await followHint(opening);
    await p.waitForSelector('#hint:disabled');
    await p.waitForSelector('#hint:enabled',{timeout:25000});
    const firstTurn=await state();
    assert.ok(firstTurn.score>0);
    const secondJoke=await heard();
    assert.equal(secondJoke.length,2);
    assert.equal(secondJoke[0],firstJoke[0]);
    assert.notEqual(secondJoke[1],firstJoke[0]);
    await p.reload();
    assert.deepEqual(await state(),firstTurn);
    assert.deepEqual(await heard(),secondJoke);
    assert.ok(await p.locator('#gentle').isChecked(),'An explicit Gentle motion choice survives reload');
    assert.equal(await p.inputValue('#renderer'),'full');
    await p.locator('#settings').tap();
    await p.locator('#gentle').tap();
    await p.locator('#return').tap();
    assert.equal(await p.innerText('#score'),firstTurn.score.toLocaleString('en-GB'));
    await p.goto(base);
    assert.equal(await p.locator('#gentle').isChecked(),false);
    assert.equal(await p.innerText('#score'),firstTurn.score.toLocaleString('en-GB'));
    const previous=await p.evaluate(()=>JSON.parse(localStorage.getItem('beSinffaJewled.v1.board')));
    assert.equal(previous.score.toLocaleString('en-GB'),score);
    assert.deepEqual(issues,[]);
    console.log('Archive matches website. Verified',files.size,'resources, audio, touch, rotation, offline relaunch, seeking, fresh start and saved progress on',
      browser.version(),backend?'WebGL':'Canvas');
  } finally {
    await browser.close();
    server.close();
  }
}
test().catch(e=>{console.error(e);process.exitCode=1;});
