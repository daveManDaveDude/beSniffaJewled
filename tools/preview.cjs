// Film actual moves in a fresh, offline copy. Advance the clock by one
// frame at a time so PNG/JPEG capture speed cannot introduce stutter.
// Audio is the game's Web Audio graph rendered on the same frame clock.
const fs=require('node:fs');
const {spawn,execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const J=require('../src/game');
const dry=process.argv.includes('--dry');
const specials=process.argv.includes('--specials');
const portrait=specials || process.argv.includes('--pairs');
const fps=60, rate=48000;
const ff=process.env.FFMPEG || 'ffmpeg';
const seed=Number(process.env.SEED || 1412);
const turns=Number(process.env.TURNS || 7);
const folder='work';
const target=specials?'previews/Pippas-specials.mp4':portrait?'previews/Special-pairs.mp4':'previews/beSinffaJewled.mp4';
const base=folder+(specials?'/specials':portrait?'/pairs':'/film');
const raw=base+'.raw', video=base+'.mp4';

function clockScript({seed,fps,rate,portrait}) {
  if(portrait) localStorage.setItem('beSinffaJewled.v1.musicPosition','235.62');
  let list=[],current=0,ends=[];
  const rendered=new OfflineAudioContext(2,rate*56,rate);
  const animationTimes=new WeakMap();
  Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
  window.requestAnimationFrame=fn=>list.push(fn);
  Object.defineProperty(performance,'now',{value:()=>100+current*1000});
  window.frame=async n=>{
    current=n/fps;
    const jobs=list;
    list=[];
    ends=ends.filter(([t,callback])=>{
      if(t>current) return true;
      callback();return false;
    });
    for(const job of jobs) job(performance.now());
    await Promise.resolve();
    for(const a of document.getAnimations()) {
      if(!animationTimes.has(a)) {a.pause();animationTimes.set(a,current);}
      const t=1000*(current-animationTimes.get(a));
      a.currentTime=t;
      if(t>=a.effect.getComputedTiming().endTime) a.finish();
    }
    return document.getElementById('hint').disabled;
  };
  const play=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(start=0,offset=0,length) {
    if (length && this.onended) {
      ends.push([start+length/this.playbackRate.value,this.onended]);
      this.onended=null;
    }
    return play.apply(this,arguments);
  };
  let bed;
  HTMLMediaElement.prototype.play=async()=>{};
  window.AudioContext=function(){
    return new Proxy(rendered,{get(o,k) {
      if(k==='currentTime') return current;
      if(k==='state') return 'running';
      if(k==='createMediaElementSource') return el=>{
        const node=o.createBufferSource();
        const start=current,offset=el.currentTime;
        bed=fetch(el.src).then(r=>r.arrayBuffer()).then(bytes=>o.decodeAudioData(bytes))
          .then(buffer=>{node.buffer=buffer;node.start(start,offset);});
        return node;
      };
      const value=Reflect.get(o,k);
      return typeof value==='function'?value.bind(o):value;
    }});
  };
  window.mix=async count=>{
    await bed;
    const track=await rendered.startRendering();
    const left=track.getChannelData(0), right=track.getChannelData(1);
    const chunks=[];
    let peak=0;
    for(let start=0;start<count;start+=8192) {
      const a=new Int16Array(Math.min(8192,count-start)*2);
      for(let i=0;i<a.length/2;i++) {
        peak=Math.max(peak,Math.abs(left[start+i]),Math.abs(right[start+i]));
        a[i*2]=Math.max(-32767,Math.min(32767,32767*left[start+i]));
        a[i*2+1]=Math.max(-32767,Math.min(32767,32767*right[start+i]));
      }
      chunks.push(btoa(String.fromCharCode(...new Uint8Array(a.buffer))));
    }
    return {peak,chunks};
  };
}
async function film() {
  fs.mkdirSync(folder,{recursive:true});
  fs.mkdirSync('previews',{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
  let ffmpeg;
  try {
    const issues=[];
    const dimensions=portrait?{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}
      :{viewport:{width:1920,height:1080}};
    const p=await browser.newPage({offline:true,...dimensions});
    p.on('pageerror',e=>{issues.push(e.message);console.error(e.message);});
    await p.addInitScript(clockScript,{seed,fps,rate,portrait});
    await p.goto(pathToFileURL('beSinffaJewled.html').href);
    await p.waitForTimeout(380);
    const g=await p.locator('#grid').boundingBox();
    const xy=i=>[g.x+(i%8+.5)*g.width/8,g.y+(Math.floor(i/8)+.5)*g.height/8];
    let finished;
    if(!dry) {
      ffmpeg=spawn(ff,['-y','-hide_banner','-loglevel','error','-f','image2pipe',
        '-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-vf','scale=out_color_matrix=bt709:out_range=tv',
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
        '-c:v','libx264','-threads','6','-preset','fast','-crf',portrait?'18':'16','-pix_fmt','yuv420p',video],
        {stdio:['pipe','ignore','inherit'],windowsHide:true});
      finished=once(ffmpeg,'exit');
    }
    let frame=0,active=false;
    async function step(num) {
      for(let i=0;i<num;i++) {
        assert.ok(frame<fps*55,'Preview exceeded the offline recording window');
        active=await p.evaluate(n=>window.frame(n),frame);
        if(!dry) {
          const data=await p.screenshot({type:'jpeg',quality:96,timeout:15000});
          if(!ffmpeg.stdin.write(data)) await once(ffmpeg.stdin,'drain');
        }
        frame++;
      }
    }
    const click=async i=>p.mouse.click(...xy(i));
    const drag=async(a,b)=>{
      const [x,y]=xy(a),[u,v]=xy(b);
      await p.mouse.move(x,y);
      await p.mouse.down();
      await step(6);
      for(let j=1;j<=8;j++){
        const q=(j/8)**1.7*.8;
        await p.mouse.move(x+(u-x)*q,y+(v-y)*q);
        await step(1);
      }
      await p.mouse.up();
    };
    async function showExamples() {
      // Run the in-game examples from the help menu using touch.
      const tap=async selector=>{
        const r=await p.locator(selector).boundingBox();
        assert.ok(r);
        await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
      };
      await step(32);await tap('#help');await step(58);
      if(!specials) await tap('#pairs');
      await step(80);
      const examples=specials?['flame','star','prism','supernova','tour']:
        ['crossfire','starfall','supernova','meteor','constellation','aurora'];
      for(const name of examples) {
        console.log('At', (frame/fps).toFixed(2),'showing',name);
        await tap(name==='tour'?'#tour':'[data-'+(specials?'jewel':'example')+'="'+name+'"]');
        await step(1);
        assert.ok(active);
        while(active) await step(1);
        await step(40);
      }
      await tap('#return');
      await step(94);
    }
    async function play() {
    await step(24);
    await p.keyboard.press('h');
    await step(50);
    const opening=await p.evaluate(()=>JSON.parse(localStorage.getItem('beSinffaJewled.v1.board')));
    let {a,b}=J.hint(opening),previous=0;
    for(let i=0;i<turns;i++){
      console.log('At', (frame/fps).toFixed(2),'swap',a,b);
      if(i===0 || i===2) {
        await click(a); await step(21); await click(b);
      } else await drag(a,b);
      await p.mouse.move(1,1);
      await step(1);
      assert.ok(active);
      while(active) await step(1);
      const state=await p.evaluate(()=>JSON.parse(localStorage.getItem('beSinffaJewled.v1.board')));
      assert.ok(state.score>previous);
      previous=state.score;
      console.log('Score',state.score,'hearts',state.hearts,'pairs',state.gifts,
        'time',(frame/fps).toFixed(2),'s');
      const best=J.bestMove(state.board);
      if(!best) throw new Error('Unexpected dead board');
      a=best.a;b=best.b;
      if(state.gifts===1 && i<turns-1) {
        // Take the offered prism + comet if an unrelated power is also nearby.
        for(let j=0;j<64;j++) if(state.board[j].power==='prism'){
          const k=[j+1,j+8].find(k=>J.adjacent(j,k) && state.board[k].power==='row');
          if(k!==undefined) {a=j;b=k;break;}
        }
      }
      const copy=state.board.slice();
      J.swap(copy,a,b);
      const w=J.wave(copy,a,b);
      console.log('Next',w.combo || w.effects.map(e=>e.power).join(' + ') || 'regular',w.hit.size);
      await step(i===turns-1?143:w.combo?77:47);
    }
    }
    if(portrait) await showExamples();
    else await play();
    if(ffmpeg) {
      ffmpeg.stdin.end();
      const [status]=await finished;
      assert.equal(status,0);
    }
    assert.deepEqual(issues,[]);
    const out=await p.evaluate(count=>window.mix(count),frame*rate/fps);
    fs.writeFileSync(raw,Buffer.concat(out.chunks.map(s=>Buffer.from(s,'base64'))));
    const duration=frame/fps;
    console.log('Total frames',frame,'duration',duration,'peak',out.peak);
    assert.ok(out.peak>.1 && out.peak<=1);
    if(!dry) {
      const ready=base+'-ready.mp4';
      execFileSync(ff,['-y','-loglevel','error','-i',video,'-f','s16le','-ar',String(rate),'-ac','2','-i',raw,
        '-c:v','copy','-c:a','aac','-b:a','224k','-af','afade=t=out:st='+(duration-1.45)+':d=1.45',
        '-movflags','+faststart','-shortest',ready],{windowsHide:true});
      fs.copyFileSync(ready,target);
    }
  } finally {
    if(ffmpeg && ffmpeg.exitCode===null) ffmpeg.kill();
    await browser.close();
  }
}
film().catch(e=>{console.error(e);process.exitCode=1;});
