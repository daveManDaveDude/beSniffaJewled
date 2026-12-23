// Exercise the exact page in the signed APK, with no network or pointer.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const {chromium}=require('playwright');
const J=require('../src/game.js');
const apk='android/build/beSinffaJewled-TV.apk';
const html=process.argv.includes('--preview')?fs.readFileSync('android/build/assets/index.html'):
  execFileSync('tar',['-xOf',apk,'assets/index.html'],{maxBuffer:64*1024*1024});
const origin='https://appassets.androidplatform.net/index.html';
async function play(browser,width,height,deviceScaleFactor=1,noGL=false) {
  const native=deviceScaleFactor===2 && !noGL;
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor,offline:true,
    ...(native?{userAgent:'Android WebView PippaTV/1'}:{})});
  const records=new Map();
  if(native) p.on('dialog',async dialog=>{
    const key=dialog.message(), value=dialog.defaultValue();
    assert.ok(['beSinffaJewled.v1.sound','beSinffaJewled.v1.board','beSinffaJewled.v1.crew','beSinffaJewled.v1.scores'].includes(key));
    if(value) records.set(key,value);
    await dialog.accept(value?'saved':records.get(key) || '');
  });
  if(noGL) await p.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args) {
      return type==='webgl2'?null:original.call(this,type,...args);
    };
  });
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
  const pad=async(...list)=>p.evaluate(commands=>commands.map(k=>window.tvKey(k,true)),list);
  const focus=()=>p.evaluate(()=>document.activeElement.id);
  const action=()=>p.evaluate(()=>document.activeElement.dataset.action);
  const checkPanel=async id=>{
    const actual=await p.evaluate(()=>{
      const d=document.querySelector('dialog');
      return {view:d.dataset.view,overflow:d.scrollHeight-d.clientHeight,horizontal:d.scrollWidth-d.clientWidth};
    });
    assert.deepEqual(actual,{view:id,overflow:0,horizontal:0},id+' should fit on one TV screen');
  };
  const checkFocus=async id=>{
    const actual=await p.evaluate(()=>{
      const f=document.activeElement,r=f.getBoundingClientRect();
      const d=document.querySelector('dialog'),view=d.open?d.getBoundingClientRect():{top:0,bottom:innerHeight};
      return {id:f.id || f.dataset.action,visible:r.width>0 && r.height>0 && r.left>=0 && r.right<=innerWidth &&
        r.top>=view.top-1 && r.bottom<=view.bottom+1 && getComputedStyle(f).outlineStyle!=='none'};
    });
    assert.deepEqual(actual,{id,visible:true});
  };
  const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('beSinffaJewled.v1.board')));
  const restored=()=>p.evaluate(()=>JSON.parse(tvStorage.getItem('beSinffaJewled.v1.board')));
  const live=()=>p.innerText('#live');
  const hintLocation=game=>{
    const {a}=J.hint(game);
    return new RegExp('row '+(J.row(a)+1)+', column '+(J.col(a)+1));
  };
  const snap=async name=>{
    if(process.argv.includes('--screens')) await p.screenshot({path:'android/build/'+name+width+(noGL?'-fallback':'')+'.png'});
  };
  try {
    await go();
    const dealt=await read();
    assert.ok(J.hint(dealt));
    assert.deepEqual(dealt.board.map(g=>g.power).filter(Boolean).sort(),['flame','nova','star']);
    assert.equal(await p.title(),"Rotunda's Rush");
    assert.equal(await p.getAttribute('#title img','alt'),"Rotunda's Rush");
    assert.match(await live(),/row 1, column 1/);
    const board=await p.evaluate(()=>{
      const grid=document.getElementById('grid');
      return [grid.width,grid.height,document.getElementById('sky').width,
        document.getElementById('breeze').width];
    });
    assert.deepEqual(board,[800,800,960,960]);
    assert.equal(await p.isVisible('#jewels'),!noGL);
    assert.equal(await p.isVisible('#fx'),!noGL);
    assert.equal(await p.inputValue('#renderer'),'full');
    assert.equal(await p.isDisabled('#renderer'),noGL);
    assert.equal(await p.locator('#labLabel').count(),0);
    for (const id of ['#grid','#title','#tvTips','#hint','#score']) {
      const r=await p.locator(id).boundingBox();
      assert.ok(r && r.y>=0 && r.x>=0 && r.y+r.height<=height && r.x+r.width<=width,id+' outside TV');
    }
    await snap('board');
    await pad('right','ok');
    assert.match(await live(),/Selected .*row 1, column 2/);
    assert.match(await p.innerText('#tvTips'),/Cross swaps/);
    await pad('back','hint');
    assert.match(await live(),hintLocation(dealt));
    await pad('back','help');
    await checkPanel('guide');
    assert.match(await p.innerText('#guide'),/right stick/);
    await pad('swap-right');
    assert.ok(await p.isVisible('#guide'));
    await pad('back','menu');
    await checkPanel('tvMenu');
    await pad('back');
    await keys('padOff');
    assert.match(await p.innerText('#tvTips'),/OK selects/);
    assert.deepEqual(await read(),dealt);
    await go();
    // Back opens a labelled menu even from the far side of the board.
    await keys(...Array(7).fill('right'),'down','down');
    assert.match(await live(),/row 3, column 8/);
    assert.deepEqual(await keys('back'),[true]);
    assert.ok(await p.isVisible('#tvMenu'));
    await checkFocus('settings');
    await snap('menu');
    await checkPanel('tvMenu');
    for(const id of ['restart','magic','scores','hint','help','sound','title','tvExit','return','close']) {
      await keys('down');await checkFocus(id);
    }
    await keys('down','ok');
    assert.ok(await p.isVisible('#options'));
    await checkPanel('options');
    for(const id of [...(noGL?[]:['renderer']),'music','piece','sounds','voice','cast','audition','landscape','gentle','restart','return','close']) {
      await keys('down');await checkFocus(id);
    }
    await keys('back');
    assert.equal(await action(),'settings');
    await keys('back');
    assert.match(await live(),/row 3, column 8/);
    await keys('menu','up','up','up');
    assert.equal(await focus(),'tvExit');
    assert.deepEqual(await keys('ok'),[false],'Only explicit Exit asks Android to finish');
    await keys('back','up','up',...Array(7).fill('left'));
    assert.match(await live(),/row 1, column 1/);
    await keys('ok');
    assert.match(await live(),/^Selected/);
    assert.deepEqual(await keys('back'),[true]);
    assert.doesNotMatch(await live(),/^Selected/);
    await keys('left');
    assert.equal(await focus(),'hint');
    await keys('right');await checkFocus('magic');
    await keys('down');await checkFocus('settings');
    await snap('controls');
    await keys('left');await checkFocus('help');
    await keys('left');await checkFocus('sound');
    await keys('right','right');await checkFocus('settings');
    await keys('right');assert.equal(await focus(),'grid');
    await keys('left');
    await keys('down','ok');
    assert.equal(await p.getAttribute('#sound','aria-label'),'Unmute audio');
    await keys('ok','down','ok');
    assert.ok(await p.isVisible('#guide'));
    await checkPanel('guide');await snap('guide');
    await keys('down','down','down','down','down','ok');
    assert.ok(await p.isVisible('#gallery'));
    await checkPanel('gallery');await snap('gallery');
    await keys('down','right');
    assert.equal(await p.inputValue('#partner'),'flame');
    await keys('back');
    assert.equal(await focus(),'pairs');
    if(deviceScaleFactor===2) {
      await keys('down','ok');
      await p.waitForSelector('#passage:visible');
      await p.waitForTimeout(1550);
      await snap('flight');
      await keys('ok');
      await p.waitForSelector('#guide:visible');
      assert.deepEqual(await read(),dealt);
    }
    await keys('back');
    assert.equal(await focus(),'grid');
    await keys('left','down','down','down','ok','down');
    assert.equal(await p.isVisible('#vibrationOption'),false);
    assert.equal(await p.isVisible('#fullscreen'),false);
    assert.match(await p.innerText('.summary'),/Version 10\.4\.0/);
    if(!noGL) {
      assert.equal(await focus(),'renderer');
      await keys('right');
      assert.equal(await p.inputValue('#renderer'),'hybrid');
      await keys('back');
      await p.waitForSelector('#fx',{state:'hidden'});
      await go();
      assert.equal(await p.inputValue('#renderer'),'hybrid');
      assert.equal(await p.isVisible('#fx'),false);
      await keys('left','down','down','down','ok','down');
      await keys('left','down');
    } else assert.equal(await p.innerText('#renderer option:checked'),'2D fallback');
    assert.equal(await focus(),'music');
    await keys('left');
    assert.equal(await p.inputValue('#music'),'30');
    await snap('options');
    // Go back through the close button and wrap to the restart confirmation.
    if(!noGL) await keys('up');
    await keys('up','up','up','ok');
    assert.ok(await p.isVisible('#confirm'));
    assert.equal(await focus(),'return');
    await keys('back');
    assert.deepEqual(await read(),dealt);
    await keys('left','up','up','ok');
    assert.ok(await p.isVisible('#note'));
    assert.equal(await p.textContent('#presentation'),"beSniffaJewled presents Rotunda's Rush");
    await snap('credit');
    await keys('back','left','ok');
    assert.match(await live(),hintLocation(dealt));
    // Replay the original two-wave stress case in an isolated save.
    await p.evaluate(game=>tvStorage.setItem('beSinffaJewled.v1.board',JSON.stringify(game)),
      {...dealt,board:require('./cascade-board.cjs')()});
    await go();
    assert.match(await live(),/row 1, column 1/);
    await keys('right','right','right','right','down','down','ok');
    assert.match(await live(),/Selected pink heart, row 3, column 5/);
    await keys('down');
    await snap('swap');
    if(deviceScaleFactor===2) {
      // Repeat the AE2 stress case without coupling refill to random particles.
      await p.evaluate(()=>{
        const settle=Jewels.settle;
        let seed=1;
        const refill=()=>(seed=seed*16807%2147483647)/2147483647;
        Jewels.settle=(board,result,level,random,chain)=>settle(board,result,level,refill,chain);
      });
    }
    if(native) {
      await pad('back','up','swap-down');
    } else await keys('ok');
    assert.ok(await p.locator('#hint').isDisabled());
    if(deviceScaleFactor===2) {
      await p.waitForTimeout(570);
      await snap('cascade');
    }
    await p.waitForSelector('#hint:enabled',{timeout:25000});
    const saved=await read();
    assert.ok(saved.score>=440);
    const crewKey='beSinffaJewled.v1.crew';
    const crew=native && JSON.parse(records.get(crewKey));
    if(native) assert.ok(crew.length>0,'The first cascade should save the crew reaction');
    if(deviceScaleFactor===2) {
      assert.equal(saved.score,860);
      assert.equal(saved.bestChain,2);
    }
    // Simulate an update with just a legacy WebView save.
    if(native) records.clear();
    await go();
    assert.deepEqual(await read(),saved);
    if(native) {
      assert.deepEqual(JSON.parse(records.get('beSinffaJewled.v1.board')),saved);
      assert.deepEqual(JSON.parse(records.get(crewKey)),crew);
    }
    assert.equal(await p.inputValue('#renderer'),'full');
    if(!noGL) {
      await keys('left','down','down','down','ok','down','right','back');
      await go();
      assert.equal(await p.inputValue('#renderer'),'hybrid');
      assert.deepEqual(await read(),saved);
      if(native) {
        // Force a cold page with no WebView storage, as on the Android 12 AVD.
        await p.evaluate(()=>localStorage.clear());
        await go();
        assert.equal(await p.inputValue('#renderer'),'hybrid');
        assert.equal(await p.innerText('#score'),'860');
        assert.deepEqual(await p.evaluate(key=>JSON.parse(tvStorage.getItem(key)),crewKey),crew);
      }
    }
    assert.equal(await p.inputValue('#music'),'30');
    // A saved game is only replaced on explicit confirmation. Back and
    // a repeated OK on Keep playing both leave it exactly as it was.
    await keys('right','right','down','back','down','ok');
    assert.ok(await p.isVisible('#confirm'));
    await checkFocus('return');
    assert.equal(await p.isVisible('#beforeReset'),true);
    await snap('confirm');
    await keys('back');
    assert.equal(await action(),'restart');
    await keys('ok','ok');
    assert.equal(await focus(),'grid');
    assert.deepEqual(await restored(),saved);
    await keys('back','down','ok','up');
    await checkFocus('new');
    await snap('start-over');
    await keys('ok');
    const fresh=await read();
    assert.equal(await focus(),'grid');
    assert.match(await live(),/row 1, column 1/);
    assert.equal(fresh.level,1);
    assert.equal(fresh.score+fresh.starlight+fresh.hearts+fresh.progress,0);
    assert.notDeepEqual(fresh.board.map(g=>g.colour),dealt.board.map(g=>g.colour));
    assert.equal(J.runs(fresh.board).length,0);
    if(native) await p.evaluate(()=>localStorage.clear());
    await go();
    assert.deepEqual(await restored(),fresh);
    if(native) assert.deepEqual(JSON.parse(records.get('beSinffaJewled.v1.board')),fresh);
    assert.equal(await p.innerText('#score'),'0');
    assert.equal(await p.inputValue('#music'),'30');
    await keys('back','down','down','ok');
    assert.ok(await p.isVisible('#powers'));
    await keys('back','down','down','down','ok');
    assert.ok(await p.isVisible('#guide'));
    await keys('back','down','ok');
    assert.equal(await p.innerText('#tvSound'),'Unmute audio');
    await keys('ok','down','ok');
    assert.ok(await p.isVisible('#note'));
    await keys('back','up','up','up','ok');
    assert.equal(await focus(),'grid');
    assert.match(await live(),hintLocation(fresh));
    await keys('back');
    assert.equal(await p.isVisible('#dialog'),false);
    assert.deepEqual(await restored(),fresh);
    assert.deepEqual(errors,[]);
    console.log(width+'x'+height+' remote, focus, all settings, swap, resume, cancel and confirmed restart passed.');
  } finally {
    if (errors.length) console.error(errors);
    await p.close();
  }
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome',args:['--autoplay-policy=no-user-gesture-required']});
  try {
    await play(browser,960,540,2); // AE2 WebView, 1920x1080 physical output
    await play(browser,960,540,2,true);
    await play(browser,1280,720);
    await play(browser,1920,1080);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
