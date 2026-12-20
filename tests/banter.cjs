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
      return {count:lines.length,unique:new Set(lines).size,wrapped:lines[0]===lines.at(-1),quietest};
    });
    assert.equal(stats.count,33);
    assert.equal(stats.unique,32);
    assert.equal(stats.wrapped,true);
    assert.ok(stats.quietest>.1);
    console.log('Preview cycles through 32 distinct decoded clips.',stats);
    // A separate mixer lets us exercise gameplay timing without changing the save.
    await page.evaluate(()=>{
      window.probe=createMusic({voice:78,cast:'crew',music:0,sounds:0,muted:false},0,()=>{});
      probe.start();
    });
    await page.waitForFunction(()=>lines.at(-1)===QUIPS.flame[0][2] || probe.praise(1,false,'flame'));
    const checks=await page.evaluate(()=>{
      const blocked=!probe.praise(5) && !probe.praise(-1);
      lines.length=0;
      for(let i=0;i<7;i++) probe.praise(1,true,'flame');
      return {blocked,unique:new Set(lines.slice(0,4)).size,
        repeat:lines.indexOf(QUIPS.flame[0][2])};
    });
    assert.deepEqual(checks,{blocked:true,unique:4,repeat:6});
    await page.selectOption('#cast','classic');
    await page.reload();
    await tap('settings');
    assert.equal(await page.inputValue('#cast'),'classic');
    assert.deepEqual(errors,[]);
    console.log('Special replies, spacing, interruption protection and saved style passed.');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
