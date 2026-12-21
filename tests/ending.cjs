// Play a real final move in both clients. Only the incoming gems are seeded.
// All scores and saves belong to these disposable local test profiles.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {chromium,webkit}=require('playwright');
const {serve}=require('../tools/local-server.cjs');
const J=require('../src/game.js');
const key='beSinffaJewled.v1.board';
const last='7024146000456770515654312402412656156535060630211512316442421067';
const two='5114477431532566022317626070240064264732006001575314364325115504';
const ready=async p=>{await p.waitForSelector('body.ready');await p.waitForSelector('#hint:enabled');};
const read=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const shot=async(p,name)=>{
  if(!process.argv.includes('--screens')) return;
  fs.mkdirSync('work/ending',{recursive:true});
  await p.screenshot({path:'work/ending/'+name+'.png'});
};
async function prepare(p,url,errors){
  p.on('pageerror',error=>errors.push(error.message));
  await p.addInitScript(()=>{
    window.addEventListener('load',()=>{
      let seed=Number(sessionStorage.getItem('incoming'));
      const settle=Jewels.settle;
      const rng=()=>((seed=seed*16807%2147483647)/2147483647);
      Jewels.settle=(board,wave,level,_,chain)=>settle(board,wave,level,rng,chain);
    });
  });
  await p.goto(url);await ready(p);
}
async function load(p,config={},layout=last){
  const state={level:17,progress:0,score:87000,collected:0,starlight:4,hearts:0,gifts:0,bestChain:2,
    board:[...layout].map(c=>({colour:+c,power:''})),...config};
  await p.evaluate(([k,s,seed])=>{
    localStorage.setItem(k,JSON.stringify(s));
    sessionStorage.setItem('incoming',seed);
  },[key,state,layout===last?2083563088:1931314400]);
  await p.reload();await ready(p);
}
async function settled(p){
  await p.waitForSelector('#hint:disabled',{timeout:4000});
  await ready(p);
}
async function move(p,a=11,b=19) {
  const box=await p.locator('#grid').boundingBox();
  for(const i of [a,b]) await p.touchscreen.tap(box.x+(J.col(i)+.5)*box.width/8,box.y+(J.row(i)+.5)*box.height/8);
  await settled(p);
}
async function checkEnd(p){
  await p.waitForSelector('#dialog[open] #results:visible');
  assert.equal(await p.innerText('#heading'),'Game over');
  assert.equal(await p.innerText('#finalScore'),'87,300');
  assert.equal(await p.innerText('#finalStats'),'Level 17 · Best cascade ×3');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'finalScores');
  assert.ok(await p.locator('#dialog').evaluate(d=>d.scrollHeight<=d.clientHeight+1));
  const game=await read(p);
  assert.ok(J.boardStatus(game).over);
  assert.equal(game.score,87300);
  assert.equal(game.starlight,4);
  assert.equal(game.hearts,2);
  return game;
}
async function phone(browser,base,errors){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await prepare(p,base,errors);
  await load(p,{level:16});
  assert.equal(await p.isVisible('#swaps'),false);
  await move(p);
  assert.equal((await read(p)).score,87300);
  assert.ok(J.hint(await read(p)),'protected shuffle');
  await load(p,{level:16,progress:J.goal(16)-30});
  const play=move(p);
  await p.tap('#passage');await play;
  assert.equal((await read(p)).level,17);
  assert.ok(J.hint(await read(p)),'arrive with an option');
  assert.match(await p.textContent('#toast'),/No more shuffles/);
  await load(p,{hearts:5});
  await move(p);
  const gift=await read(p);
  assert.equal(gift.gifts,1);
  assert.equal(J.boardStatus(gift).moves,1);
  assert.ok(!await p.isVisible('#dialog'));
  await load(p,{},two);
  assert.equal(await p.innerText('#swaps'),'2 swaps');
  await move(p,41,42);
  assert.equal(await p.innerText('#swaps'),'1 swap');
  assert.match(await p.textContent('#toast'),/One swap available/);
  await load(p);
  await move(p,1,2);
  assert.equal((await read(p)).score,87000);
  assert.equal(await p.innerText('#swaps'),'1 swap');
  await shot(p,'phone-last');
  await move(p);
  const final=await checkEnd(p);
  await shot(p,'phone-finish');
  await p.tap('#return');
  assert.equal(await p.innerText('#hint'),'Results');
  assert.ok(await p.isDisabled('#magic'));
  await p.keyboard.press('p');
  assert.ok(!await p.isVisible('#dialog'));
  await p.tap('#grid');await checkEnd(p);
  await p.reload();await ready(p);
  assert.deepEqual(await checkEnd(p),final);
  await p.tap('#finalScores');await p.waitForSelector('#publishScore:enabled');
  await p.fill('#nickname','Garnet');await p.tap('#publishScore');
  await p.waitForSelector('#leaderRows .mine');
  assert.equal(await p.locator('#leaderRows td').last().textContent(),'87,300');
  await p.tap('#return');await checkEnd(p);
  await p.tap('#finalNew');
  assert.ok(await p.isVisible('#postedWarning'));
  await p.tap('#return');await checkEnd(p);
  await p.tap('#finalNew');await p.tap('#new');await ready(p);
  const first=await read(p);
  assert.equal(first.level,1);
  assert.equal(await p.innerText('#hint'),'Hint');
  assert.ok(await p.isEnabled('#magic'));
  assert.equal(await p.isVisible('#swaps'),false);
  await p.reload();await ready(p);
  assert.deepEqual(await read(p),first);
  await p.tap('#settings');await p.tap('#restart');await p.tap('#new');await ready(p);
  const second=await read(p);
  assert.notDeepEqual(second.board.map(g=>g.colour),first.board.map(g=>g.colour));
  assert.ok(J.hint(second));
  await shot(p,'second-deal');
  await p.reload();await ready(p);
  assert.deepEqual(await read(p),second);
  await p.close();
  console.log('Phone: protected 16, safe crossing, earned pair, warning, invalid move, final cascade, reopen, post and restart passed.');
}
async function tv(browser,errors){
  const p=await browser.newPage({viewport:{width:960,height:540},offline:true,deviceScaleFactor:2});
  const origin='https://appassets.androidplatform.net/index.html';
  const html=process.argv.includes('--preview')?fs.readFileSync('android/build/assets/index.html'):
    execFileSync('tar',['-xOf','android/build/beSinffaJewled-TV.apk','assets/index.html'],{maxBuffer:64*1024*1024});
  await p.route('**/*',r=>r.request().url()===origin?r.fulfill({contentType:'text/html',body:html}):r.abort());
  await prepare(p,origin,errors);
  const keys=(...list)=>p.evaluate(list=>list.map(k=>window.tvKey(k)),list);
  await load(p);
  await shot(p,'tv-last');
  await keys('down','right','right','right','ok','down','ok');
  await settled(p);
  await checkEnd(p);
  await shot(p,'tv-finish');
  await keys('back');await shot(p,'tv-board');
  assert.match(await p.innerText('#tvTips'),/OK results/);
  await keys('back');
  assert.ok(await p.isVisible('#tvMenu'));
  assert.ok(!await p.isVisible('[data-action=magic]'));
  await keys('back','ok');await checkEnd(p);
  await p.reload();await ready(p);await checkEnd(p);
  await keys('down','ok');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'return');
  await keys('ok');await checkEnd(p);
  await keys('down','ok','up','ok');
  assert.equal((await read(p)).score,0);
  assert.equal(await p.innerText('#level'),'Level 1');
  await keys('back','ok');assert.ok(await p.isVisible('#options'));
  await p.close();
  console.log('TV: finish, inspect board, menu, reload, cancel, confirmed reset and Settings passed.');
}
(async()=>{
  const safari=process.argv.includes('--webkit');
  const browser=safari?await webkit.launch():await chromium.launch({channel:process.env.BROWSER||'chrome'});
  const server=await serve();
  const errors=[];
  try {
    await phone(browser,server.base,errors);
    if(!safari) await tv(browser,errors);
    assert.deepEqual(errors,[]);
  } finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
