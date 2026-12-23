// Real browser rendering, simulated touch / controller inputs and motors.
// Run after building. Optional screenshots are confined to the work directory.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const {pathToFileURL}=require('node:url');
const J=require('../src/game');
const port=Number(process.env.PREVIEW_PORT);
const url=port?'http://127.0.0.1:'+port+'/':pathToFileURL('beSinffaJewled.html').href;
const key='beSinffaJewled.v1.board';
const issues=[];
const shots=process.argv.includes('--screens');
async function pageFor(browser,options={}) {
  const p=await browser.newPage({offline:!port,viewport:{width:1280,height:720},...options});
  p.on('pageerror',err=>issues.push(err.message));
  p.setDefaultTimeout(10000);
  return p;
}
async function shot(p,name) {
  if(!shots) return;
  fs.mkdirSync('work',{recursive:true});
  await p.screenshot({path:'work/'+name+'.png'});
}
function state() {
  const plain=require('./cascade-board.cjs')().map(g=>({...g,power:''}));
  return {level:3,progress:160,score:1560,collected:0,bestChain:2,
    board:plain};
}
const read=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
async function restore(p,s) {
  await p.evaluate(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[key,s]);
  await p.reload();
  await p.waitForTimeout(130);
}
const settle=p=>p.waitForSelector('#hint:enabled',{timeout:20000});
async function controller(browser) {
  const p=await pageFor(browser);
  // Verify routing to the standard-layout API independently of the OS.
  await p.addInitScript(()=>{
    window.rumbles=[];
    window.pad={
      connected:true,index:2,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false})),
      vibrationActuator:{playEffect:async(name,params)=>rumbles.push({name,...params}),reset:async()=>{}}
    };
    Object.defineProperty(navigator,'getGamepads',{value:()=>[null,null,pad]});
  });
  await p.goto(url);
  await restore(p,{...await read(p),board:require('./cascade-board.cjs')()});
  await p.bringToFront();
  await p.waitForSelector('#padKeys:not([hidden])',{state:'attached'});
  const push=async n=>p.evaluate(async b=>{
    const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    pad.buttons[b].pressed=true;await wait();pad.buttons[b].pressed=false;await wait();
  },n);
  await push(8);
  assert.ok(await p.locator('#guide').isVisible());
  await push(1);await push(9);
  assert.ok(await p.locator('#options').isVisible());
  assert.ok(await p.locator('#vibrationOption').isVisible());
  const music=Number(await p.locator('#music').inputValue());
  await push(13);await push(14);
  assert.equal(Number(await p.locator('#music').inputValue()),music-5);
  await push(1);
  await push(2);
  await push(0);
  assert.match(await p.textContent('#live'),/Selected/);
  await push(13);await push(0);await settle(p);
  const s=await read(p);
  assert.ok(s && s.score>=440 && s.hearts===2);
  const rumbles=await p.evaluate(()=>rumbles);
  assert.ok(rumbles.some(r=>r.name==='dual-rumble' && r.strongMagnitude>.25));
  assert.ok(rumbles.every(r=>r.duration<175 && r.weakMagnitude<=1));
  await push(2);
  const pair=J.bestMove(s.board);
  await p.evaluate(d=>{pad.axes[d===8?3:2]=1;},pair.b-pair.a);
  await p.waitForSelector('#hint:disabled');
  await p.evaluate(()=>{pad.axes=[0,0,0,0];});
  await settle(p);
  assert.ok((await read(p)).score>s.score);
  await p.evaluate(()=>{pad.connected=false;});
  await p.waitForFunction(()=>document.getElementById('padKeys').hidden);
  await p.close();
  console.log('Standard controller routing, controller menus, right stick, dual-rumble and disconnect passed');
}
async function levelNine(browser) {
  const p=await pageFor(browser,{viewport:{width:392,height:697},hasTouch:true,isMobile:true,deviceScaleFactor:3});
  await p.goto(url);
  // Reproduce the Level 9 report on a phone. Invalid taps must leave the
  // entire turn untouched, including the heart meter and colour quest.
  const layout='07334037 32711300 21120642 45065315 61636746 12740411 20255374 56130436';
  const report={...state(),level:9,progress:3390,collected:13,score:26680,hearts:0,gifts:4,
    board:[...layout.replaceAll(' ','')].map(n=>({colour:+n,power:''}))};
  report.board[1].power='row';
  report.board[42].power=report.board[43].power='nova';
  await restore(p,report);
  if(shots) await p.waitForTimeout(850);
  await shot(p,'level-nine-'+browser.browserType().name());
  const r=await p.locator('#grid').boundingBox();
  assert.ok(r.width>360 && Math.abs(r.width-r.height)<1);
  const tap=i=>p.touchscreen.tap(r.x+(J.col(i)+.5)*r.width/8,r.y+(J.row(i)+.5)*r.height/8);
  for(const i of [0,2,9]) {
    await tap(1);await tap(i);await settle(p);
    assert.match(await p.textContent('#live'),/No match/);
    assert.deepEqual(await read(p),report);
    assert.equal(await p.textContent('#score'),'26,680');
    assert.equal(await p.getAttribute('#hearts','aria-valuenow'),'0');
    assert.equal(await p.textContent('#quest span'),'13 / 14');
  }
  await p.locator('#hint').tap();
  assert.match(await p.textContent('#live'),/Nova, row 6, column 3.*Nova, row 6, column 4/);
  await tap(42);await tap(43);await settle(p);
  assert.ok((await read(p)).score>=report.score+630);
  console.log('Level 9 Comet bounced back in all directions. The two Novas combined.');
  const stuck={...report,board:Array.from({length:64},(_,i)=>({colour:(J.row(i)+J.col(i))%6,power:''}))};
  stuck.board[1].power='row';
  await restore(p,stuck);
  const replay=await read(p);
  assert.ok(J.bestMove(replay.board));
  assert.equal(replay.score,report.score);
  assert.ok(replay.board.some(g=>g.power==='row'));
  await p.close();
}
async function touch(browser) {
  const p=await pageFor(browser,{viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:2});
  await p.addInitScript(()=>{
    window.pulses=[];
    Object.defineProperty(navigator,'vibrate',{value:v=>{pulses.push(v);return true;}});
  });
  await p.goto(url);
  await restore(p,state());
  assert.equal(await p.getAttribute('#track','aria-valuemax'),'1000');
  assert.equal(await p.getAttribute('#hearts','aria-valuenow'),'6');
  const g=await p.locator('#grid').boundingBox();
  const xy=i=>[g.x+(i%8+.5)*g.width/8,g.y+(Math.floor(i/8)+.5)*g.height/8];
  const client=await p.context().newCDPSession(p);
  const swipe=async (a,b,cancel=false)=>{
    const [x,y]=xy(a),[u,v]=xy(b);
    const send=(type,t)=>client.send('Input.dispatchTouchEvent',{type,
      touchPoints:t===null?[]:[{x:x+(u-x)*t,y:y+(v-y)*t}]});
    await send('touchStart',0);
    await send('touchMove',.19);
    if(cancel) return send('touchCancel',null);
    await send('touchMove',.75);await send('touchEnd',null);
  };
  await swipe(0,8,true);
  assert.equal(await p.textContent('#score'),'1,560');
  await swipe(20,28);
  await p.waitForSelector('#hint:disabled');
  // Chrome filters synthetic taps immediately following a touch swipe.
  // Allow travel to the gear while the gems are still falling.
  await p.waitForTimeout(210);
  await p.locator('#settings').tap();
  await p.waitForSelector('#dialog[open]');
  await p.waitForTimeout(340);
  assert.ok(await p.locator('#restart').isDisabled());
  await p.locator('#return').tap();
  await settle(p);
  assert.ok((await read(p)).score>1560);
  assert.equal((await read(p)).originalLevel,3);
  assert.equal((await read(p)).gifts,1);
  assert.ok(await p.evaluate(()=>pulses.length>=3));
  const s=state();s.hearts=6;s.gifts=0;
  await restore(p,s);
  await swipe(20,28);
  await settle(p);
  const charged=await read(p);
  assert.equal(charged.hearts,1);
  assert.equal(charged.gifts,1);
  const {a,b}=J.bestMove(charged.board);
  assert.ok(charged.board[a].power && charged.board[b].power);
  await shot(p,'reward');
  await p.locator('#settings').tap();
  await p.locator('#gentle').check();
  assert.ok(await p.locator('#vibration').isDisabled());
  await p.locator('#return').tap();
  const count=await p.evaluate(()=>pulses.length);
  await swipe(a,b);await settle(p);
  assert.equal(await p.evaluate(()=>pulses.length),count);
  assert.ok((await read(p)).score>charged.score);
  await p.reload();
  assert.ok(await p.locator('#gentle').isChecked());
  await p.close();
  console.log('Old save, cancelled touch, real touch events, pause, heart carry, pair, gentle mode and vibration passed');
}
async function fallback(browser) {
  const p=await pageFor(browser,{reducedMotion:'reduce'});
  await p.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,...args){
      return k==='webgl2'?null:get.call(this,k,...args);
    };
    window.AudioContext=undefined;window.webkitAudioContext=undefined;
  });
  await p.goto(url);
  assert.equal(await p.locator('#gentle').isChecked(),false,'Device preference does not turn on Gentle motion');
  assert.ok(await p.isDisabled('#renderer'));
  assert.equal(await p.textContent('#renderer option:checked'),'2D fallback');
  const move=J.hint(await read(p));
  await p.keyboard.press('h');
  await p.keyboard.press('Space');
  await p.keyboard.press(move.b-move.a===8?'ArrowDown':'ArrowRight');
  await p.keyboard.press('Space');
  await settle(p);
  assert.ok((await read(p)).score>0);
  await shot(p,'fallback');
  await p.close();
  console.log('Full effects with a reduced-motion device preference and no GPU/audio passed');
}
async function contexts(browser) {
  const p=await pageFor(browser);
  await p.goto(url);
  await p.waitForTimeout(200);
  if(await p.locator('#jewels').isVisible()) {
    await p.evaluate(()=>{
      window.lost=document.getElementById('jewels').getContext('webgl2').getExtension('WEBGL_lose_context');
      lost?.loseContext();
    });
    if(await p.evaluate(()=>!!lost)){
      await p.waitForSelector('#jewels[hidden]',{state:'attached'});
      await shot(p,'lost');
      await p.evaluate(()=>lost.restoreContext());
      await p.waitForSelector('#jewels:visible');
      await p.waitForTimeout(240);
      await shot(p,'restored');
    }
  }
  await restore(p,{...state(),score:9999999,level:21,hearts:6,collected:9});
  for (const [w,h] of [[320,490],[375,667],[393,852],[768,1024],[640,360],[844,390],[1280,800],[1920,1080],[2560,1080]]) {
    await p.setViewportSize({width:w,height:h});
    await p.waitForTimeout(100);
    const boxes=await p.evaluate(()=>Object.fromEntries(['grid','hearts','hint','settings','help','sound','title','score','level','track','quest']
      .map(id=>[id,document.getElementById(id).getBoundingClientRect().toJSON()])));
    for (const [name,b] of Object.entries(boxes)){
      assert.ok(b.left>=-1 && b.top>=-1 && b.bottom<=h+1 && b.right<=w+1 && b.width>0,
        name+' '+w+'×'+h+' '+JSON.stringify(b));
    }
    for(const [a,b] of [['hearts','level'],['score','hearts'],['level','track'],['hint','sound'],['grid','hint'],
      ['hearts','quest'],['track','quest'],['quest','hint'],['quest','grid']]){
      const l=boxes[a],r=boxes[b];
      assert.ok(l.top>=r.bottom-.6 || r.top>=l.bottom-.6 || l.left>=r.right-.6 || r.left>=l.right-.6,
        [w,h,a,b,JSON.stringify(l),JSON.stringify(r)].join(' '));
    }
    await shot(p,'size-'+w);
  }
  console.log('Layout and graphics context loss checks passed');
  await p.close();
}
(async()=>{
  const apple=process.argv.includes('--webkit');
  const browser=apple?await webkit.launch():await chromium.launch({channel:process.env.BROWSER || 'chrome'});
  try{
    await levelNine(browser);
    if(!apple) {
      await controller(browser);
      await touch(browser);
      await fallback(browser);
    }
    await contexts(browser);
    assert.deepEqual(issues,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e,issues);process.exitCode=1;});
