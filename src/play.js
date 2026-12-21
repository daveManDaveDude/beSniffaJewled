window.addEventListener('load', () => {
  const $ = id => document.getElementById(id);
  const J=Jewels, grid=$('grid'), dialog=$('dialog');
  const key='beSinffaJewled.v1';
  const names=['pink heart','green emerald','yellow hexagon','red ruby','purple drop','blue sapphire','turquoise diamond','orange triangle','rainbow Hypercube'];
  let canSave=true;
  function load(name) {
    try { return JSON.parse(localStorage.getItem(key+name)); }
    catch { return null; }
  }
  function save(name,value) {
    try { localStorage.setItem(key+name,JSON.stringify(value)); }
    catch { canSave=false; }
  }
  // The dedicated link opens a fresh board once. Keep it separate so an
  // older tab cannot put the old board back when finishing its next move.
  const personal=document.documentElement.dataset.start==='pipsniff';
  const firstVisit=personal && load('.profile')!=='pipsniff';
  if(firstVisit) save('.profile','pipsniff');
  const boardKey=personal || load('.profile')==='pipsniff'?'.pipsniff.board':'.board';
  const prefs={music:35,sounds:76,voice:78,cast:'crew',muted:false,vibration:true,landscape:'auto',gentle:false,
    ...load('.sound')};
  const tv=document.documentElement.hasAttribute('data-tv');
  if (prefs.renderer!=='hybrid') prefs.renderer='full';
  if (tv) {
    prefs.vibration=false;
    $('options').prepend($('renderer').parentElement);
  }
  const fresh = board => ({board,level:1,progress:0,score:0,collected:0,bestChain:0,hearts:0,gifts:0});
  // A first board with an optional five-heart match near the centre.
  const opening='41445510 11524454 34530523 54003004 21053553 03214120 00301053 42325214';
  function newGame() {
    const board=[...opening.replaceAll(' ','')].map(n=>({colour:Number(n),power:''}));
    board[26].power='star';
    board[42].power='flame';
    board[51].power='nova';
    return J.startJourney(fresh(board));
  }
  function restore() {
    const state=load(boardKey);
    if (state && ['level','progress','score','collected','bestChain'].every(k=>Number.isSafeInteger(state[k]) && state[k]>=0)
      && state.level>0 && Array.isArray(state.board) && state.board.length===64
      && state.board.every(g=>g && Number.isInteger(g.colour) && g.colour>=0 && g.colour<=8 &&
        (g.colour===8 ? g.power==='prism' : J.powers.includes(g.power)))
      && !J.runs(state.board).length) {
      J.tintCubes(state.board,state.level);
      // A lone power may have been the only way out under the old rules.
      // Keep the whole save and deal the jewels back into a playable layout.
      if (!J.bestMove(state.board)) {
        state.board=J.shuffle(state.board);
        save(boardKey,state);
      }
      // Returning players get to see a pair on their next successful move
      // without moving any of their gems or changing the current goal.
      if (state.hearts===undefined) {
        state.originalLevel=state.level;
        state.hearts=6;
      }
      if(!Number.isInteger(state.hearts) || state.hearts<0 || state.hearts>7) state.hearts=0;
      if(!Number.isSafeInteger(state.gifts) || state.gifts<0) state.gifts=0;
      return J.startJourney(state);
    }
    return newGame();
  }
  const game=restore();
  const music=createMusic(prefs,load('.musicPosition'),t=>save('.musicPosition',t),
    load('.crew'),history=>save('.crew',history));
  let exampleBoard=null;
  const art=createArt({get board(){return exampleBoard || game.board;}},prefs,music);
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
    return names[g.colour]+(g.power?' '+Motion.title(g.power):'')+
      ', row '+(J.row(i)+1)+', column '+(J.col(i)+1);
  }
  function focus() {
    if(exampleBoard) return;
    art.focus(selected,usingKeys?cursor:-1,hint);
    if (usingKeys) $('live').textContent=(selected===cursor?'Selected ':'')+describe(cursor);
  }
  const format=n=>n.toLocaleString('en-GB');
  const journey=createJourney({game,art,panel,busy:()=>busy,arm(i) {
    selected=-1;hint=null;
    $('toast').classList.remove('show');
    if(i>=0) cursor=i;
    grid.focus({preventScroll:true});
    usingKeys=tv || document.body.classList.contains('pad') || grid.matches(':focus-visible');
    music.play('hint');focus();
    $('live').textContent='Choose a plain jewel for '+Motion.title(journey.armed)+'. The blue square suggests a spot.';
  }});
  const scores=createScores({game,tv,load,save,boardKey,music,panel,busy:()=>busy});
  const hearts=$('hearts');
  hearts.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#littleHeart"/></svg>'.repeat(7);
  function displayHearts() {
    const value=Math.min(7,game.hearts);
    hearts.setAttribute('aria-valuenow',value);
    hearts.title=value+' / 7 hearts. Fill the row for two neighbouring specials.';
    Array.from(hearts.children).forEach((s,i)=>s.classList.toggle('lit',i<value));
  }
  let sceneLevel=game.level;
  const landscapes=[0,3,1,4,2,5];
  const sceneIndex=level=>landscapes.includes(Number(prefs.landscape))?Number(prefs.landscape):
    landscapes[Math.floor((level-1)/3)%landscapes.length];
  function scenery() {
    const scenes=document.querySelectorAll('.scene');
    const which=sceneIndex(sceneLevel);
    scenes.forEach((image,i)=>image.classList.toggle('visible',i===which));
  }
  function update() {
    scenery();
    displayHearts();
    const score=format(game.score);
    $('score').textContent=score;
    $('score').style.setProperty('--score-size',Math.min(18,129/score.length)+'cqw');
    const goal=J.goal(game.level,game.originalLevel), amount=Math.min(goal,game.progress);
    $('fill').style.width=(100*amount/goal)+'%';
    $('fill').classList.toggle('empty',amount===0);
    $('track').setAttribute('aria-valuemax',goal);
    $('track').setAttribute('aria-valuenow',amount);
    $('track').title=format(amount)+' / '+format(goal)+' points';
    journey.redraw();
  }
  function lock(value) {
    busy=value;
    for(const id of ['hint','magic','quest','scores','restart']) $(id).disabled=value;
  }
  async function cast(i) {
    if(busy || !journey.armed) return;
    const name=Motion.title(journey.armed);
    const reward=J.enchant(game,journey.armed,i);
    if(!reward) {music.play('back',i,i);toast('Choose a plain gem');return;}
    lock(true);journey.cancel();
    selected=-1;hint=null;cursor=i;
    art.hover(-1);focus();
    save(boardKey,game);
    music.play('gift');
    await art.present(reward);
    lock(false);
    $('live').textContent=name+' placed. Match it or swap it with another special.';
    focus();
  }
  async function move(a,b) {
    if (busy || !J.adjacent(a,b)) return;
    if(journey.armed) return;
    lock(true); selected=-1; hint=null; drag=null;
    art.hover(-1);
    focus();
    music.play('swap',a,b);
    const initial=game.level,needed=J.goal(game.level,game.originalLevel);
    const full=game.progress>=needed;
    await art.exchange(a,b);
    J.swap(game.board,a,b);
    let result=J.wave(game.board,a,b), chain=0;
    if (!result) {
      music.play('back',b,a);
      await art.exchange(a,b,true);
      J.swap(game.board,a,b);
      $('live').textContent='No match. Line up three of one colour or swap two specials.';
    } else {
      let pink=false;
      const turn={combo:result.combo,count:0,fired:0,best:0,born:[],power:''};
      game.hearts++;
      while (result) {
        if(!pink && [...result.hit].some(i=>game.board[i].colour===0)) {
          pink=true;
          game.hearts++;
        }
        const points=J.award(game,result,++chain);
        turn.count+=result.hit.size;
        turn.best=Math.max(turn.best,result.hit.size);
        turn.fired+=result.effects.length;
        if(result.effects.length) turn.power=result.effects[0].power;
        for (const g of result.born.values()) turn.born.push(g.power);
        await art.shatter(result,points,chain,()=>{
          update();
          if (!prefs.gentle) {
            const score=$('score');
            const size=1.08+Math.min(.17,.037*(chain-1)+result.effects.length*.068);
            const peak={transform:'scale('+size+')',offset:.3};
            if(!tv) Object.assign(peak,{color:'#fffde3',textShadow:'0 0 .28em #ffb438'});
            score.animate([{transform:'scale(1)'},peak,{transform:'scale(1)'}],
              {duration:420,easing:'ease-out'});
          }
        });
        const next=J.settle(game.board,result,game.level,Math.random,chain);
        game.board=next.board;
        result=J.wave(game.board);
        if(!result) {
          const occasion=turn.combo==='aurora'?'aurora':chain>=4?'cascade':turn.fired===1?turn.power:'';
          music.praise(J.praise({...turn,chain}),false,occasion);
        }
        await art.drop(next.fall,chain);
      }
      const present=J.gift(game);
      if (present) {
        music.play('gift');
        await art.present(present);
        displayHearts();
        if(usingKeys) cursor=present.link[0];
      } else if (!J.bestMove(game.board)) {
        const shuffled=J.shuffle(game.board);
        toast('A fresh shuffle');
        music.play('shuffle');
        await art.shuffle(shuffled);
        game.board=shuffled;
      }
      delete game.justAdvanced;
      save(boardKey,game);
      music.remember();
      if (game.level>initial) {
        $('live').textContent='Level '+game.level+'. Press Space to continue.';
        await art.crossing(game.level,sceneIndex(game.level),()=>{
          sceneLevel=game.level;scenery();
        });
        art.celebrate();
        toast(journey.arrival());
      } else if(!full && game.progress>=needed) {
        toast(journey.lastGoal());
      }
      $('live').textContent=chain+' matches. Score '+format(game.score)+'. Level '+game.level+
        (present?'. Pair ready. Swap '+describe(present.link[0])+' with '+describe(present.link[1]):'');
    }
    lock(false);
    focus();
  }
  function pick(i,sounded=false) {
    if (busy) return;
    $('toast').classList.remove('show');
    if(journey.armed) return cast(i);
    if (J.adjacent(selected,i)) return move(selected,i);
    hint=null;
    selected=selected===i?-1:i;
    if(!sounded) music.play('pick',i,game.board[i].colour);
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
    art.press(i);
    music.play('pick',i,game.board[i].colour);
    focus();
  });
  function swipe(e,release=false) {
    if (!drag || drag.id!==e.pointerId || journey.armed) return;
    const {i,x,y}=drag;
    const dx=e.clientX-x, dy=e.clientY-y;
    const horizontal=Math.abs(dx)>Math.abs(dy);
    const delta=horizontal?Math.sign(dx):8*Math.sign(dy);
    const length=Math.max(Math.abs(dx),Math.abs(dy))*800/grid.clientWidth;
    const legal=J.adjacent(i,i+delta);
    const pull=Math.sign(delta)*Math.min(43,length)*(legal?1:.16);
    art.press(i,horizontal?pull:0,horizontal?0:pull,legal?i+delta:-1);
    if (length<(release?23:43)) return;
    drag=null;
    if (legal) move(i,i+delta);
    else art.press(-1);
  }
  grid.addEventListener('pointermove',e=>{
    if (busy) return;
    if (drag) swipe(e);
    else if (e.pointerType==='mouse') art.hover(square(e));
  });
  grid.addEventListener('pointerup',e=>{
    if (!drag || drag.id!==e.pointerId) return;
    swipe(e,true);
    if (drag) {const i=drag.i; drag=null; art.press(-1); pick(i,true);}
    art.hover(-1);
  });
  grid.addEventListener('pointerleave',()=>art.hover(-1));
  function cancelDrag() {
    if (drag) {drag=null; art.press(-1); art.hover(-1);}
  }
  grid.addEventListener('lostpointercapture',e=>{if (drag?.id===e.pointerId) cancelDrag();});
  grid.addEventListener('pointercancel',cancelDrag);
  window.addEventListener('blur',cancelDrag);
  grid.addEventListener('blur',()=>{usingKeys=false; focus();});
  grid.addEventListener('focus',()=>{usingKeys=grid.matches(':focus-visible'); focus();});
  $('hint').onclick=()=>{
    if (busy) return;
    $('toast').classList.remove('show');
    selected=-1;
    journey.cancel();
    hint=J.hint(game);
    if (!hint) return;
    cursor=hint.a;
    music.play('hint'); focus();
    $('live').textContent='Swap '+describe(hint.a)+' with '+describe(hint.b)+'.';
  };
  document.addEventListener('keydown',e=>{
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
    if(e.key.toLowerCase()==='m') {$('sound').click(); return;}
    if(art.inPassage()) {
      if([' ','Escape','Enter'].includes(e.key)) {e.preventDefault();art.skip();}
      return;
    }
    if(e.key.toLowerCase()==='h') {$('hint').click(); return;}
    if(busy || drag) return;
    if(e.key.toLowerCase()==='p') {$('magic').click();return;}
    if(e.key.toLowerCase()==='s') {$('scores').click();return;}
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key];
    if (delta) {
      e.preventDefault(); grid.focus({preventScroll:true}); usingKeys=true;
      if (J.adjacent(cursor,cursor+delta)) {cursor+=delta;music.play('step',cursor);}
      focus();
    } else if ((e.key===' ' || e.key==='Enter') && (document.activeElement===grid || document.activeElement===document.body)) {
      e.preventDefault(); grid.focus({preventScroll:true}); usingKeys=true;
      pick(cursor);
    } else if (e.key==='Escape') {
      journey.cancel(); selected=-1; hint=null; usingKeys=false; focus();
    }
  });

  function applyPreferences() {
    document.body.classList.toggle('gentle',prefs.gentle);
    const muted=prefs.muted || !(prefs.music || prefs.sounds || prefs.voice);
    $('sound').classList.toggle('muted',muted);
    const label=muted?'Unmute audio':'Mute audio';
    $('sound').setAttribute('aria-label',label);
    $('sound').title=label+' (M)';
    $('music').value=prefs.music; $('sounds').value=prefs.sounds;
    $('voice').value=prefs.voice;
    $('cast').value=prefs.cast;
    $('audition').disabled=muted || !prefs.voice;
    $('landscape').value=prefs.landscape;
    scenery();
    $('gentle').checked=prefs.gentle;
    $('vibration').checked=prefs.vibration && !prefs.gentle;
    $('vibration').disabled=prefs.gentle;
    music.volume(); art.redraw();
    save('.sound',prefs);
  }
  document.addEventListener('pointerdown',music.start,{capture:true});
  // Some touch browsers grant audio activation only on release.
  document.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse') music.start();},{capture:true});
  document.addEventListener('keydown',music.start,{capture:true});
  $('sound').onclick=()=>{
    if (!(prefs.music || prefs.sounds || prefs.voice)) {
      prefs.music=35; prefs.sounds=76; prefs.voice=78; prefs.muted=false;
    } else prefs.muted=!prefs.muted;
    applyPreferences();
    music.play('select');
  };
  for (const id of ['music','sounds','voice']) {
    $(id).oninput=e=>{
      prefs[id]=Number(e.target.value);
      prefs.muted=false;
      applyPreferences();
    };
  }
  $('sounds').onchange=()=>music.play('hint');
  let audition=0, auditionTimer;
  function hearNext() {
    clearTimeout(auditionTimer);
    if(!prefs.voice || prefs.muted || !dialog.open || $('options').hidden) return;
    music.praise(audition%6,true,'',audition);
    audition++;
  }
  $('audition').onclick=hearNext;
  $('cast').onchange=e=>{
    prefs.cast=e.target.value;
    audition=0;
    applyPreferences();
    hearNext();
  };
  $('voice').onchange=()=>{
    clearTimeout(auditionTimer);
    auditionTimer=setTimeout(hearNext,180);
  };
  $('landscape').onchange=e=>{prefs.landscape=e.target.value; applyPreferences();};
  $('renderer').onchange=e=>{prefs.renderer=e.target.value; applyPreferences();};
  $('gentle').onchange=e=>{prefs.gentle=e.target.checked; applyPreferences();};
  $('vibration').onchange=e=>{prefs.vibration=e.target.checked;applyPreferences();};
  function panel(name,title) {
    if(exampleBoard || art.inPassage()) return;
    cancelDrag();journey.cancel();
    for (const section of dialog.querySelectorAll('section')) section.hidden=section.id!==name;
    dialog.dataset.view=name;
    $('heading').textContent=title;
    $('return').textContent=name==='confirm'?'Keep playing':'Back to game';
    const details=[$('track').title,'Version 10.0.1'];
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
  function guide() {
    for(const button of [...$('jewelDemos').children,$('tour')]) button.disabled=busy;
    panel('guide','How to play');
  }
  $('help').onclick=guide;
  // The examples use the normal swap, collision, sound and gravity code.
  // Only the renderer can see this temporary board. The player's board
  // never participates and no example can score or write a save.
  const examples=[
    ['row','column'],['column','nova'],['nova','nova'],
    ['prism','row'],['prism','nova'],['prism','prism']
  ];
  const choices=['flame','star','row','nova','supernova','prism'];
  const exampleGem=(power,i)=>({power,colour:i+1});
  function pairDetail(id,left,right) {
    if(id==='aurora') return 'Clears the whole board.';
    if(id==='meteor' || id==='constellation') {
      const other=left==='prism'?right:left;
      return 'One colour fires '+Motion.title(other).toLowerCase()+'s.';
    }
    if(id==='supernova') return 'Two giant shockwaves.';
    if(left==='supernova' || right==='supernova') return 'Five rows and columns.';
    if(id==='starfall') return 'Triple cross and a blast.';
    if(left==='star' && right==='star') return 'Twin triple crosses.';
    return 'Twin crosses of light.';
  }
  // Fixed refills keep each demonstration repeatable. The final one uses
  // two simultaneous vertical matches to drop six gold stones into line.
  const lessons={
    flame:{colour:3,seed:2080309612,make:[20,28],fire:[28,20],tier:0,
      layout:'05512423 00334403 35043154 24331342 33515003 00545224 15103531 45354332'},
    star:{colour:5,seed:2131645571,make:[20,28],fire:[36,37],tier:1,
      layout:'13021121 33425012 40145142 05153535 31225504 01055352 20112042 14454543'},
    prism:{colour:0,seed:715063972,make:[20,28],fire:[26,34],tier:2,
      layout:'31402253 31542543 15400405 31004002 22015221 40501430 41551233 00215340'},
    supernova:{colour:2,seed:228910269,make:[27,28],fire:[20,28],tier:4,
      layout:'04051211 00122514 23034520 02143144 32234220 33552300 50530142 00221150'}
  };
  function gallery() {
    $('instructions').textContent=busy?'Let the cascade finish before trying a pair.':
      (tv?'Choose':'Tap')+' a pair to try it on a practice board.';
    $('partner').disabled=busy;
    for (const button of $('examples').children) button.disabled=busy;
    panel('gallery','Special pairs');
  }
  async function demonstrate([a,b],random,tier=-1,occasion='') {
    art.focus(-1,-1,{a,b});
    music.play('pick',a,exampleBoard[a].colour);
    await art.hold(640);
    art.focus(-1,-1,null);
    music.play('swap',a,b);
    await art.exchange(a,b);
    J.swap(exampleBoard,a,b);
    let result=J.wave(exampleBoard,a,b),chain=0;
    do {
      await art.shatter(result,null,++chain);
      const refill=J.settle(exampleBoard,result,1,random,7);
      exampleBoard=refill.board;
      result=tier<0?J.wave(exampleBoard):null;
      if(!result && tier>=0) music.praise(tier,true,occasion);
      await art.drop(refill.fall,chain);
      if(result) await art.hold(280);
    } while(result);
    await art.hold(tier<0?460:860);
  }
  async function preview(button,id,powers) {
    if(busy || exampleBoard) return;
    busy=true;
    const lesson=powers?null:lessons[id];
    const title=lesson?Motion.title(id):powers?Motion.names[id]:'Level tunnel';
    exampleBoard=lesson?[...lesson.layout.replaceAll(' ','')].map(c=>({colour:Number(c),power:''})):
      powers?newGame().board:game.board;
    if(powers) {
      for(const g of exampleBoard) g.power='';
      exampleBoard[27]=exampleGem(powers[0],0);
      exampleBoard[28]=exampleGem(powers[1],1);
    }
    const blocked=[$('help'),$('settings'),$('hint'),$('title'),$('restart'),$('magic'),$('scores'),$('quest')];
    for(const item of blocked) item.disabled=true;
    $('previewTag').querySelector('b').textContent=title;
    $('previewTag').hidden=false;
    $('toast').classList.remove('show');
    $('live').textContent=title+' preview';
    document.body.classList.add('previewing');
    dialog.close();
    try {
      art.reset();art.hover(-1);
      if(lesson) {
        let seed=lesson.seed;
        const random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
        await demonstrate(lesson.make,random);
        await demonstrate(lesson.fire,random,lesson.tier,id);
      } else if(powers) {
        const tier={crossfire:2,starfall:3,supernova:4,meteor:3,constellation:4,aurora:5};
        await demonstrate([27,28],Math.random,tier[id],id==='aurora'?id:'');
      } else {
        await art.crossing(game.level+1,sceneIndex(game.level+1),()=>{});
      }
    } finally {
      exampleBoard=null;busy=false;
      for(const item of blocked) item.disabled=false;
      document.body.classList.remove('previewing');
      $('previewTag').hidden=true;
      art.reset();focus();art.refresh();
      if(powers) gallery();
      else guide();
      button.focus();
    }
  }
  for(const button of $('jewelDemos').children) {
    const id=button.dataset.jewel;
    art.sample(button.querySelector('canvas'),lessons[id].colour,id);
    button.onclick=()=>preview(button,id);
  }
  $('tour').onclick=()=>preview($('tour'),'tour');
  function pairButton([left,right]) {
    const id=J.combination(left,right), detail=pairDetail(id,left,right);
    const button=document.createElement('button');
    button.dataset.example=id;
    const powers=[left,right];
    const pair=document.createElement('div');
    pair.className='pair';
    for(const [i,power] of powers.entries()) {
      const c=document.createElement('canvas');
      c.width=c.height=128;
      art.sample(c,exampleGem(power,i).colour,power);
      c.setAttribute('aria-label',Motion.title(power));
      pair.append(c);
    }
    button.append(pair);
    const copy=document.createElement('span');
    const heading=document.createElement('b');
    heading.textContent=$('partner').value?'With '+Motion.title(right):Motion.names[id];
    copy.append(heading,detail);button.append(copy);
    const description=powers.map(Motion.title).join(' + ');
    button.title=description;
    button.setAttribute('aria-label','Preview '+Motion.names[id]+'. '+description+'. '+detail);
    button.onclick=()=>preview(button,id,powers);
    return button;
  }
  for (const power of choices) $('partner').add(new Option(Motion.title(power),power));
  function showPairs() {
    const first=$('partner').value;
    const pairs=first?choices.map(second=>[first,second]):examples;
    $('examples').replaceChildren(...pairs.map(pairButton));
  }
  $('partner').onchange=showPairs;
  showPairs();
  $('pairs').onclick=gallery;
  $('instructionsBack').onclick=$('help').onclick;
  $('restart').onclick=()=>{
    $('beforeReset').hidden=!game.score;
    $('postedWarning').hidden=!scores.posted();
    panel('confirm','New game');
  };
  $('new').onclick=()=>{
    if (busy) return;
    for(const k of Object.keys(game)) delete game[k];
    Object.assign(game,newGame());
    sceneLevel=game.level;
    art.reset();
    save(boardKey,game);
    selected=-1; cursor=0; hint=null;
    $('toast').classList.remove('show');
    update(); focus(); music.play('level'); dialog.close();
  };
  $('close').onclick=$('return').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog) dialog.close();});
  $('vibrationOption').hidden=tv || !(navigator.vibrate && navigator.maxTouchPoints);
  applyPreferences(); update(); focus();
  if(firstVisit) {
    save(boardKey,game);
    toast('Welcome, Pipsniff!');
  }
  function control(action,delta) {
    if(art.inPassage() && action!=='sound') {
      if(action==='accept' || action==='back') art.skip();
      return;
    }
    if (['settings','help','sound','hint','magic','scores'].includes(action)) {$(action).click();return;}
    if (busy || drag) return;
    grid.focus({preventScroll:true});
    usingKeys=true;
    if(action==='accept') pick(cursor);
    else if(action==='back') {journey.cancel();selected=-1;hint=null;}
    else if(J.adjacent(cursor,cursor+delta)) {
      const old=cursor;
      cursor+=delta;
      if(action==='swap') move(old,cursor);
      else music.play('step',cursor);
    }
    focus();
  }
  const menu=attachController(music,control);
  if (tv) {
    installTV(music,control,menu,panel,()=>({
      cursor, selected, hint, busy, armed:journey.armed, passage:art.inPassage()
    }));
  }
  requestAnimationFrame(()=>document.body.classList.add('ready'));
});
