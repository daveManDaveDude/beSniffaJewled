// Standard dual-stick layout. Poll only while a controller is connected,
// and never accept input or run its motors when this tab has lost focus.
function attachController(sound,handle) {
  const byId=id=>document.getElementById(id);
  const dialog=byId('dialog');
  // A TV remote uses the same menu actions, delivered by the Activity.
  // Avoid polling the same buttons again through the browser's Gamepad API.
  if (document.documentElement.hasAttribute('data-tv')) return menu;
  if (!navigator.getGamepads) return;
  let running=false,gamepad=null,usingPad=false,lastButtons=[],lastDir=0,lastFlick=0,repeat=0;
  function motor() {
    return gamepad?.vibrationActuator || gamepad?.hapticActuators?.[0];
  }
  function stop() {
    usingPad=false;
    document.body.classList.remove('pad');
    if(motor()?.reset) {
      try {motor().reset()?.catch(()=>{});} catch { /* disconnected */ }
    }
  }
  sound.controller((ms,amount)=>{
    const m=motor();
    if(!m || !usingPad || !document.hasFocus()) return false;
    const duration=Math.round(16+ms*2.75);
    try {
      if(m.playEffect) m.playEffect('dual-rumble',{
        duration,startDelay:0,strongMagnitude:amount*amount*.82,weakMagnitude:amount
      }).catch(()=>{});
      else if(m.pulse) m.pulse(amount,duration).catch(()=>{});
      else return false;
      return true;
    } catch {return false;}
  });
  const pads=()=>{
    try {return Array.from(navigator.getGamepads()).filter(p=>p && p.connected && p.mapping==='standard');}
    catch {return [];}
  };
  function updatePad(pad) {
    if(gamepad?.index!==pad?.index) {
      stop();lastButtons=[];lastDir=0;lastFlick=0;
    }
    const changed=!!pad!==!!gamepad || !!motor()!==!!(pad?.vibrationActuator || pad?.hapticActuators?.[0]);
    gamepad=pad;
    if(changed) {
      byId('padKeys').hidden=!gamepad;
      byId('vibrationOption').hidden=!(motor() || (navigator.vibrate && navigator.maxTouchPoints));
    }
  }
  function menu(key,dir) {
    if(dialog.scoreKeys?.(key,dir)) return;
    const active=document.activeElement;
    const options=[...dialog.querySelectorAll('input,button,select')].filter(e=>!e.disabled && e.getClientRects().length);
    const pos=options.indexOf(active);
    if (key==='back' || key==='settings' || key==='help') {dialog.close(); return;}
    if (key==='accept' && active.tagName==='BUTTON') {active.click();return;}
    if (dir===8 || dir===-8) {
      const next=options[(pos+Math.sign(dir)+options.length)%options.length];
      next?.focus();
      next?.scrollIntoView({block:'nearest'});
      return;
    }
    if (active.type==='checkbox' && (key==='accept' || dir)) active.click();
    else if (active.type==='range' && dir) {
      active.valueAsNumber+=Math.sign(dir)*5;
      active.dispatchEvent(new Event('input'));
      if(active.id==='voice') active.dispatchEvent(new Event('change'));
    } else if (active.tagName==='SELECT' && (dir || key==='accept')) {
      const n=active.options.length;
      active.selectedIndex=(active.selectedIndex+(Math.sign(dir)||1)+n)%n;
      active.dispatchEvent(new Event('change'));
    }
  }
  function axis(x=0,y=0) {
    if(Math.max(Math.abs(x),Math.abs(y))<.59) return 0;
    return Math.abs(x)>Math.abs(y)?Math.sign(x):8*Math.sign(y);
  }
  function poll(t) {
    const available=pads();
    const pad=available.find(p=>p.buttons.some(b=>b.pressed) || p.axes.some(a=>Math.abs(a)>.59))
      || available.find(p=>p.index===gamepad?.index) || available[0];
    updatePad(pad);
    if (!pad) { running=false;return; }
    requestAnimationFrame(poll);
    const held=pad.buttons.map(b=>b.pressed);
    const dir=held[12]?-8:held[13]?8:held[14]?-1:held[15]?1:axis(pad.axes[0],pad.axes[1]);
    const flick=axis(pad.axes[2],pad.axes[3]);
    const down=n=>held[n] && !lastButtons[n];
    let action=down(9)?'settings':down(8)?'help':down(1)?'back':down(2)?'hint':down(3)?'sound':down(0)?'accept':'';
    if(!action && !dialog.open) action=down(4)?'magic':down(5)?'scores':'';
    if(!action && flick && !lastFlick && !dialog.open) action='swap';
    if(!action && dir && (dir!==lastDir || t>=repeat)) {
      action='move';repeat=t+(dir===lastDir?128:326);
    }
    lastDir=dir;lastFlick=flick;lastButtons=held;
    if(!action || document.hidden || !document.hasFocus()) return;
    usingPad=true;document.body.classList.add('pad');
    sound.start();
    if(dialog.open) menu(action,action==='move'?dir:0);
    else handle(action,action==='swap'?flick:dir);
  }
  function start() {
    if(!running) {running=true;requestAnimationFrame(poll);}
  }
  window.addEventListener('gamepadconnected',start);
  window.addEventListener('pointerdown',stop,{capture:true});
  window.addEventListener('keydown',stop,{capture:true});
  window.addEventListener('blur',stop);
  if(pads().length) start();
}
