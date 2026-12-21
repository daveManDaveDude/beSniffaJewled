// This file is added only to the standalone test package.
const Lab=(()=>{
  const mode=location.hostname==='benchmark.invalid'?location.pathname.slice(1):'play';
  const stats={draws:0,frames:0,max:0,lost:0,flat:0,visible:0};
  let gl,layer,current=0;

  function info(gl) {
    const dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const value=id=>gl.getParameter(id);
    const attributes=gl.getContextAttributes();
    console.log('LAB GL '+JSON.stringify({mode,version:value(gl.VERSION),renderer:value(gl.RENDERER),
      vendor:dbg && value(dbg.UNMASKED_VENDOR_WEBGL),device:dbg && value(dbg.UNMASKED_RENDERER_WEBGL),
      antialias:attributes.antialias,samples:value(gl.SAMPLES),
      timer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')}));
  }
  // Count calls to the release renderer. Test-only hooks are inserted by
  // prepare.cjs. The production app has no benchmark or logging interface.
  function glass(canvas,atlas,invalidate) {
    if(mode==='baseline') {canvas.hidden=true;return null;}
    const renderer=createGlass(canvas,atlas,invalidate);
    if(!renderer || canvas.hidden) return renderer;
    layer=canvas;
    gl=canvas.getContext('webgl2');
    info(gl);
    canvas.addEventListener('webglcontextlost',()=>stats.lost++);
    const gem=renderer.gem;
    renderer.gem=(...args)=>{current++;gem(...args);};
    return renderer;
  }
  function end() {
    stats.visible=current;
    if(current) {
      stats.frames++;stats.draws+=current;stats.max=Math.max(stats.max,current);
    }
    current=0;
  }
  return {mode,stats,info,end,glass,
    get full() {return document.getElementById('renderer').value==='full';},
    ready:()=>gl && !gl.isContextLost() && !layer.hidden};
})();
