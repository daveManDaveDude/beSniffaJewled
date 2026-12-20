// Exercise the exact page in the signed APK, with no network or pointer.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const {chromium}=require('playwright');
const apk='android/build/beSinffaJewled-TV.apk';
const html=process.argv.includes('--preview')?fs.readFileSync('android/build/assets/index.html'):
  execFileSync('tar',['-xOf',apk,'assets/index.html'],{maxBuffer:64*1024*1024});
const origin='https://appassets.androidplatform.net/index.html';
async function play(browser,width,height) {
  const p=await browser.newPage({viewport:{width,height},offline:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',req=>{
    if (req.request().url()===origin) return req.fulfill({contentType:'text/html; charset=utf-8',body:html});
    errors.push(req.request().url());
    return req.abort();
  });
  const go=async()=>{
    await p.goto(origin);
    await p.waitForSelector('body.ready',{timeout:12000});
    if (errors.length) assert.fail(errors.join('\n'));
  };
  const keys=async(...list)=>p.evaluate(commands=>commands.map(k=>window.tvKey(k)),list);
  const focus=()=>p.evaluate(()=>document.activeElement.id);
  const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('beSinffaJewled.v1.board')));
  const live=()=>p.innerText('#live');
  const snap=async name=>{
    if(process.argv.includes('--screens')) await p.screenshot({path:'android/build/'+name+width+'.png'});
  };
  try {
    await go();
    assert.match(await live(),/row 1, column 1/);
    for (const id of ['#grid','#title','#tvTips','#hint','#score']) {
      const r=await p.locator(id).boundingBox();
      assert.ok(r && r.y>=0 && r.x>=0 && r.y+r.height<=height && r.x+r.width<=width,id+' outside TV');
    }
    await snap('board');
    assert.deepEqual(await keys('back'),[false]);
    await keys('ok');
    assert.match(await live(),/^Selected/);
    assert.deepEqual(await keys('back'),[true]);
    assert.doesNotMatch(await live(),/^Selected/);
    await keys('left');
    assert.equal(await focus(),'hint');
    await keys('down','ok');
    assert.equal(await p.getAttribute('#sound','aria-label'),'Unmute audio');
    await keys('ok','down','ok');
    assert.ok(await p.isVisible('#guide'));
    await keys('down','down','down','down','down','ok');
    assert.ok(await p.isVisible('#gallery'));
    await keys('down','right');
    assert.equal(await p.inputValue('#partner'),'flame');
    await keys('back');
    assert.equal(await focus(),'pairs');
    await keys('back');
    assert.equal(await focus(),'grid');
    await keys('left','down','down','down','ok','down');
    assert.equal(await p.isVisible('#vibrationOption'),false);
    assert.equal(await p.isVisible('#fullscreen'),false);
    assert.equal(await focus(),'music');
    await keys('left');
    assert.equal(await p.inputValue('#music'),'30');
    await snap('options');
    // Go back through the close button and wrap to the restart confirmation.
    await keys('up','up','up','ok');
    assert.ok(await p.isVisible('#confirm'));
    assert.equal(await focus(),'return');
    await keys('back');
    assert.equal(await read(),null);
    await keys('left','up','ok');
    assert.ok(await p.isVisible('#note'));
    await keys('back','left','ok');
    assert.match(await live(),/row 3, column 5/);
    await keys('back','up','up','left','left','left','left');
    assert.match(await live(),/row 1, column 1/);
    await keys('right','right','right','right','down','down','ok');
    assert.match(await live(),/Selected pink heart, row 3, column 5/);
    await keys('down');
    await snap('swap');
    await keys('ok');
    assert.ok(await p.locator('#hint').isDisabled());
    await p.waitForSelector('#hint:enabled',{timeout:25000});
    const saved=await read();
    assert.ok(saved.score>=440);
    await go();
    assert.deepEqual(await read(),saved);
    assert.equal(await p.inputValue('#music'),'30');
    assert.deepEqual(errors,[]);
    console.log(width+'x'+height+' remote, menus, cancel, opening swap, score and resume passed.');
  } finally {
    if (errors.length) console.error(errors);
    await p.close();
  }
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome',args:['--autoplay-policy=no-user-gesture-required']});
  try {
    await play(browser,1280,720);
    await play(browser,1920,1080);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
