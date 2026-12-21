// Full UI and server integration with a new, local database per run.
// Both clients use the public protocol. No test entry reaches production.
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const {serve}=require('../tools/local-server.cjs');
const J=require('../src/game.js');
const key='beSinffaJewled.v1.board';
const read=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const save=(p,game)=>p.evaluate(([key,game])=>localStorage.setItem(key,JSON.stringify(game)),[key,game]);
const ready=async p=>{await p.waitForSelector('body.ready');await p.waitForSelector('#hint:enabled');};
const stars=p=>p.textContent('#balance');
const state=(level,n=6)=>({level,board:J.fresh(level),progress:0,score:65000,bestChain:4,hearts:0,gifts:0,
  collected:0,lit:[],second:0,starlight:n});
async function tapCell(p,i){
  const box=await p.locator('#grid').boundingBox();
  await p.touchscreen.tap(box.x+(i%8+.5)*box.width/8,box.y+(Math.floor(i/8)+.5)*box.height/8);
}
async function exercise(p,base){
  await p.goto(base);await ready(p);
  await p.waitForFunction(()=>navigator.serviceWorker.controller);
  await p.tap('#scores');
  await p.waitForFunction(()=>document.getElementById('scoreStatus').textContent.startsWith('Be the first'));
  assert.equal(await p.textContent('#topScore'),'—');
  assert.equal(await p.textContent('#topName'),'');
  assert.ok(await p.isDisabled('#publishScore'));
  await p.tap('#return');
  const small=state(1,0);
  small.progress=J.goal(1)-10;small.score=1490;
  await save(p,small);await p.reload();await ready(p);
  await p.tap('#magic');
  assert.equal(await p.locator('#spells button:disabled:visible').count(),3);
  await p.tap('#return');
  const m=J.bestMove(small.board);
  await tapCell(p,m.a);await tapCell(p,m.b);
  await p.waitForSelector('#passage:visible');
  assert.equal((await read(p)).starlight,1);
  await p.tap('#passage');await ready(p);
  assert.match(await p.textContent('#toast'),/Star unlocked/);
  assert.equal(await stars(p),'1');
  await p.tap('#magic');
  assert.equal(await p.locator('#spells button:enabled').count(),1);
  await p.tap('[data-power=star]');await p.tap('#magic');
  assert.equal((await read(p)).starlight,1);
  await p.reload();await ready(p);
  const s=state(11);
  s.board[26].power='star';
  s.lit=[J.quest(11).cells[0]];
  await save(p,s);await p.reload();await ready(p);
  assert.equal(await p.locator('.seal').count(),7);
  assert.equal(await p.innerText('#quest'),'Seals 1 / 8');
  await p.tap('#quest');
  assert.equal(await p.locator('#spells button:enabled').count(),3);
  await p.tap('[data-power=supernova]');
  await tapCell(p,26);
  assert.equal((await read(p)).starlight,6,'Cannot replace an existing special');
  assert.equal(await stars(p),'×','An invalid target leaves the wand armed');
  await tapCell(p,27);await ready(p);
  assert.equal(await stars(p),'3');
  const made=await read(p);
  assert.equal(made.board[27].power,'supernova');
  assert.equal(made.board[27].colour,s.board[27].colour);
  assert.equal(made.score,s.score);
  assert.equal(made.hearts,s.hearts);
  await p.reload();await ready(p);
  assert.equal(await stars(p),'3');
  await tapCell(p,26);await tapCell(p,27);
  await p.waitForSelector('#hint:disabled');await ready(p);
  const next=await read(p);
  assert.ok(next.score>s.score && (next.level>11 || next.collected>1));
  console.log('Level reward, unlock, cancellation, seal progress, casting and a real combo passed.');
  const high=state(14,4);
  const common=Array.from({length:8},(_,i)=>i).sort((a,b)=>
    high.board.filter(g=>g.colour===b).length-high.board.filter(g=>g.colour===a).length)[0];
  const [keep,choose]=high.board.map((g,i)=>g.colour===common?i:-1).filter(i=>i>=0);
  high.board[keep].power='star';
  await save(p,high);await p.reload();await ready(p);
  assert.equal(await p.locator('.seal.double').count(),2);
  await p.tap('#magic');await p.tap('[data-power=wildfire]');await tapCell(p,choose);await ready(p);
  const fire=await read(p);
  assert.equal(fire.starlight,0);
  assert.equal(fire.board[keep].power,'star');
  assert.ok(fire.board.every((g,i)=>g.colour!==common || i===keep || g.power==='flame'));
  await save(p,next);await p.reload();await ready(p);
  await p.tap('#settings');
  for(const value of ['0','1','2','3','4','5','auto']) {
    await p.selectOption('#landscape',value);
    await p.waitForTimeout(75);
    assert.equal(await p.locator('.scene.visible').count(),1);
  }
  await p.tap('#return');
  await p.tap('#scores');
  await p.waitForSelector('#publishScore:enabled');
  await p.fill('#nickname','Star <b>');
  await p.tap('#publishScore');
  assert.match(await p.innerText('#scoreStatus'),/Use 1/);
  await p.fill('#nickname','Moonstone');
  await p.tap('#publishScore');
  await p.waitForSelector('#leaderRows .mine');
  assert.equal(await p.textContent('#topName'),'Moonstone');
  await p.fill('#nickname','Silver Fox');
  await p.tap('#publishScore');
  await p.waitForFunction(()=>document.getElementById('topName').textContent==='Silver Fox');
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('beSinffaJewled.v1.scores')).topName),
    'Silver Fox','A name change with unchanged points updates the offline record too');
  const row=await p.locator('#leaderRows td').allTextContents();
  assert.deepEqual(row.slice(0,2),['1','Silver Fox']);
  assert.equal(row[3],next.score.toLocaleString('en-GB'));
  assert.equal(await p.textContent('#topScore'),row[3]);
  assert.match(row[2],/\d+ \w+ \d+/);
  assert.ok(await p.isDisabled('#publishScore'));
  await p.tap('#return');
  await p.reload();await ready(p);await p.tap('#scores');
  await p.waitForSelector('#leaderRows .mine');
  assert.equal(await p.inputValue('#nickname'),'Silver Fox');
  await p.tap('#return');
  await p.context().setOffline(true);
  await p.tap('#scores');
  await p.waitForFunction(()=>document.getElementById('scoreStatus').textContent.includes('online'));
  assert.equal(await p.textContent('#topScore'),row[3],'A failed lookup keeps the last known target');
  assert.equal(await p.textContent('#topName'),'Silver Fox');
  await p.tap('#return');
  const {a,b}=J.hint(await read(p));
  await tapCell(p,a);await tapCell(p,b);await p.waitForSelector('#hint:disabled');await ready(p);
  await p.context().setOffline(false);
  await p.tap('#score');await p.waitForSelector('#publishScore:enabled');await p.tap('#publishScore');
  await p.waitForFunction(()=>document.getElementById('scoreStatus').textContent.includes('Posted at'));
  assert.equal(await p.locator('#leaderRows tr').count(),1);
  assert.equal(await p.locator('#leaderRows td').last().innerText(),(await read(p)).score.toLocaleString('en-GB'));
  assert.equal(await p.textContent('#topScore'),(await read(p)).score.toLocaleString('en-GB'));
  console.log('All landscapes, public submission, offline play, name memory and score improvement passed.');
}
async function remote(browser,base,errors){
  const origin='https://appassets.androidplatform.net/index.html';
  const apk='android/build/beSinffaJewled-TV.apk';
  const html=process.argv.includes('--preview')?fs.readFileSync('android/build/assets/index.html'):
    execFileSync('tar',['-xOf',apk,'assets/index.html'],{maxBuffer:64*1024*1024});
  const tv=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:2,userAgent:'Android WebView PippaTV/1'});
  const records=new Map([[key,JSON.stringify(state(9))]]);
  tv.on('dialog',async d=>{
    const field=d.message(),value=d.defaultValue();
    if(value) records.set(field,value);
    await d.accept(value?'saved':records.get(field)||'');
  });
  tv.on('pageerror',e=>errors.push(e.message));
  await tv.route('**/*',async r=>{
    const req=r.request();
    if(req.url()===origin) return r.fulfill({contentType:'text/html',body:html});
    if(req.url()==='https://besniffajewled.davemandave.chatgpt.site/api/scores') {
      const reply=await fetch(base+'/api/scores',{method:req.method(),body:req.postData(),
        headers:{Origin:'https://appassets.androidplatform.net','Content-Type':'application/json'}});
      return r.fulfill({status:reply.status,headers:Object.fromEntries(reply.headers.entries()),body:await reply.text()});
    }
    errors.push(req.url());return r.abort();
  });
  const keys=(...list)=>tv.evaluate(list=>list.map(k=>window.tvKey(k)),list);
  await tv.goto(origin);await ready(tv);
  await tv.waitForFunction(()=>document.getElementById('topScore').textContent!=='—');
  const target=await tv.innerText('#topScore');
  assert.equal(await tv.innerText('#topName'),'Silver Fox');
  assert.ok(Number(target.replaceAll(',',''))>65000,'TV shows the other player’s best before opening the table');
  assert.equal(await tv.innerText('#score'),'65,000');
  await keys('left','up');
  assert.equal(await tv.evaluate(()=>document.activeElement.id),'quest');
  await keys('ok');
  assert.ok(await tv.isVisible('#powers'));
  await keys('back','back','down','down','down','ok');
  await tv.waitForSelector('#leaderRows td');
  assert.equal(await tv.locator('#leaderRows td').nth(1).innerText(),'Silver Fox');
  await keys('down','ok');assert.ok(await tv.isVisible('#namePad'));
  // C, a, t. Wrap from the top to the editing keys and choose Done.
  await keys('right','right','ok','left','left','ok','down','down','down','right','ok');
  assert.equal(await tv.textContent('#typedName'),'Cat');
  await keys('up','up','up','up','right','right','ok');
  assert.equal(await tv.inputValue('#nickname'),'Cat');
  await keys('ok');
  await tv.waitForSelector('#leaderRows .mine');
  assert.equal(await tv.locator('#leaderRows tr').count(),2);
  assert.equal(JSON.parse(records.get('beSinffaJewled.v1.scores')).name,'Cat');
  assert.equal(await tv.textContent('#topScore'),target,'Posting a lower score leaves the leader in place');
  assert.equal(await tv.textContent('#topName'),'Silver Fox','The local nickname is separate from the leader');
  assert.equal(JSON.parse(records.get('beSinffaJewled.v1.scores')).topName,'Silver Fox');
  await keys('back','back','left','right','ok','down','ok');
  assert.ok(await tv.isVisible('#magic.armed'));
  await keys('back');
  assert.equal(await stars(tv),'6');
  await keys(...Array(8).fill('left'),'right','ok','down','ok','ok');
  await ready(tv);
  assert.equal(JSON.parse(records.get(key)).starlight,5);
  assert.equal(await stars(tv),'5');
  assert.equal(await tv.innerText('#score'),'65,000');
  await keys('back','down','ok');
  assert.ok(await tv.isVisible('#postedWarning'));
  await keys('up','ok');
  await ready(tv);
  const restarted=JSON.parse(records.get(key));
  assert.equal(restarted.level,1);
  assert.equal(restarted.score+restarted.progress+restarted.collected+restarted.starlight,0);
  assert.equal(restarted.scoreKey,undefined);
  assert.equal(JSON.parse(records.get('beSinffaJewled.v1.scores')).name,'Cat');
  console.log('TV remote high scores, name pad, shared board, cancellation and casting passed.');
  await tv.close();
}
(async()=>{
  const server=await serve();
  const safari=process.argv.includes('--webkit');
  const browser=safari?await webkit.launch():await chromium.launch({channel:process.env.BROWSER||'chrome'});
  try {
    const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await exercise(p,server.base);
    if(safari) {assert.deepEqual(errors,[]);return;}
    await remote(browser,server.base,errors);
    await p.tap('#refreshScores');await p.waitForSelector('#leaderRows tr:nth-child(2)');
    await p.tap('#return');await p.tap('#settings');await p.tap('#restart');
    assert.ok(await p.isVisible('#postedWarning'));
    await p.tap('#beforeReset');await p.waitForSelector('#removeScore:enabled');
    await p.tap('#removeScore');await p.tap('#removeScore');
    await p.waitForFunction(()=>!document.querySelector('#leaderRows tr:nth-child(2)'));
    assert.equal(await p.locator('#leaderRows td').nth(1).innerText(),'Cat');
    assert.equal(await p.textContent('#topScore'),'65,000','Removing the leader promotes the next posted score');
    assert.equal(await p.textContent('#topName'),'Cat');
    await p.tap('#return');await p.tap('#settings');await p.tap('#restart');
    assert.equal(await p.isVisible('#postedWarning'),false);
    await p.tap('#new');
    const fresh=await read(p);
    assert.equal(fresh.level,1);assert.equal(fresh.starlight,0);assert.equal(fresh.scoreKey,undefined);
    assert.equal(await p.textContent('#topScore'),'65,000');
    assert.equal(await p.textContent('#topName'),'Cat');
    await p.tap('#scores');await p.waitForSelector('#leaderRows td');
    assert.equal(await p.inputValue('#nickname'),'Silver Fox');
    assert.equal(await p.isVisible('#removeScore'),false);
    assert.deepEqual(errors,[]);
    console.log('Removing only this entry, new game and retained nickname passed.');
  } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
