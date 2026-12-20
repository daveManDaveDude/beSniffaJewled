window.addEventListener('load', () => {
  const $ = id => document.getElementById(id);
  const J=Jewels, grid=$('grid'), dialog=$('dialog');
  const key='beSinffaJewled.v1';
  const names=['pink heart','green emerald','yellow hexagon','red ruby','purple drop','blue sapphire','turquoise diamond','orange triangle','rainbow prism'];
  let canSave=true;
  function load(name) {
    try { return JSON.parse(localStorage.getItem(key+name)); }
    catch { return null; }
  }
  function save(name,value) {
    try { localStorage.setItem(key+name,JSON.stringify(value)); }
    catch { canSave=false; }
  }
  const prefs={music:42,sounds:58,muted:false,landscape:'auto',gentle:matchMedia('(prefers-reduced-motion: reduce)').matches,
    ...load('.sound')};
  const fresh = board => ({board,level:1,progress:0,score:0,collected:0,bestChain:0});
  // A first board with an optional five-heart match near the centre.
  const opening='41445510 11524454 34530523 54003004 21053553 03214120 00301053 42325214';
  function restore() {
    const state=load('.board');
    if (state && ['level','progress','score','collected','bestChain'].every(k=>Number.isSafeInteger(state[k]) && state[k]>=0)
      && state.level>0 && Array.isArray(state.board) && state.board.length===64
      && state.board.every(g=>g && Number.isInteger(g.colour) && g.colour>=0 && g.colour<=8 &&
        (g.colour===8 ? g.power==='prism' : ['','row','column','nova'].includes(g.power)))
      && !J.runs(state.board).length && J.bestMove(state.board)) return state;
    return fresh([...opening.replaceAll(' ','')].map(n=>({colour:Number(n),power:''})));
  }
  const game=restore();
  const art=createArt(game,prefs), music=createMusic(prefs);
  let selected=-1, cursor=0, usingKeys=false, hint=null, busy=false, drag=null;
  let toastTimeout;
  function toast(text) {
    const node=$('toast');
    node.textContent=text;
    node.classList.remove('show');
    void node.offsetWidth;
    node.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout=setTimeout(()=>node.classList.remove('show'),1850);
  }
  function describe(i) {
    const g=game.board[i];
    return names[g.colour]+(g.power && g.power!=='prism'?' '+g.power:'')+
      ', row '+(J.row(i)+1)+', column '+(J.col(i)+1);
  }
  function focus() {
    art.focus(selected,usingKeys?cursor:-1,hint);
    if (usingKeys) $('live').textContent=(selected===cursor?'Selected ':'')+describe(cursor);
  }
  const format=n=>n.toLocaleString('en-GB');
  function scenery() {
    const scenes=document.querySelectorAll('.scene');
    const which=prefs.landscape==='auto'?Math.floor((game.level-1)/3)%scenes.length:Number(prefs.landscape);
    scenes.forEach((image,i)=>image.classList.toggle('visible',i===which));
  }
  function update() {
    scenery();
    const score=format(game.score);
    $('score').textContent=score;
    $('score').style.setProperty('--score-size',Math.min(18,129/score.length)+'cqw');
    $('level').textContent='Level '+game.level;
    const goal=J.goal(game.level), amount=Math.min(goal,game.progress);
    $('fill').style.width=(100*amount/goal)+'%';
    $('fill').classList.toggle('empty',amount===0);
    $('track').setAttribute('aria-valuemax',goal);
    $('track').setAttribute('aria-valuenow',amount);
    $('track').title=format(amount)+' / '+format(goal)+' points';
    const quest=J.quest(game.level);
    $('quest').hidden=!quest;
    if (quest) {
      art.sample($('token'),quest.colour);
      $('quest').querySelector('span').textContent=Math.min(game.collected,quest.amount)+' / '+quest.amount;
      $('quest').title='Collect '+quest.amount+' × '+names[quest.colour];
    }
  }
  async function move(a,b) {
    if (busy || !J.adjacent(a,b)) return;
    busy=true; selected=-1; hint=null; drag=null;
    $('hint').disabled=true;
    $('restart').disabled=true;
    art.hover(-1);
    focus();
    music.play('swap');
    const initial=game.level;
    await art.exchange(a,b);
    J.swap(game.board,a,b);
    let result=J.wave(game.board,a,b), chain=0;
    if (!result) {
      music.play('back');
      await art.exchange(a,b,true);
      J.swap(game.board,a,b);
      $('live').textContent='No match. Try another pair.';
    } else {
      while (result) {
        const points=J.award(game,result,++chain);
        update();
        music.play('clear',chain);
        if (result.effects.length || result.born.size) music.play('magic');
        await art.shatter(result,points,chain);
        const next=J.settle(game.board,result,game.level,Math.random,chain);
        game.board=next.board;
        await art.drop(next.fall);
        music.play('land');
        result=J.wave(game.board);
      }
      if (!J.bestMove(game.board)) {
        const shuffled=J.shuffle(game.board);
        toast('A fresh shuffle');
        music.play('shuffle');
        await art.shuffle(shuffled);
        game.board=shuffled;
      }
      if (game.level>initial) {
        toast('Level '+game.level);
        music.play('level');
      }
      save('.board',game);
      $('live').textContent=chain+' matches. Score '+format(game.score)+'. Level '+game.level;
    }
    busy=false; $('hint').disabled=false; $('restart').disabled=false;
    focus();
  }
  function pick(i) {
    if (busy) return;
    $('toast').classList.remove('show');
    if (J.adjacent(selected,i)) return move(selected,i);
    hint=null;
    selected=selected===i?-1:i;
    music.play('select');
    focus();
  }
  function square(e) {
    const r=grid.getBoundingClientRect();
    const x=Math.floor(8*(e.clientX-r.left)/r.width), y=Math.floor(8*(e.clientY-r.top)/r.height);
    return x<0 || x>7 || y<0 || y>7 ? -1 : y*8+x;
  }
  grid.addEventListener('pointerdown',e=>{
    if (busy || drag || e.button!==0 || !e.isPrimary) return;
    const i=square(e);
    if (i<0) return;
    usingKeys=false; cursor=i;
    $('toast').classList.remove('show');
    grid.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,i,x:e.clientX,y:e.clientY};
    art.hover(i);
    focus();
  });
  function swipe(e) {
    if (!drag || drag.id!==e.pointerId) return;
    const {i,x,y}=drag;
    const dx=e.clientX-x, dy=e.clientY-y;
    if (Math.max(Math.abs(dx),Math.abs(dy))<grid.clientWidth*.037) return;
    const delta=Math.abs(dx)>Math.abs(dy)?Math.sign(dx):8*Math.sign(dy);
    drag=null;
    if (J.adjacent(i,i+delta)) move(i,i+delta);
  }
  grid.addEventListener('pointermove',e=>{
    if (busy) return;
    if (drag) swipe(e);
    else if (e.pointerType==='mouse') art.hover(square(e));
  });
  grid.addEventListener('pointerup',e=>{
    if (!drag || drag.id!==e.pointerId) return;
    swipe(e);
    if (drag) {const i=drag.i; drag=null; pick(i);}
    art.hover(-1);
  });
  grid.addEventListener('pointerleave',()=>art.hover(-1));
  grid.addEventListener('lostpointercapture',e=>{if (drag?.id===e.pointerId) drag=null;});
  grid.addEventListener('blur',()=>{usingKeys=false; focus();});
  grid.addEventListener('focus',()=>{usingKeys=grid.matches(':focus-visible'); focus();});
  $('hint').onclick=()=>{
    if (busy) return;
    $('toast').classList.remove('show');
    selected=-1;
    const q=J.quest(game.level);
    hint=J.bestMove(game.board,q && game.collected<q.amount?q.colour:undefined);
    if (!hint) return;
    cursor=hint.a;
    music.play('hint'); focus();
    $('live').textContent='Swap '+describe(hint.a)+' with '+describe(hint.b)+'.';
  };
  document.addEventListener('keydown',e=>{
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
    if(e.key.toLowerCase()==='m') {$('sound').click(); return;}
    if(e.key.toLowerCase()==='h') {$('hint').click(); return;}
    if(busy) return;
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key];
    if (delta) {
      e.preventDefault(); grid.focus({preventScroll:true}); usingKeys=true;
      if (J.adjacent(cursor,cursor+delta)) cursor+=delta;
      focus();
    } else if ((e.key===' ' || e.key==='Enter') && (document.activeElement===grid || document.activeElement===document.body)) {
      e.preventDefault(); grid.focus({preventScroll:true}); usingKeys=true;
      pick(cursor);
    } else if (e.key==='Escape') {
      selected=-1; hint=null; usingKeys=false; focus();
    }
  });

  function applyPreferences() {
    document.body.classList.toggle('gentle',prefs.gentle);
    const muted=prefs.muted || !(prefs.music || prefs.sounds);
    $('sound').classList.toggle('muted',muted);
    const label=muted?'Unmute audio':'Mute audio';
    $('sound').setAttribute('aria-label',label);
    $('sound').title=label+' (M)';
    $('music').value=prefs.music; $('sounds').value=prefs.sounds;
    $('landscape').value=prefs.landscape;
    scenery();
    $('gentle').checked=prefs.gentle;
    music.volume(); art.redraw();
    save('.sound',prefs);
  }
  document.addEventListener('pointerdown',music.start,{capture:true});
  document.addEventListener('keydown',music.start,{capture:true});
  $('sound').onclick=()=>{
    if (!(prefs.music || prefs.sounds)) {
      prefs.music=42; prefs.sounds=58; prefs.muted=false;
    } else prefs.muted=!prefs.muted;
    applyPreferences();
    music.play('select');
  };
  for (const id of ['music','sounds']) {
    $(id).oninput=e=>{
      prefs[id]=Number(e.target.value);
      prefs.muted=false;
      applyPreferences();
    };
  }
  $('sounds').onchange=()=>music.play('hint');
  $('landscape').onchange=e=>{prefs.landscape=e.target.value; applyPreferences();};
  $('gentle').onchange=e=>{prefs.gentle=e.target.checked; applyPreferences();};
  function panel(name,title) {
    for (const section of dialog.querySelectorAll('section')) section.hidden=section.id!==name;
    $('heading').textContent=title;
    $('return').textContent=name==='confirm'?'Keep playing':'Back to game';
    const details=[$('track').title];
    if (game.bestChain) details.unshift('Best cascade ×'+game.bestChain);
    if (!canSave) details.push('Saving unavailable in this browser');
    dialog.querySelector('.summary').textContent=details.join('  ·  ');
    music.play('select');
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
  }
  $('fullscreen').hidden=!document.fullscreenEnabled;
  $('fullscreen').onclick=async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { $('fullscreen').hidden=true; }
  };
  document.addEventListener('fullscreenchange',()=>{
    $('fullscreen').textContent=document.fullscreenElement?'Leave full screen':'Full screen';
  });
  $('title').onclick=()=>panel('note','For Pippa');
  $('settings').onclick=()=>panel('options','Settings');
  $('help').onclick=()=>panel('guide','How to play');
  $('restart').onclick=()=>panel('confirm','New game');
  $('new').onclick=()=>{
    if (busy) return;
    Object.assign(game,fresh(J.fresh()));
    save('.board',game);
    selected=-1; cursor=0; hint=null;
    $('toast').classList.remove('show');
    update(); focus(); music.play('level'); dialog.close();
  };
  $('close').onclick=$('return').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog) dialog.close();});
  applyPreferences(); update(); focus();
  requestAnimationFrame(()=>document.body.classList.add('ready'));
});
