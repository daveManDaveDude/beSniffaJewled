// Exercise the decoded voice clips in the gift or a locally served web build.
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require('playwright');
const web=process.env.PREVIEW_PORT;
const url=web?'http://127.0.0.1:'+web+'/pipsniff/':pathToFileURL('beSinffaJewled.html').href;

async function test(){
  const browser=process.argv.includes('--webkit')?await webkit.launch():
    await chromium.launch({channel:process.env.BROWSER || 'chrome'});
  try {
    const page=await browser.newPage({offline:!web,hasTouch:true,isMobile:true,
      deviceScaleFactor:2,viewport:{width:392,height:697}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.addInitScript(()=>{
      if(!window.AudioBufferSourceNode) return;
      window.lines=[];
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(when,offset,duration){
        const cue=Object.values(QUIPS).flat().find(([s,d])=>s===offset && d===duration);
        if(cue){
          lines.push(cue[2]);
          window.tape=this.buffer;
        }
        return start.apply(this,arguments);
      };
    });
    await page.goto(url);
    const tap=id=>page.locator('#'+id).tap();
    await tap('settings');
    assert.equal(await page.inputValue('#cast'),'crew');
    assert.ok(await page.locator('dialog').evaluate(d=>d.scrollHeight<=d.clientHeight+1));
    await tap('audition');
    if(process.argv.includes('--webkit') && !await page.evaluate(()=>!!window.AudioBufferSourceNode)){
      // Windows WebKit can play the music but ships without Web Audio.
      await page.selectOption('#cast','classic');
      await page.reload();
      await tap('settings');
      assert.equal(await page.inputValue('#cast'),'classic');
      await page.selectOption('#cast','crew');
      await tap('return');
      await tap('sound');
      await tap('settings');
      assert.ok(await page.locator('#audition').isDisabled());
      assert.deepEqual(errors,[]);
      console.log('WebKit controls, layout, saved style and mute passed. Audio checks skipped because Web Audio is unavailable.');
      return;
    }
    await page.waitForFunction(()=>window.tape);
    const stats=await page.evaluate(()=>{
      const samples=tape.getChannelData(0);
      let end=0,quietest=1;
      for(const [start,duration] of Object.values(QUIPS).flat()){
        if(start<end || start+duration>tape.duration) throw Error('Overlapping or truncated clip');
        end=start+duration;
        let peak=0;
        for(let i=Math.floor(start*tape.sampleRate);i<end*tape.sampleRate;i++)
          peak=Math.max(peak,Math.abs(samples[i]));
        quietest=Math.min(peak,quietest);
        document.getElementById('audition').click();
      }
      const cast=new Set(Object.values(QUIPS).flat().map(cue=>cue[3]));
      return {count:lines.length,unique:new Set(lines).size,wrapped:lines[0]===lines.at(-1),
        voices:cast.size,personal:lines.filter(s=>/pippa|pipsniff|\b(?:you|your|yours)\b/i.test(s)),
        quietest,rate:tape.sampleRate};
    });
    assert.equal(stats.count,129);
    assert.equal(stats.unique,128);
    assert.equal(stats.voices,14);
    assert.deepEqual(stats.personal,[]);
    assert.equal(stats.wrapped,true);
    assert.ok(stats.quietest>.1);
    console.log('Preview cycles through 128 distinct decoded clips.',stats);
    const fresh=await page.evaluate(()=>{
      const legacy=Array.from({length:96},(_,i)=>i);
      const pick=createBanter(legacy,()=>{});
      return [QUIPS.quick.indexOf(pick(1,false,'',-1))>=40,
        QUIPS.big.indexOf(pick(4,false,'',-1))>=24,QUIPS.flame.indexOf(pick(1,false,'flame',-1))>=4];
    });
    assert.deepEqual(fresh,[true,true,true],'Returning players get the new sketches first');
    // Rebuild the selector halfway through each run, as on a phone relaunch.
    const rotation=await page.evaluate(()=>{
      let memory=null;
      const reopen=()=>createBanter(memory,ids=>memory=JSON.parse(JSON.stringify(ids)));
      let choose=reopen();
      const counts={};
      for(const group of ['quick','big']){
        const seen=new Set();
        for(let i=0;i<QUIPS[group].length;i++){
          if(i===QUIPS[group].length/2) choose=reopen();
          seen.add(choose(group==='quick'?1:4,false,'',-1));
        }
        counts[group]=seen.size;
      }
      for(const group of Object.keys(QUIPS).slice(2)){
        const seen=new Set();
        for(let i=0;i<24;i++){
          const name=group==='comet'?(i%8?'row':'column'):group;
          const cue=choose(3,false,name,-1);
          if(QUIPS[group].includes(cue)){
            if(i%4) throw Error('Special reply repeated too soon');
            seen.add(cue);
          }
          if(i===5) choose=reopen();
        }
        counts[group]=seen.size;
      }
      const before=memory.slice();
      choose(4,true,'star',-1);
      choose(1,true,'',0);
      if(memory.join()!==before.join()) throw Error('Preview changed the saved rotation');
      return counts;
    });
    assert.deepEqual(rotation,{quick:48,big:32,flame:6,star:6,prism:6,nova:6,comet:6,
      supernova:6,cascade:6,aurora:6});
    console.log('All jokes reached across simulated restarts.',rotation);
    // A separate mixer lets us exercise gameplay timing without changing the save.
    await page.evaluate(()=>{
      window.probe=createMusic({voice:78,cast:'crew',music:0,sounds:0,muted:false},0,()=>{});
      probe.start();
    });
    await page.waitForFunction(()=>QUIPS.flame.some(q=>q[2]===lines.at(-1)) || probe.praise(1,false,'flame'));
    const checks=await page.evaluate(()=>{
      const blocked=!probe.praise(5) && !probe.praise(-1);
      lines.length=0;
      for(let i=0;i<7;i++) probe.praise(1,true,'flame');
      return {blocked,unique:new Set(lines.slice(0,6)).size,wrapped:lines[6]===lines[0]};
    });
    assert.deepEqual(checks,{blocked:true,unique:6,wrapped:true});
    assert.equal(await page.evaluate(()=>localStorage.getItem('beSinffaJewled.v1.crew')),null);
    await page.selectOption('#cast','classic');
    await page.reload();
    await tap('settings');
    assert.equal(await page.inputValue('#cast'),'classic');
    assert.deepEqual(errors,[]);
    console.log('Special replies, spacing, interruption protection and saved style passed.');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
