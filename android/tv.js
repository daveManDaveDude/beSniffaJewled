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

// The remote has two routes to the same commands. Back opens a labelled list
// from any resting square. Moving past the left edge uses the visible controls.
function installTV(music,control,menu,panel,state) {
  const $=id=>document.getElementById(id);
  const dialog=$('dialog'),quick=$('tvMenu');
  const delta={left:-1,right:1,up:-8,down:8};
  const tips=document.createElement('div');
  tips.id='tvTips';
  $('hud').append(tips);
  $('fullscreen').hidden=true;
  $('guide').querySelector('p').textContent='Press OK on two neighbours to swap. Match three of one colour across or down.';
  $('guide').querySelector('.keyboard').textContent='Back cancels a selection or opens the game menu for Settings and New game.';
  $('guide').querySelector('.tours').previousElementSibling.textContent='Two specials can swap without a match. Choose a jewel above for a demo.';
  $('confirm').querySelector('p').textContent='Start again at level 1? This replaces the board, score and starlight on this TV. Your settings stay the same.';
  let menuOrigin=null,pad=false;
  const remoteGuide=$('guide').querySelector('.keyboard').textContent;
  const setPad=active=>{
    if(pad===active) return;
    pad=active;
    $('guide').querySelector('.keyboard').textContent=pad
      ?'Circle cancels. Square hints. Triangle mutes. L1 powers. R1 scores.'
      :remoteGuide;
    $('guide').querySelector('p').textContent=pad
      ?'Move with the left stick. Cross selects. Flick the right stick to swap.'
      :'Press OK on two neighbours to swap. Match three of one colour across or down.';
  };
  const boardTip=()=>{
    const s=state();
    if(pad) {
      tips.textContent=s.over?'Cross results  ·  Options menu':
        s.armed?'Cross casts  ·  Circle cancels':s.selected>=0?'Cross swaps  ·  Circle cancels':
        s.hint?'Circle clears hint':'Cross selects  ·  Options menu';
      return;
    }
    tips.textContent=s.over?'OK results   ·   Back for menu':
      s.armed?'OK casts   ·   Back cancels':s.selected>=0?'OK swaps   ·   Back cancels':
      s.hint?'Back clears hint':'OK selects   ·   Back for menu';
  };
  function board() {
    menuOrigin=null;
    control('move',0);
    boardTip();
  }
  const focus=item=>item.focus({preventScroll:true});
  function openMenu(start) {
    panel('tvMenu','Game menu');
    for(const action of ['hint','magic']) quick.querySelector('[data-action="'+action+'"]').hidden=state().over;
    $('tvBalance').textContent=$('balance').textContent+' starlight';
    $('tvSound').textContent=$('sound').getAttribute('aria-label');
    $('tvSound').parentElement.classList.toggle('muted',$('sound').classList.contains('muted'));
    focus(start || quick.firstElementChild);
    menuOrigin=null;
  }
  for(const button of quick.querySelectorAll('[data-action]')) {
    button.onclick=()=>{
      menuOrigin=button;
      $(button.dataset.action).click();
      if(button.dataset.action==='hint') dialog.close();
      else if(button.dataset.action==='sound') openMenu(button);
    };
  }

  // A step across a row must reach the next button before it can go back
  // onto the board. Down also keeps the old Hint, Sound, Help, Settings path.
  const links={
    title:{down:'scores'},
    scores:{up:'title',down:'quest'},
    quest:{up:'scores',down:'hint'},
    hint:{up:'quest',right:'magic',down:'sound'},
    magic:{up:'quest',left:'hint',down:'settings'},
    sound:{up:'hint',right:'help',down:'help'},
    help:{up:'hint',left:'sound',right:'settings',down:'settings'},
    settings:{up:'magic',left:'help',down:'title'}
  };
  function showTool(id) {
    const item=$(id);
    focus(item);
    tips.textContent=(id==='quest'?'Level goal':id==='magic'?'Power-ups':item.getAttribute('aria-label') || 'Hint')+'   ·   Back to play';
  }
  function enterPanel() {
    // A second OK can never approve a reset. Start over is one Up away.
    focus(!$('results').hidden?$('finalScores'):$('confirm').hidden?$('close'):$('return'));
    dialog.scrollTop=0;
  }
  function panelKey(key) {
    const active=document.activeElement;
    if(key==='menu') {dialog.close();board();return true;}
    if(key==='ok' && !quick.hidden && active===$('tvExit')) return false;
    if(key==='back' && !$('gallery').hidden) {
      $('instructionsBack').click();
      $('pairs').focus();
      return true;
    }
    if(key==='back' && menuOrigin && $('namePad').hidden) {
      openMenu(menuOrigin);
      return true;
    }
    // Buttons on the same line also work horizontally. Leave sliders,
    // drop-downs and the on-screen name pad with their own editing keys.
    if((key==='left' || key==='right') && active.closest('.tours,.scoreActions,#scoreForm')) {
      const group=active.closest('.tours,.scoreActions,#scoreForm');
      const items=[...group.querySelectorAll('input,button')].filter(el=>!el.disabled && el.getClientRects().length);
      items[items.indexOf(active)+delta[key]]?.focus();
      return true;
    }
    const before=dialog.dataset.view;
    menu(key==='ok'?'accept':key==='back'?'back':'move',delta[key] || 0);
    if(!dialog.open) {
      if(!state().busy) board();
    } else if(before!==dialog.dataset.view) enterPanel();
    return true;
  }
  window.tvKey=(key,controller=false)=>{
    setPad(controller);
    if(key==='padOff') {boardTip();return true;}
    const s=state();
    music.start();
    if(dialog.open) {
      if(controller && key!=='menu' && key!=='ok' && key!=='back' && !delta[key]) return true;
      return panelKey(key);
    }
    if(s.passage) {
      if(key==='ok' || key==='back') control('accept');
    } else if(s.busy) {
      // Don't queue another move while the game is still resolving this one.
      return true;
    } else {
      const id=document.activeElement.id;
      if(controller && ['hint','magic','scores','help','sound'].includes(key)) {
        if(s.over && (key==='hint' || key==='magic')) return true;
        control(key);
        if(dialog.open) enterPanel();
        else board();
      } else if(controller && key.startsWith('swap-')) {
        const direction=delta[key.slice(5)];
        if(direction && !s.armed && !s.over && !Object.prototype.hasOwnProperty.call(links,id)) {
          control('swap',direction);
          boardTip();
        }
      } else if(key==='menu') {
        control('back');
        openMenu();
      } else if(Object.prototype.hasOwnProperty.call(links,id)) {
        if(key==='back') board();
        else if(key==='ok') {
          $(id).click();
          if(dialog.open) enterPanel();
          else if(id==='hint') board();
          else showTool(id);
        } else {
          let next=links[id][key];
          if(next==='quest' && ($('quest').hidden || $('quest').disabled)) next=links.quest[key];
          if(next==='magic' && $('magic').disabled) next=key==='up'?'hint':null;
          if(next) showTool(next);
          else if(key==='right') board();
        }
      } else if(key==='back') {
        if(s.selected<0 && !s.hint && !s.armed) openMenu();
        else {control('back');board();}
      } else if(key==='left' && s.cursor%8===0 && s.selected<0 && !s.armed) {
        showTool('hint');
      } else {
        if(key==='ok') control('accept');
        else if(delta[key]) control('move',delta[key]);
        boardTip();
      }
    }
    return true;
  };
  board();
}
