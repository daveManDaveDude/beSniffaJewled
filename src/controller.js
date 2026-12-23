// Standard dual-stick layout. Poll only while a controller is connected,
// and never accept input or run its motors when this tab has lost focus.
function attachController(sound,handle) {
  const byId=id=>document.getElementById(id);
  const dialog=byId('dialog');
  // A TV remote uses the same menu actions, delivered by the Activity.
  // Avoid polling the same buttons again through the browser's Gamepad API.
  if (document.documentElement.hasAttribute('data-tv')) return menu;
  if (!navigator.getGamepads) return;
  let running=false,gamepad=null,usingPad=false,lastDir=0,repeat=0;
  function motor() {
    return gamepad?.vibrationActuator || gamepad?.hapticActuators?.[0];
  }
  function stop() {
    usingPad=false;lastDir=0;repeat=0;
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
  function updatePad(pad) {
    if(gamepad?.index!==pad?.index) {
      stop();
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
  const P=GamepadInput;
  const step=bits=>bits===P.LEFT?-1:bits===P.RIGHT?1:bits===P.UP?-8:bits===P.DOWN?8:0;
  function act(action,dir) {
    usingPad=true;document.body.classList.add('pad');
    sound.start();
    if(dialog.open) menu(action,action==='move'?dir:0);
    else handle(action,dir);
  }
  const input=new P((before,now,pad)=>{
    updatePad(pad);
    const fresh=now&~before;
    const dir=step(P.cardinal(P.directions(now)));
    const flick=step(P.cardinal(P.rightStick(now)));
    let action=fresh&P.OPTIONS?'settings':fresh&P.CREATE?'help':fresh&P.CIRCLE?'back':
      fresh&P.CROSS?'accept':fresh&P.SQUARE?'hint':fresh&P.TRIANGLE?'sound':'';
    if(!action && !dialog.open) action=fresh&P.L1?'magic':fresh&P.R1?'scores':'';
    if(!action && flick && !P.rightStick(before) && !dialog.open) action='swap';
    if(action) {
      lastDir=0;
      act(action,action==='swap'?flick:dir);
    } else if(dir!==step(P.cardinal(P.directions(before)))) {
      lastDir=dir;
      repeat=performance.now()+330;
      if(dir) act('move',dir);
    }
  },()=>updatePad(null));
  function poll(t) {
    const pad=input.poll();
    updatePad(pad);
    if(!pad && !input.pads.size) {running=false;return;}
    if(pad && lastDir && t>=repeat) {
      act('move',lastDir);
      repeat=t+128;
    }
    requestAnimationFrame(poll);
  }
  function start() {
    if(!running) {running=true;requestAnimationFrame(poll);}
  }
  window.addEventListener('gamepadconnected',start);
  window.addEventListener('focus',start);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) start();else stop();});
  window.addEventListener('pointerdown',stop,{capture:true});
  window.addEventListener('keydown',stop,{capture:true});
  window.addEventListener('blur',stop);
  start();
}
