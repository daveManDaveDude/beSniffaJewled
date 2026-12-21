// The packaged WebView intercepts these records without showing a dialog.
// Keep the existing origin and storage keys for upgrades from 8.0.2.
const tvStorage=(()=>{
  const native=navigator.userAgent.endsWith(' PippaTV/1');
  const mirrored=key=>native && (key==='beSinffaJewled.v1.board' || key==='beSinffaJewled.v1.sound' ||
    key==='beSinffaJewled.v1.crew' || key==='beSinffaJewled.v1.scores');
  return {
    getItem(key) {
      if(!mirrored(key)) return localStorage.getItem(key);
      const value=window.prompt(key,'');
      if(value) return value;
      const legacy=localStorage.getItem(key);
      if(legacy) window.prompt(key,legacy);
      return legacy;
    },
    setItem(key,value) {
      const saved=mirrored(key) && window.prompt(key,value)==='saved';
      try {localStorage.setItem(key,value);}
      catch(error) {if(!saved) throw error;}
    }
  };
})();

// Keep one board pixel per art unit. A resting tile then needs just one
// unscaled copy, even while its neighbours are tumbling.
function createTVStones(ctx,sprites,shadows) {
  const {texture,palette,socket,glow,emblem}=Light;
  const stones=new Map(),badges=new Map(),sockets=new Map();
  function shadow(g,x,y,size) {
    ctx.drawImage(shadows[g.colour],x-50*size,y-50*size,100*size,100*size);
    if(!g.power) return;
    if(!sockets.has(g.colour)) sockets.set(g.colour,texture(140,c=>{
      c.translate(70,70);
      socket(c,palette[g.colour]);
    }));
    ctx.drawImage(sockets.get(g.colour),x-70*size,y-70*size,140*size,140*size);
  }
  function draw(g,x,y,size,rx,ry,spin,shine) {
    const id=g.colour+(g.power?10:0);
    if(!stones.has(id)) {
      stones.set(id,texture(100,c=>{
        c.globalAlpha=.89;
        c.drawImage(shadows[g.colour],0,0,100,100);
        c.globalAlpha=1;
        c.translate(50,50);
        if(g.power) socket(c,palette[g.colour]);
        c.imageSmoothingQuality='high';
        c.drawImage(sprites[g.colour],-50,-50,100,100);
      }));
    }
    const tile=stones.get(id);
    if(spin || rx || ry || size!==1) {
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(spin);
      ctx.scale(size*Math.cos(ry),size*Math.cos(rx));
      ctx.drawImage(tile,-50,-50);
      ctx.restore();
    } else ctx.drawImage(tile,x-50,y-50);
    if(shine) glow(ctx,x,y-9,37*size,'#fffed8',shine*.43);
  }
  // Keep the normal animated emblems at rest. During a cascade move
  // a cached emblem with each special instead of tracing its paths again.
  function badge(light,{g,x,y,k}) {
    if(!badges.has(g.power)) {
      badges.set(g.power,texture(128,c=>emblem(c,g,64,64,1,0)));
    }
    light.drawImage(badges.get(g.power),x-64*k,y-64*k,128*k,128*k);
  }
  return {draw,badge,shadow};
}

// Included only in the offline TV edition. Return false on Back at the
// board root to let Android close the activity. All other keys stay here.
function installTV(music,control,menu,state) {
  const $=id=>document.getElementById(id);
  const dialog=$('dialog');
  const tools=['hint','sound','help','settings','magic','scores','title'].map($);
  const delta={left:-1,right:1,up:-8,down:8};
  const tips=document.createElement('div');
  tips.id='tvTips';
  $('hud').append(tips);
  $('fullscreen').hidden=true;
  $('guide').querySelector('p').textContent='Choose a jewel with OK. Move one square and press OK to swap. Match three of one colour across or down.';
  $('guide').querySelector('.keyboard').textContent='Left from the first column opens the controls. Use Back to cancel.';
  $('guide').querySelector('.tours').previousElementSibling.textContent='Two specials can swap without a match. Choose a jewel above for a demo.';
  function board() {
    control('move',0);
    tips.textContent=state().armed?'OK casts   ·   Back cancels':'OK selects   ·   Left edge for menu';
  }
  function showTool(index) {
    const item=tools[(index+tools.length)%tools.length];
    item.focus({preventScroll:true});
    tips.textContent=(item.getAttribute('aria-label') || 'Hint')+'   ·   Right to play';
  }
  function panelKey(key) {
    if (key==='back' && !$('gallery').hidden) {
      $('instructionsBack').click();
      $('pairs').focus();
      return;
    }
    const before=$('heading').textContent;
    menu(key==='ok'?'accept':key==='back'?'back':'move',delta[key] || 0);
    if (!dialog.open) {
      if (!state().busy) board();
    } else if (before!==$('heading').textContent) {
      // Never put focus on the destructive action by default.
      ($('confirm').hidden?$('close'):$('return')).focus({preventScroll:true});
      dialog.scrollTop=0;
    }
  }
  window.tvKey=key=>{
    const s=state();
    music.start();
    if (dialog.open) {
      panelKey(key);
    } else if (s.passage) {
      if (key==='ok' || key==='back') control('accept');
    } else if (s.busy) {
      // Don't queue a second swap or leave halfway through a cascade.
      return true;
    } else {
      const index=tools.indexOf(document.activeElement);
      if (index!==-1) {
        if (key==='right' || key==='back') board();
        else if (key==='up' || key==='down') showTool(index+Math.sign(delta[key]));
        else if (key==='ok') {
          tools[index].click();
          if (dialog.open) {
            $('close').focus({preventScroll:true});
            dialog.scrollTop=0;
          } else if (tools[index]===$('hint')) board();
          else showTool(index);
        }
      } else if (key==='back') {
        if (s.selected<0 && !s.hint && !s.armed) return false;
        control('back');
        board();
      } else if (key==='left' && s.cursor%8===0 && s.selected<0 && !s.armed) {
        showTool(0);
      } else {
        if (key==='ok') control('accept');
        else if (delta[key]) control('move',delta[key]);
        tips.textContent=state().armed?'OK casts   ·   Back cancels':
          state().selected>=0?'OK swaps   ·   Back cancels':'OK selects   ·   Left edge for menu';
      }
    }
    return true;
  };
  board();
}
