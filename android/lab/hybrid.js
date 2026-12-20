// This file is added only to the standalone test package.
const Lab=(()=>{
  const mode=location.hostname==='benchmark.invalid'?location.pathname.slice(1):'play';
  const stats={draws:0,frames:0,max:0,lost:0,flat:0,visible:0};
  let full=mode==='full' || mode==='play',overlay,switchBoard;
  let glass,gl,layer,current=0,last=0,time=0;
  const lamp={x:0,y:0,strength:0};

  function info(gl) {
    const dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const value=id=>gl.getParameter(id);
    const attributes=gl.getContextAttributes();
    console.log('LAB GL '+JSON.stringify({mode,version:value(gl.VERSION),renderer:value(gl.RENDERER),
      vendor:dbg && value(dbg.UNMASKED_VENDOR_WEBGL),device:dbg && value(dbg.UNMASKED_RENDERER_WEBGL),
      antialias:attributes.antialias,samples:value(gl.SAMPLES),
      timer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')}));
  }
  // Full 3D covers the entire grid. Keep emblems, hints and captions above
  // the glass, at the same resolution as the board without the web mask.
  function effects(ctx,fx) {
    if(!full) {
      fx.style.display='none';
      overlay=null;
      return ctx;
    }
    fx.width=fx.height=800;
    fx.style.cssText='display:block;inset:4.25%;width:91.5%;height:91.5%;mask-image:none';
    overlay=fx.getContext('2d');
    return overlay;
  }
  function tiles(ctx,sprites,shadows,atlas,canvas,invalidate) {
    const flat=createTVStones(ctx,sprites,shadows);
    if(mode==='baseline') return flat;
    layer=canvas;
    layer.width=layer.height=800;
    glass=createGlass(layer,atlas,invalidate);
    if(!glass || layer.hidden) {
      console.log('LAB NO_WEBGL');
      return flat;
    }
    gl=layer.getContext('webgl2');
    info(gl);
    layer.addEventListener('webglcontextlost',()=>stats.lost++);
    layer.style.display='block';
    const sockets=new Map();
    let badges;
    function badge(s) {
      if(!full) return flat.badge(s);
      if(!badges) badges=createTVStones(overlay,sprites,shadows);
      badges.badge(s);
    }
    return {badge,draw(g,x,y,size,rx,ry,spin,shine,i) {
      const moving=spin!==0 || shine===.74 || Math.abs(ry)>.25;
      if((full || (!g.power && moving)) && (current || glass.start(time,lamp))) {
        ctx.drawImage(shadows[g.colour],x-50*size,y-50*size,100*size,100*size);
        if(g.power) {
          if(!sockets.has(g.colour)) sockets.set(g.colour,Light.texture(140,c=>{
            c.translate(70,70);
            Light.socket(c,Light.palette[g.colour]);
          }));
          ctx.drawImage(sockets.get(g.colour),x-70*size,y-70*size,140*size,140*size);
        }
        glass.gem(g,x,y,size,rx,ry,spin,shine,(full?i:g.colour)*1.49);
        current++;
      } else {
        stats.flat++;
        flat.draw(g,x,y,size,rx,ry,spin,shine);
      }
    }};
  }
  function begin(t) {
    current=0;time=t;
    if(overlay)overlay.clearRect(0,0,800,800);
  }
  function end() {
    stats.visible=current;
    if(current) {
      stats.frames++;stats.draws+=current;stats.max=Math.max(stats.max,current);
    } else if(last) glass.start(time,lamp);
    last=current;
  }
  return {mode,stats,info,begin,end,tiles,effects,
    onSwitch(fn) {switchBoard=fn;},
    get full() {return full;},
    switchTo(useFull) {
      if(mode!=='play' || full===useFull) return;
      full=useFull;
      switchBoard();
    },
    ready:()=>gl && !gl.isContextLost() && !layer.hidden};
})();
