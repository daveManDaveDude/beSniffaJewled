// Run against the actual gift, offline, with an isolated browser profile.
const assert = require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const J=require('../src/game.js');
const url=pathToFileURL('beSinffaJewled.html').href;
const issues=[];
const record=process.argv.includes('--screens');
if(record) fs.mkdirSync('work',{recursive:true});
async function check(browser,phone) {
  const context=await browser.newContext({offline:true,hasTouch:phone,
    viewport:phone?{width:390,height:844}:{width:1366,height:768}});
  const page=await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror',err=>issues.push(err.message));
  page.on('request',r=>{if(r.url()!==url && !r.url().startsWith('data:')) issues.push(r.url());});
  // Meter actual rendered sound without recording from the computer.
  await page.addInitScript(()=>{
    let seed=1412;
    Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(dest,...args){
      if(dest instanceof AudioDestinationNode) {
        window.meter=this.context.createAnalyser();
        connect.call(this,window.meter);
      }
      return connect.call(this,dest,...args);
    };
    window.peak=()=>{
      const data=new Float32Array(window.meter.fftSize);
      window.meter.getFloatTimeDomainData(data);
      return Math.max(...data.map(Math.abs));
    };
  });
  await page.goto(url);
  const screenshot=async name=>{
    if (record) await page.screenshot({path:'work/'+(phone?'phone':'wide')+'-'+name+'.png'});
  };
  const board=async()=>page.evaluate(()=>JSON.parse(localStorage.getItem('beSinffaJewled.v1.board')));
  const grid=await page.locator('#grid').boundingBox();
  const xy=i=>[grid.x+(J.col(i)+.5)*grid.width/8,grid.y+(J.row(i)+.5)*grid.height/8];
  const tap=async i=>phone?page.touchscreen.tap(...xy(i)):page.mouse.click(...xy(i));
  const settled=()=>page.waitForSelector('#hint:enabled',{timeout:25000});
  const click=async selector=>phone?page.locator(selector).tap():page.locator(selector).click();
  await page.waitForTimeout(350);
  await screenshot('start');
  const deal=await board();
  assert.ok(J.hint(deal));
  await page.reload();
  assert.deepEqual(await board(),deal,'the first deal survives a reload before any swap');
  // Use a known five-heart swap to exercise the Hypercube regression.
  await page.evaluate(s=>localStorage.setItem('beSinffaJewled.v1.board',JSON.stringify(s)),
    {...deal,board:require('./cascade-board.cjs')()});
  await page.reload();
  await click('#title');
  assert.match(await page.innerText('#note'),/Pipsniff/);
  await screenshot('note');
  await click('#return');
  await click('#help');
  await screenshot('guide');
  await click('#close');
  await page.waitForFunction(()=>window.meter && window.peak()>.001);
  await click('#sound');
  await page.waitForTimeout(480);
  assert.ok(await page.evaluate(()=>window.peak()<.0001));
  await click('#sound');
  await tap(0); await tap(8);
  await settled();
  assert.equal(await page.innerText('#score'),'0');
  await click('#hint');
  await page.waitForTimeout(160);
  await screenshot('hint');
  if(phone) {
    await tap(20); await tap(28);
  } else {
    await page.mouse.move(...xy(20));
    await page.mouse.down(); await page.mouse.move(...xy(28),{steps:4}); await page.mouse.up();
  }
  await page.waitForTimeout(290);
  await screenshot('burst');
  await settled();
  const first=await board();
  assert.ok(first.score>=90);
  assert.equal(J.runs(first.board).length,0);
  const prism=first.board.findIndex((g,i)=>g.power==='prism' && i%8<7);
  assert.ok(prism>=0);
  await screenshot('prism');
  await page.reload();
  assert.equal(await page.innerText('#score'),first.score.toLocaleString('en-GB'));
  assert.deepEqual(await board(),first);
  // A cube and its ordinary neighbour must form a line like any other
  // swap. An arbitrary tap beside the cube used to clear that colour.
  const check=first.board.slice();
  J.swap(check,prism,prism+1);
  assert.equal(J.wave(check,prism,prism+1),null);
  await tap(prism); await tap(prism+1);
  await settled();
  assert.deepEqual(await board(),first);
  const next=J.bestMove(first.board);
  await tap(next.a);await tap(next.b);
  await page.waitForTimeout(385);
  await screenshot('prismatic');
  await settled();
  const second=await board();
  assert.ok(second.score>first.score);
  await click('#settings');
  await screenshot('settings');
  assert.equal(await page.innerText('#piece span'),'Still Water');
  await click('#piece');
  await page.waitForFunction(()=>document.getElementById('ambience').currentTime>235.7);
  assert.match(await page.innerText('#piece span'),/Pippa/);
  await page.waitForFunction(()=>window.peak()>.004);
  await screenshot('music');
  await page.selectOption('#landscape','1');
  await click('#gentle');
  await click('#return');
  await page.waitForTimeout(300);
  await screenshot('rose');
  await page.reload();
  assert.equal(await page.locator('#landscape').inputValue(),'1');
  assert.ok(await page.locator('#gentle').isChecked());
  await page.waitForFunction(()=>document.getElementById('ambience').currentTime>235);
  assert.match(await page.textContent('#piece span'),/Pippa/);
  await click('#settings');
  await click('#piece');
  await page.waitForFunction(()=>document.getElementById('ambience').currentTime<4);
  assert.equal(await page.innerText('#piece span'),'Still Water');
  await page.selectOption('#landscape','2');
  if (!phone) {
    await click('#fullscreen');
    await page.waitForFunction(()=>!!document.fullscreenElement);
    await click('#fullscreen');
    await page.waitForFunction(()=>!document.fullscreenElement);
  }
  await click('#restart');
  await click('#return');
  assert.deepEqual(await board(),second);
  if(!phone){
    await page.keyboard.press('h');
    const {a,b}=J.bestMove(second.board);
    await page.keyboard.press('Tab');
    await page.locator('#grid').focus();
    await page.keyboard.press('Space');
    await page.keyboard.press(b-a===8?'ArrowDown':'ArrowRight');
    await page.keyboard.press('Space');
    await settled();
    assert.ok((await board()).score>second.score);
  }
  const late={...second,score:1234567,progress:1280,level:15,collected:4};
  await page.evaluate(s=>localStorage.setItem('beSinffaJewled.v1.board',JSON.stringify(s)),late);
  await page.reload();
  await page.waitForTimeout(200);
  await screenshot('late');
  await click('#settings');
  await click('#restart');
  await click('#new');
  const reset=await board();
  assert.equal(reset.level,1); assert.equal(reset.score,0);
  assert.ok(J.bestMove(reset.board));
  assert.notDeepEqual(reset.board.map(g=>g.colour),deal.board.map(g=>g.colour));
  assert.deepEqual(reset.board.map(g=>g.power).filter(Boolean).sort(),['flame','nova','star']);
  assert.equal(J.runs(reset.board).length,0);
  console.log(phone?'Phone':'Desktop',{first:first.score,second:second.score,prism});
  await context.close();
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
  try{
    await Promise.all([check(browser,false),check(browser,true)]);
    assert.deepEqual(issues,[]);
    console.log('All offline browser checks passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e,issues);process.exitCode=1;});
