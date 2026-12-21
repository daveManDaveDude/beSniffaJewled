// No live scores. A fixed two-wave turn scores 860 points. Exercise the
// actual browser and TV game, including the decoded announcement and skip.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serve}=require('../tools/local-server.cjs');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const J=require('../src/game.js');
const board=require('./cascade-board.cjs');
const root='beSinffaJewled.v1';
const tvURL='https://appassets.androidplatform.net/index.html';
const key='a'.repeat(32);
const entry={score:75460,name:'Emerald',rank:1,date:'2026-01-01T00:00:00Z'};
const deal={board:board(),level:1,progress:0,hearts:0,collected:0,score:75000,bestChain:0};

async function check(browser,tv,base) {
  const p=await browser.newPage(tv?{viewport:{width:960,height:540},offline:true}:
    {viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  p.setDefaultTimeout(12000);
  const errors=[];
  const posts=[];
  const endpoint=base+'/api/scores';
  const leaders=async()=> (await (await fetch(endpoint)).json()).scores;
  await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:entry.name,score:entry.score,key})});
  let loseReply=false,holdReply;
  p.on('pageerror',e=>errors.push(e.stack));
  const html=tv && (process.argv.includes('--preview')?fs.readFileSync('android/build/assets/index.html'):
    execFileSync('tar',['-xOf','android/build/beSinffaJewled-TV.apk','assets/index.html'],{maxBuffer:64*1024*1024}));
  await p.route('**/*',async r=>{
    const req=r.request();
    if(tv && req.url()===tvURL) return r.fulfill({contentType:'text/html',body:html});
    if(req.url()===(tv?'https://besniffajewled.davemandave.chatgpt.site/api/scores':endpoint)) {
      if(req.method()==='POST') posts.push(req.postDataJSON());
      const res=await fetch(endpoint,{method:req.method(),body:req.postData(),
        headers:{Origin:tv?'https://appassets.androidplatform.net':base,'Content-Type':'application/json'}});
      if(loseReply && req.method()==='POST') {loseReply=false;return r.abort();}
      if(holdReply && req.method()==='POST') await holdReply;
      return r.fulfill({status:res.status,headers:Object.fromEntries(res.headers.entries()),body:await res.text()});
    }
    if(!tv && req.url().startsWith(base+'/')) return r.continue();
    errors.push(req.url());return r.abort();
  });
  await p.addInitScript(()=>{
    window.cues=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(when,offset,length) {
      const cue=Object.entries(RECORD_CUES).find(([,v])=>v[0]===offset && v[1]===length);
      if(cue) {
        cues.push(cue[0]);
        window.recordAudio=this.buffer;
      }
      return start.apply(this,arguments);
    };
    window.addEventListener('load',()=>{
      const settle=Jewels.settle;
      let seed=Number(sessionStorage.seed);
      const random=()=>(seed=seed*16807%2147483647)/2147483647;
      Jewels.settle=(b,w,l,rng,chain)=>settle(b,w,l,rng===Math.random?random:rng,chain);
    });
  });
  const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k+'.board')),root);
  const keys=(...args)=>p.evaluate(list=>list.forEach(k=>window.tvKey(k)),args);
  const snap=async name=>{
    if(!process.argv.includes('--screens')) return;
    fs.mkdirSync('work/record',{recursive:true});
    await p.screenshot({path:'work/record/'+(tv?'tv-':'phone-')+name+'.png'});
  };
  const ready=()=>p.waitForSelector('#hint:enabled');
  const show=()=>p.waitForSelector('#passage[aria-label^="New high score!"]:visible');
  const prompt=()=>p.waitForSelector('#dialog[data-view="record"]:visible');
  const load=async (state={},sound={})=>{
    await p.evaluate(([root,game,sound,info])=>{
      sessionStorage.seed=game.level===17?2083563088:1;
      localStorage.setItem(root+'.board',JSON.stringify(game));
      localStorage.setItem(root+'.scores',JSON.stringify(info));
      localStorage.setItem(root+'.sound',JSON.stringify(sound));
      localStorage.removeItem(root+'.crew');
    },[root,{...deal,...state},sound,{top:entry.score,topName:entry.name}]);
    await p.reload();await ready();
    assert.equal(await p.innerText('#topScore'),'75,460');
  };
  const move=async (a=20,b=28)=>{
    if(tv) await keys(...Array(a%8).fill('right'),...Array(Math.floor(a/8)).fill('down'),'ok','down','ok');
    else {
      const box=await p.locator('#grid').boundingBox();
      for(const i of [a,b]) await p.touchscreen.tap(box.x+(J.col(i)+.5)*box.width/8,box.y+(J.row(i)+.5)*box.height/8);
    }
    await p.waitForSelector('#hint:disabled');
  };

  await p.goto(tv?tvURL:base);await ready();
  await load();
  await move();await show();
  const saved=await read();
  assert.equal(saved.score,75860);
  assert.equal(saved.bestChain,2);
  assert.equal(saved.scoreKey,undefined);
  assert.match(await p.innerText('#live'),/75,860 beats 75,460/);
  await p.waitForFunction(()=>cues.includes('burst'));
  await p.waitForTimeout(530);
  await snap('winner');
  if(tv) await keys('back');
  await prompt();
  assert.equal(await p.innerText('#recordPoints'),'75,860');
  assert.equal(await p.evaluate(()=>document.activeElement.id || document.activeElement.textContent),tv?'A':'nickname');
  assert.match(await p.innerText('#recordNote'),/public/);
  assert.ok(await p.locator('#dialog').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
  await snap('prompt');
  if(tv) await keys('back');
  else await p.tap('#return');
  await ready();
  assert.equal(posts.length,0);
  const sounds=await p.evaluate(()=>cues);
  assert.equal(sounds.filter(n=>n.startsWith('crew')).length,1);
  assert.ok(sounds.includes('launch'));
  if(!tv) assert.equal(sounds.filter(n=>n==='burst').length,11);
  assert.ok(await p.evaluate(()=>Object.values(RECORD_CUES).every(([offset,duration])=>{
    if(offset+duration>recordAudio.duration) return false;
    const samples=recordAudio.getChannelData(0),rate=recordAudio.sampleRate;
    return samples.subarray(offset*rate,(offset+duration)*rate).some(x=>Math.abs(x)>.1);
  })));
  await p.reload();await ready();
  assert.deepEqual(await read(),saved);
  assert.ok(!await p.isVisible('#passage'));
  console.log(tv?'Offline TV':'Phone','one announcement for two waves, name prompt, skip and restore passed');
  if(tv) {
    await keys('left','down','down','ok','down','down','down','down','down','right','right','ok');
    await p.waitForSelector('#passage[aria-label^="Fireworks preview"]:visible');
    await keys('ok');
    await p.waitForSelector('#guide:visible');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'fireworks');
    assert.deepEqual(await read(),saved);
    await keys('back');
    await p.context().setOffline(false);
    // A final, unplayable board still shows its score after the festivities.
    const last='7024146000456770515654312402412656156535060630211512316442421067';
    await load({level:17,score:75300,board:[...last].map(c=>({colour:+c,power:''}))},{muted:true});
    await move(11,19);await show();await p.waitForTimeout(840);
    assert.deepEqual(await p.evaluate(()=>cues),[]);
    await keys('ok');
    await prompt();
    assert.equal(posts.length,0);
    await keys('up','left','ok');
    assert.match(await p.innerText('#recordNote'),/Use 1/);
    await keys('right','right','ok','left','left','ok','down','down','down','right','ok');
    assert.equal(await p.innerText('#typedName'),'Cat');
    await snap('entered');
    await keys('up','up','up','up','right','right','ok','ok');
    await p.waitForSelector('#results:visible');
    assert.equal(await p.innerText('#finalScore'),'75,600');
    assert.match(await p.innerText('#finalStats'),/Cat .*Posted at #1/);
    assert.equal(posts.length,1);
    assert.equal((await leaders())[0].name,'Cat');
    assert.equal(await p.innerText('#topScore'),'75,600');
    await snap('result');
    console.log('Remote preview, skip, mute and record before results passed');
  } else {
    for(const score of [74600,75500]) {
      await load({score});await move();await ready();
      assert.deepEqual(await p.evaluate(()=>cues),[]);
    }
    await load({score:75460,progress:J.goal(1)-10},{cast:'classic',gentle:true});
    await move();await show();await p.waitForTimeout(900);
    assert.deepEqual(await p.evaluate(()=>cues),['classic']);
    await snap('gentle');await p.tap('#passage');
    await prompt();
    await p.fill('#nickname','<bad>');await p.tap('#publishScore');
    assert.match(await p.innerText('#recordNote'),/Use 1/);
    assert.equal(posts.length,0);
    // The database committed but the connection dropped. Enter must
    // retry this same entry, without requiring the ordinary trophy form.
    loseReply=true;
    await p.fill('#nickname','Pink   Moon');await p.tap('#publishScore');
    await p.waitForFunction(()=>document.getElementById('recordNote').textContent.includes('online'));
    assert.equal(await p.inputValue('#nickname'),'Pink Moon');
    await snap('retry');
    await p.press('#nickname','Enter');
    await p.waitForSelector('#passage[aria-label^="Level 2"]:visible');
    await p.keyboard.press('Space');await ready();
    assert.equal(posts.length,2);
    assert.deepEqual(posts[0],posts[1]);
    const table=await leaders();
    assert.equal(table.length,2);
    assert.equal(table[0].name,'Pink Moon');
    assert.equal(table[0].score,76320);
    assert.ok(table[0].date);
    assert.equal(await p.innerText('#topName'),'Pink Moon');
    await snap('posted');
    assert.equal((await read()).level,2);
    console.log('Tie, already ahead, Classic, gentle motion and level crossing passed');
    await p.tap('#settings');await p.press('#voice','Home');await p.uncheck('#gentle');await p.tap('#return');
    const beforePreview=await read();
    await p.evaluate(()=>{cues.length=0;});
    await p.tap('#help');
    await p.evaluate(()=>{
      document.getElementById('jewelDemos').addEventListener('click',()=>cues.push('stray tap'));
    });
    await p.tap('#fireworks');
    await p.waitForFunction(()=>cues.includes('burst'));
    assert.ok(!(await p.evaluate(()=>cues)).some(k=>k.startsWith('crew')));
    await p.tap('#passage');await p.waitForSelector('#guide:visible');
    assert.ok(!(await p.evaluate(()=>cues)).includes('stray tap'));
    assert.equal(await p.evaluate(()=>document.activeElement.id),'fireworks');
    assert.equal(await p.evaluate(k=>localStorage.getItem(k+'.crew'),root),null);
    assert.deepEqual(await read(),beforePreview);
    assert.equal(posts.length,2);
  }
  // Resume with the same posted game and a repeatable two-wave move.
  // Test retaking the lead, then extending it, on both input methods.
  const posted=posts[0],count=posts.length;
  await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:'Rival',score:posted.score+100,key:'b'.repeat(32)})});
  for(let i=1;i<=2;i++) {
    const {score,scoreKey}=await read();
    assert.equal(scoreKey,posted.key);
    await p.evaluate(([root,game])=>{
      sessionStorage.seed=1;
      localStorage.setItem(root+'.board',JSON.stringify(game));
      localStorage.setItem(root+'.sound','{}');
    },[root,{...deal,score,scoreKey}]);
    await p.reload();await ready();
    if(i===1) await p.waitForFunction(()=>document.getElementById('topName').textContent==='Rival');
    await move();await ready();
    const best=score+860;
    await p.waitForFunction(s=>document.getElementById('topScore').textContent===s,best.toLocaleString('en-GB'));
    assert.equal(posts.length,count+i,'One update for all waves');
    assert.deepEqual(posts.at(-1),{key:posted.key,score:best,improve:true});
    assert.equal(await p.innerText('#topName'),posted.name);
    assert.deepEqual(await p.evaluate(()=>cues),[]);
    assert.ok(!await p.isVisible('#dialog') && !await p.isVisible('#passage'));
    const table=await leaders();
    assert.equal(table.length,3);
    assert.equal(table[0].name,posted.name);
    assert.equal(table[0].score,best);
  }
  console.log(tv?'TV':'Phone','resumed, reclaimed and extended the lead silently on one entry.');
  if(!tv) {
    // An offline saved turn needs to catch up on launch. Hold its reply
    // until the next full turn finishes to test overlapping improvements.
    const baseScore=(await read()).score+30;
    await p.evaluate(([root,game])=>localStorage.setItem(root+'.board',JSON.stringify(game)),
      [root,{...deal,score:baseScore,scoreKey:posted.key}]);
    let release;
    holdReply=new Promise(resolve=>{release=resolve;});
    const sent=p.waitForRequest(r=>r.method()==='POST');
    await p.reload();await ready();await sent;
    assert.equal(posts.at(-1).score,baseScore);
    await move();await ready();
    assert.equal(posts.length,count+3,'Second turn plays without starting a parallel write');
    release();
    await p.waitForFunction(s=>document.getElementById('topScore').textContent===s,(baseScore+860).toLocaleString('en-GB'));
    assert.equal(posts.length,count+4);
    assert.equal((await leaders())[0].score,baseScore+860);
    assert.deepEqual(await p.evaluate(()=>cues),[]);
    console.log('Slow reconnect did not block play or lose the next turn.');
  }
  assert.deepEqual(errors,[]);
  await p.close();
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for(const tv of [false,true]) {
      const server=await serve();
      try {await check(browser,tv,server.base);}
      finally {server.close();}
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
