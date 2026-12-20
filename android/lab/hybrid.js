// This file is added only to the standalone test package.
const Lab=(()=>{
  const mode=location.hostname==='benchmark.invalid'?location.pathname.slice(1):'play';
  const stats={draws:0,frames:0,max:0,lost:0};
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
    return {badge:flat.badge,draw(g,x,y,size,rx,ry,spin,shine) {
      // Keep badges above their host jewels and leave tiny blast vibrations
      // in 2D. Only the picked pair and rolling/falling pieces use meshes.
      const moving=spin!==0 || shine===.74 || Math.abs(ry)>.25;
      if(!g.power && moving && (current || glass.start(time,lamp))) {
        ctx.drawImage(shadows[g.colour],x-50*size,y-50*size,100*size,100*size);
        glass.gem(g,x,y,size,rx,ry,spin,shine,g.colour*1.49);
        current++;
      } else flat.draw(g,x,y,size,rx,ry,spin,shine);
    }};
  }
  function begin(t) {current=0;time=t;}
  function end() {
    if(current) {
      stats.frames++;stats.draws+=current;stats.max=Math.max(stats.max,current);
    } else if(last) glass.start(time,lamp);
    last=current;
  }
  return {mode,stats,info,begin,end,tiles,ready:()=>gl && !gl.isContextLost() && !layer.hidden};
})();
