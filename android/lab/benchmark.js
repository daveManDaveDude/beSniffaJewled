// Drive the same D-pad actions through the actual TV control handler.
(()=>{
  const {mode,stats}=Lab, $=id=>document.getElementById(id);
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())));
  const log=(...args)=>console.log('LAB '+args.join(' '));
  const requireTest=(ok,reason)=>{if(!ok)throw Error(reason);};
  function title(text) {
    let tag=$('labLabel');
    if(!tag) {
      tag=document.createElement('div');
      tag.id='labLabel';
      tag.style.cssText='position:fixed;top:1%;left:2%;z-index:8;font:bold 2.4vh sans-serif;'+
        'background:#0c1234ef;color:#a4fbff;border-radius:.4em;padding:.28em .7em;pointer-events:none';
      document.body.append(tag);
    }
    tag.textContent=text;
  }
  async function sample(label,active,paint) {
    const gaps=[];
    stats.frames=stats.draws=stats.max=stats.flat=0;
    await frame();
    const start=performance.now();
    let last=start;
    log('START');
    do {
      if(paint) paint(last-start);
      const t=await frame();
      gaps.push(t-last);last=t;
      requireTest(!document.hidden && t-start<13000,'interrupted or timed out');
    } while(active(last-start));
    gaps.sort((a,b)=>a-b);
    const n=gaps.length,ms=Math.round(last-start);
    log('RESULT',mode,label,'ms='+ms,'frames='+n,'fps='+(1000*n/ms).toFixed(1),
      'p95='+Math.round(gaps[Math.ceil(.95*n)-1]),'over50='+gaps.filter(x=>x>50).length,
      'meshes='+stats.draws,'meshFrames='+stats.frames,'peak='+stats.max,'flat='+stats.flat);
  }
  async function gpu() {
    requireTest(!window.tvKey,'game loop is running');
    document.body.classList.add('ready');
    document.querySelector('.scene').classList.add('visible');
    const canvas=$('jewels');
    canvas.width=canvas.height=800;
    canvas.style.display='block';
    const glass=createGlass(canvas,$('atlas'),()=>{});
    requireTest(glass && !canvas.hidden,'WebGL 2 or shader unavailable');
    const gl=canvas.getContext('webgl2');
    Lab.info(gl);
    const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const lamp={x:400,y:400,strength:.2};
    const gems=Array.from({length:64},(_,i)=>({colour:i%8}));
    for(const count of [2,16,64]) {
      title('WebGL 2   ·   '+count+' jewels   ·   800 × 800');
      const queries=[];
      let index=0;
      function render(t) {
        requireTest(glass.start(t,lamp),'context lost');
        for(let i=0;i<count;i++) {
          const cell=(i*17)%64,a=t*.004+i;
          glass.gem(gems[i],50+100*(cell%8),50+100*Math.floor(cell/8),1,
                    .25*Math.sin(a),.25*Math.cos(a),.1*Math.sin(a),.4,i*1.49);
        }
      }
      for(let i=0;i<12;i++)render(await frame());
      const pixel=new Uint8Array(4);
      gl.readPixels(50,750,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      requireTest(pixel[3]>0 && gl.getError()===gl.NO_ERROR,'empty mesh or GL error');
      if(timer) gl.getParameter(timer.GPU_DISJOINT_EXT);
      await sample('jewels'+count,t=>t<2500,t=>{
        const query=timer && index++%4===0 && gl.createQuery();
        if(query) gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
        render(t);
        if(query) {
          gl.endQuery(timer.TIME_ELAPSED_EXT);
          queries.push(query);
        }
      });
      await wait(130);
      let times=[];
      if(timer && !gl.getParameter(timer.GPU_DISJOINT_EXT)) {
        times=queries.filter(q=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))
          .map(q=>gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6).sort((a,b)=>a-b);
      }
      for(const q of queries)gl.deleteQuery(q);
      log('CHECK','pixels='+pixel.join(','),'jewels='+count,'samples='+times.length,
        'glMedianMs='+(times.length?times[Math.floor(times.length/2)].toFixed(2):'unavailable'));
      requireTest(gl.getError()===gl.NO_ERROR,'GL error');
    }
  }

  async function compare() {
    requireTest(['baseline','hybrid','full'].includes(mode) && window.tvKey,'invalid scenario');
    if(mode!=='baseline')requireTest(Lab.ready(),mode+' unavailable');
    const original=Jewels.settle;
    let seed;
    const refill=()=>(seed=seed*16807%2147483647)/2147483647;
    Jewels.settle=(board,result,level,random,chain)=>original(board,result,level,refill,chain);
    title(mode==='baseline'?'8.0.2   ·   Canvas':graphicsLabel());
    await wait(1500);
    for(let i=0;i<3;i++) {
      for(const heavy of [false,true]) {
        seed=1;
        $('new').click();
        await wait(450);
        if(mode==='full')requireTest(stats.visible===64,'incomplete 3D board');
        const keys=heavy?['right','right','right','right','down','down','ok','down']:['ok','right'];
        for(const k of keys) { window.tvKey(k); await wait(130); }
        const phase=(i===0?'warmup-':'')+(heavy?'cascade':'simple')+i;
        window.tvKey('ok');
        requireTest($('hint').disabled,'swap failed');
        await sample(phase,()=>$('hint').disabled);
        const save=JSON.parse(localStorage.getItem('beSinffaJewled.v1.board'));
        requireTest(save.score===(heavy?860:30) && save.bestChain===(heavy?2:1),'different game outcome');
        requireTest(mode==='baseline'?stats.draws===0:stats.draws>0 && !stats.lost && Lab.ready(),'wrong renderer');
        if(mode==='full')requireTest(stats.max===64 && stats.flat===0,'partial 3D frame');
        await wait(420);
      }
    }
    log('CHECK','scores=30,860','losses='+stats.lost);
  }

  function graphicsLabel() {
    return '3D test   ·   '+(!Lab.ready()?'2D fallback':Lab.full?'Full 3D':'Hybrid');
  }
  if(mode==='play') {
    window.addEventListener('load',()=>{
      const field=document.createElement('label');
      field.textContent='Jewel graphics';
      const select=document.createElement('select');
      select.id='renderer';
      select.add(new Option('Full 3D','full'));
      select.add(new Option('Hybrid','hybrid'));
      field.append(select);
      $('options').prepend(field);
      function update() {
        select.disabled=!Lab.ready();
        title(graphicsLabel());
      }
      select.onchange=()=>{
        Lab.switchTo(select.value==='full');
        update();
      };
      $('jewels').addEventListener('webglcontextlost',update);
      $('jewels').addEventListener('webglcontextrestored',update);
      update();
    });
    return;
  }
  window.addEventListener('load',async ()=>{
    try {
      await wait(0);
      log('RUN',mode,innerWidth,innerHeight,devicePixelRatio);
      if(mode==='gpu')await gpu();
      else await compare();
    } catch(e) {log('FAIL',String(e));}
    finally {log('DONE');}
  },{once:true});
})();
