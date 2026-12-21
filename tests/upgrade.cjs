// Run after node build.cjs --site. Optionally pass the dist folder from
// an older release to exercise its real worker and shell on the same origin.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const {once}=require('node:events');
const {join,extname}=require('node:path');
const {chromium}=require('playwright');
const from=process.argv[2];
const old=from && fs.existsSync(join(from,'client/index.html'))?join(from,'client'):from;
const dist='site-publish/dist';
const worker=fs.readFileSync(join(dist,'worker.js'),'utf8');
const revision=worker.match(/const REVISION="([^"]+)"/)[1];
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json',
  '.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg'};
let release=0;
const server=http.createServer((req,res)=>{
  const path=req.url.split('?')[0].slice(1);
  if(path==='api/scores' && req.method==='GET') {
    return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({
      scores:[{name:'Opal',score:1234560,date:'2026-01-02T00:00:00Z'}]
    }));
  }
  const file=path==='' || path.endsWith('/')?path+'index.html':path;
  if(!/^(?:(?:pipsniff|assets|src)\/)?[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(file)) return res.writeHead(404).end();
  const root=release===0 && old?old:dist;
  if(!fs.existsSync(join(root,file))) return res.writeHead(404).end();
  let bytes=fs.readFileSync(join(root,file));
  if(release===0 && !old && file==='worker.js') {
    bytes=Buffer.from("self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))");
  }
  if(release===2 && ['index.html','pipsniff/index.html','worker.js'].includes(file)) {
    bytes=Buffer.from(bytes.toString().replaceAll(revision,'next-build').replace('<title>','<title>Updated '));
  }
  res.setHeader('Content-Type',types[extname(file)] || 'application/octet-stream');
  res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
  res.end(bytes);
});
async function run(){
  const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
  try {
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port+'/';
    const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:375,height:667}});
    const legacy=await context.newPage(), issues=[];
    legacy.on('pageerror',e=>issues.push(e.message));
    await legacy.goto(base);
    await legacy.waitForFunction(()=>navigator.serviceWorker.controller);
    const first={level:4,score:9970,progress:130,bestChain:3,hearts:3,gifts:2,collected:0,
      board:require('../src/game.js').fresh(4)};
    await legacy.evaluate(s=>localStorage.setItem('beSinffaJewled.v1.board',JSON.stringify(s)),first);
    await legacy.reload();
    assert.equal(await legacy.innerText('#score'),'9,970');
    release=1;
    const page=await context.newPage();
    page.on('pageerror',e=>issues.push(e.message));
    await page.goto(base+'pipsniff/');
    await page.waitForFunction(async rev=>(await caches.keys()).some(key=>key.endsWith(':'+rev)) &&
      !(await navigator.serviceWorker.getRegistration()).installing,revision);
    const phase=await page.evaluate(async()=>{
      const reg=await navigator.serviceWorker.getRegistration();
      return [reg.active?.state,!!reg.waiting,reg.scope,reg.updateViaCache];
    });
    assert.deepEqual(phase,['activated',false,base,'none']);
    await page.waitForFunction(()=>document.getElementById('topName')?.textContent==='Opal');
    assert.equal(await page.innerText('#topScore'),'1,234,560');
    assert.equal(await page.innerText('#level'),'Level 1');
    assert.equal(await page.innerText('#score'),'0');
    await page.locator('#help').tap();
    assert.equal(await page.locator('#jewelDemos button').count(),4);
    await page.locator('#return').tap();
    await page.locator('#settings').tap();
    assert.match(await page.innerText('.summary'),/Version 10\.3\.2/);
    assert.equal(await page.title(),"Rotunda's Rush");
    assert.equal(await page.inputValue('#cast'),'crew');
    assert.equal(await page.evaluate(()=>Object.values(QUIPS).flat().length),128);
    assert.ok(await page.locator('#voice').isVisible());
    assert.equal(await page.locator('.scene').count(),6);
    assert.equal(await page.locator('#spells button').count(),4);
    console.log('Updated with old tab open, fresh board, six scenes and Version 10.3.2 powers available');
    release=2;
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await page.waitForFunction(async()=>(await caches.keys()).some(key=>key.endsWith(':next-build')) &&
      (await navigator.serviceWorker.getRegistration()).active?.state==='activated');
    assert.ok(await page.locator('#options').isVisible());
    assert.doesNotMatch(await page.title(),/^Updated/);
    await page.locator('#return').tap();
    await page.waitForFunction(()=>document.title.startsWith('Updated '),null,{timeout:9000});
    await page.waitForLoadState('load');
    assert.equal(await page.innerText('#level'),'Level 1');
    assert.equal(await page.innerText('#score'),'0');
    assert.equal(await page.locator('#toast').innerText(),'');
    await context.setOffline(true);
    await legacy.reload();
    assert.equal(await legacy.innerText('#level'),'Level 1');
    assert.equal(await legacy.innerText('#topScore'),'1,234,560');
    assert.equal(await legacy.innerText('#topName'),'Opal');
    assert.equal(await legacy.locator('#jewelDemos button').count(),4);
    assert.deepEqual(issues,[]);
    console.log('Next update applied after leaving Settings, original shortcut reopened with the new game offline');
  } finally {server.close();await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
