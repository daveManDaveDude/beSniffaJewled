// Exercise the six examples and the picker through their actual controls.
// Check the save and the board the next real swap will see afterwards.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const J=require('../src/game');
const key='beSinffaJewled.v1.board';
async function test() {
  const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
  try {
    const page=await browser.newPage({offline:true,hasTouch:true,isMobile:true,
      viewport:{width:375,height:667},deviceScaleFactor:2});
    const issues=[];
    page.on('pageerror',e=>issues.push(e.message));
    const screens=process.argv.includes('--screens');
    const shot=async name=>{
      if(!screens) return;
      fs.mkdirSync('work',{recursive:true});
      await page.screenshot({path:'work/gallery-'+name+'.png'});
    };
    await page.addInitScript(()=>{
      window.peaks=[];
      const original=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(dest,...args) {
        if(dest instanceof AudioDestinationNode) {
          const meter=this.context.createAnalyser();
          original.call(this,meter);
          const samples=new Float32Array(meter.fftSize);
          requestAnimationFrame(function measure(){
            meter.getFloatTimeDomainData(samples);
            if(document.body.classList.contains('previewing')) peaks.push(Math.max(...samples.map(Math.abs)));
            requestAnimationFrame(measure);
          });
        }
        return original.call(this,dest,...args);
      };
    });
    await page.goto(pathToFileURL('beSinffaJewled.html').href);
    const state={board:J.fresh(4),level:4,score:7870,progress:540,bestChain:4,collected:0,hearts:3,gifts:2};
    const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    await page.evaluate(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[key,state]);
    await page.reload();
    await page.locator('#help').tap();
    await page.locator('#pairs').tap();
    await page.waitForTimeout(240);
    await shot('list');
    const height=await page.locator('dialog').evaluate(el=>el.scrollHeight-el.clientHeight);
    assert.ok(height<2,'Small phone menu overflows by '+height+'px');
    const buttons=page.locator('#examples button');
    assert.equal(await buttons.count(),6);
    for(const button of await buttons.all()) {
      const id=await button.getAttribute('data-example');
      await page.evaluate(()=>{peaks.length=0;});
      await button.tap();
      await page.waitForSelector('body.previewing');
      await page.waitForTimeout(id==='aurora'?1110:1025);
      await shot(id);
      await page.waitForSelector('#gallery:visible',{timeout:9000});
      assert.deepEqual(await read(),state);
      assert.equal(await page.textContent('#score'),'7,870');
      const peak=await page.evaluate(()=>Math.max(...peaks));
      assert.ok(peak>.1 && peak<1,id+' peak '+peak);
      console.log(id,peak.toFixed(3),'save preserved');
    }
    const choices=['flame','star','row','nova','supernova','prism'];
    for(const left of choices){
      await page.selectOption('#partner',left);
      const combos=await buttons.evaluateAll(list=>list.map(b=>b.dataset.example));
      assert.deepEqual(combos,choices.map(right=>J.combination(left,right)));
      assert.equal(await buttons.count(),6);
    }
    await page.selectOption('#partner','supernova');
    const power=buttons.nth(1);
    assert.equal(await power.getAttribute('title'),'Supernova + Star');
    await power.tap();
    await page.waitForSelector('body.previewing');
    await page.waitForSelector('#gallery:visible',{timeout:9000});
    assert.equal(await page.inputValue('#partner'),'supernova');
    assert.deepEqual(await read(),state);
    await page.locator('#instructionsBack').tap();
    await page.locator('#close').tap();
    const g=await page.locator('#grid').boundingBox();
    const {a,b}=J.bestMove(state.board);
    for(const i of [a,b]) await page.touchscreen.tap(g.x+(J.col(i)+.5)*g.width/8,g.y+(J.row(i)+.5)*g.height/8);
    await page.waitForSelector('#hint:enabled',{timeout:18000});
    assert.ok((await read()).score>state.score);
    assert.deepEqual(issues,[]);
    console.log('All pairs, audio and next real move passed');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
