// Run the actual gift in a fresh offline profile. Observe the same timing
// plans and decoded Web Audio output as the player, including the separate
// announcer channel and the skippable passage between levels.
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const {chromium}=require('playwright');
const J=require('../src/game');
const file=pathToFileURL('beSinffaJewled.html').href;
const key='beSinffaJewled.v1.';
async function test() {
  const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
  try {
    const p=await browser.newPage({offline:true,hasTouch:true,isMobile:true,deviceScaleFactor:2,
      viewport:{width:375,height:667}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(15000);
    await p.addInitScript(()=>{
      const connect=AudioNode.prototype.connect;
      window.peak=0;
      AudioNode.prototype.connect=function(dest,...args){
        if(dest instanceof AudioDestinationNode){
          const meter=this.context.createAnalyser();
          connect.call(this,meter);
          const samples=new Float32Array(meter.fftSize);
          requestAnimationFrame(function scan(){
            meter.getFloatTimeDomainData(samples);
            peak=Math.max(peak,...samples.map(Math.abs));
            requestAnimationFrame(scan);
          });
        }
        return connect.call(this,dest,...args);
      };
      window.played=[];
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(time,offset,length){
        const cue=Object.entries(ENCORE_CUES).find(([,v])=>v[0]===offset && v[1]===length);
        if(cue) played.push(cue[0]);
        for(const [group,lines] of Object.entries(QUIPS)) {
          const index=lines.findIndex(([s,d])=>s===offset && d===length);
          if(index!==-1) played.push('crew-'+group+'-'+index);
        }
        return start.apply(this,arguments);
      };
    });
    const shot=async name=>{
      if(!process.argv.includes('--screens')) return;
      fs.mkdirSync('work',{recursive:true});
      await p.screenshot({path:'work/brief-'+name+'.png'});
    };
    const tap=selector=>p.locator(selector).tap();
    const read=name=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key+name);
    const layout='41445510 11524454 34530523 54003004 21053553 03214120 00301053 42325214';
    const board=[...layout.replaceAll(' ','')].map(n=>({colour:+n,power:''}));
    board[0]={colour:8,power:'prism'};
    board[26].power='star'; board[42].power='flame'; board[51].power='nova';
    const state={board,level:3,progress:J.goal(3)-10,score:5380,collected:0,bestChain:3,hearts:2,gifts:1};
    await p.goto(file);
    await p.evaluate(([key,state])=>{
      localStorage.setItem(key+'board',JSON.stringify(state));
      localStorage.setItem(key+'sound',JSON.stringify({music:0,sounds:0,muted:false}));
    },[key,state]);
    await p.reload();
    await p.evaluate(()=>{
      window.demos=[];
      const clear=Motion.clear;
      Motion.clear=(wave,...args)=>{
        demos.push({born:[...wave.born.values()].map(g=>g.power), fired:wave.effects.map(e=>e.power),count:wave.hit.size});
        return clear(wave,...args);
      };
    });
    assert.equal((await read('sound')).voice,78);
    assert.equal((await read('sound')).cast,'crew');
    assert.equal(await p.textContent('#level'),'Level 3');
    await tap('#help');
    await shot('guide');
    assert.ok(await p.locator('dialog').evaluate(d=>d.scrollHeight<=d.clientHeight+1),'Guide should fit a small phone');
    assert.equal(await p.locator('#jewelDemos button').count(),4);
    for(const [id,size] of [['flame',10],['star',15],['prism',12],['supernova',39]]){
      await p.evaluate(()=>{demos.length=0; played.length=0; peak=0;});
      await tap('[data-jewel="'+id+'"]');
      await p.waitForSelector('body.previewing');
      await p.waitForFunction(()=>demos.some(w=>w.fired.length));
      const delay={flame:214,star:274,prism:385,supernova:374}[id];
      await p.waitForTimeout(delay);
      await shot(id);
      await p.waitForSelector('#guide:visible');
      assert.deepEqual(await read('board'),state);
      const info=await p.evaluate(()=>({demos,played,peak}));
      assert.deepEqual(info.demos.flatMap(w=>w.born),[id]);
      assert.deepEqual(info.demos.flatMap(w=>w.fired),[id]);
      assert.equal(info.demos.at(-1).count,size);
      assert.deepEqual(info.played,['crew-'+id+'-0']);
      assert.ok(info.peak>.09 && info.peak<1,'isolated voice '+info.peak);
      console.log(id,info.demos.length,'waves, voice only',info.peak.toFixed(3));
    }
    await tap('#tour');
    await p.waitForSelector('#passage:visible');
    await p.waitForTimeout(490);
    await tap('#passage');
    await p.waitForSelector('#guide:visible');
    assert.deepEqual(await read('board'),state);
    await tap('#close');
    await tap('#settings');
    await shot('voices');
    await p.evaluate(()=>{played.length=0;});
    for(let i=0;i<3;i++) await tap('#audition');
    assert.deepEqual(await p.evaluate(()=>played),['crew-quick-1','crew-big-0','crew-quick-2']);
    await p.selectOption('#cast','classic');
    assert.equal(await p.evaluate(()=>played.at(-1)),'praise0');
    assert.equal((await read('sound')).cast,'classic');
    await p.selectOption('#cast','crew');
    assert.equal(await p.evaluate(()=>played.at(-1)),'crew-quick-1');
    assert.equal(await read('crew'),null,'Previews leave the game rotation alone');
    assert.deepEqual(await read('board'),state);
    const set=async (id,v)=>p.locator('#'+id).evaluate((el,v)=>{
      el.value=v;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'));
    },v);
    await set('voice',0);await set('sounds',77);
    assert.ok(await p.locator('#audition').isDisabled());
    await tap('#return');
    await p.evaluate(()=>{played.length=0; peak=0;});
    const grid=await p.locator('#grid').boundingBox();
    for(const i of [20,28]) await p.touchscreen.tap(grid.x+(J.col(i)+.5)*grid.width/8,grid.y+(J.row(i)+.5)*grid.width/8);
    await p.waitForSelector('#passage:visible');
    const saved=await read('board');
    assert.ok(saved.level>=4 && saved.score>state.score);
    await p.waitForTimeout(747); await shot('travel');
    await p.waitForTimeout(850); await shot('arrive');
    await p.waitForSelector('#hint:enabled');
    const played=await p.evaluate(()=>played.slice());
    for(const name of ['fire','electric','passage','arrival']) assert.ok(played.includes(name),name);
    assert.equal(played.some(c=>c.startsWith('praise') || c.startsWith('crew-')),false);
    assert.deepEqual(await read('board'),saved);
    await p.reload();
    assert.equal(await p.textContent('#level'),'Level '+saved.level);
    assert.equal((await read('sound')).voice,0);
    assert.equal((await read('sound')).cast,'crew');
    assert.deepEqual(await read('board'),saved);
    await tap('#settings');await tap('#gentle');await tap('#return');
    await tap('#help');await tap('#tour');
    await p.waitForSelector('#passage:visible');
    await p.waitForTimeout(425);
    await shot('gentle');
    await p.keyboard.press('Space');
    await p.waitForSelector('#guide:visible');
    assert.deepEqual(await p.evaluate(()=>played),['arrival']);
    assert.deepEqual(await read('board'),saved);
    assert.deepEqual(errors,[]);
    console.log('Saved before travel, live effects, voice off, reload, gentle motion and skip controls passed');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
