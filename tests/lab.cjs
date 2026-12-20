// Check the lab APK offline, including a device without WebGL support.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const dir='android/build/lab/';
const html=execFileSync('tar',['-xOf',dir+'Jewels-3D-Test.apk','assets/index.html'],{maxBuffer:64*1024*1024});
const game='https://appassets.androidplatform.net/index.html';
async function play(browser,disabled) {
  const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:2,offline:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.text().startsWith('LAB '))console.log(m.text());});
  await page.route('**/*',req=>req.request().url()===game?
    req.fulfill({contentType:'text/html; charset=utf-8',body:html}):req.abort());
  if(disabled) await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...opts) {
      return type==='webgl2'?null:original.call(this,type,...opts);
    };
  });
  const keys=(...input)=>page.evaluate(list=>list.forEach(k=>window.tvKey(k)),input);
  const stats=()=>page.evaluate(()=>Lab.stats);
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('beSinffaJewled.v1.board')));
  try {
    await page.goto(game);
    await page.waitForSelector('body.ready',{timeout:10000});
    assert.match(await page.innerText('#labLabel'),disabled?/fallback/:/Full 3D/);
    assert.equal(await save(),null);
    if(!disabled) {
      await page.waitForFunction(()=>Lab.stats.visible===64);
      assert.equal(await page.isVisible('#fx'),true);
      await page.screenshot({path:dir+'full.png'});
      // Change mode with the remote and verify the board is untouched.
      for(const [label,count] of [['Hybrid',0],['Full 3D',64]]) {
        await keys('left','down','down','down','ok','down');
        assert.equal(await page.evaluate(()=>document.activeElement.id),'renderer');
        await keys('right','back');
        await page.waitForFunction(n=>Lab.stats.visible===n,count);
        assert.ok((await page.innerText('#labLabel')).endsWith(label));
        assert.equal(await page.isVisible('#fx'),count===64);
        assert.equal(await save(),null);
        if(count===0) {
          await keys('ok');
          await page.waitForFunction(()=>Lab.stats.visible===1);
          await keys('back');
        }
      }
    }
    await keys('right','right','right','right','down','down','ok','down');
    await page.waitForTimeout(300);
    assert.equal((await stats()).draws>0,!disabled);
    if(!disabled)await page.screenshot({path:dir+'selected.png'});
    await keys('ok');
    if(!disabled) {
      await page.waitForTimeout(560);
      await page.screenshot({path:dir+'full-cascade.png'});
    }
    await page.waitForSelector('#hint:enabled',{timeout:24000});
    const state=await save();
    assert.ok(state.score>=440);
    const log=await stats();
    assert.equal(log.lost,0);
    if(!disabled)assert.equal(log.max,64);
    await page.reload();
    await page.waitForSelector('body.ready');
    assert.deepEqual(await save(),state);
    if(!disabled) {
      await keys('ok');
      await page.waitForTimeout(200);
      await page.evaluate(()=>document.getElementById('jewels').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await page.waitForFunction(()=>Lab.stats.lost===1);
      assert.match(await page.innerText('#labLabel'),/fallback/);
      await keys('back','right');
      assert.match(await page.innerText('#live'),/column 2/);
      assert.deepEqual(await save(),state);
    }
    assert.deepEqual(errors,[]);
    console.log(disabled?'Canvas fallback passed':'Full 3D, hybrid switching, save, resume, and context loss passed',log);
  } finally {if(errors.length)console.error(errors);await page.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
  try {await play(browser,false);await play(browser,true);}
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
