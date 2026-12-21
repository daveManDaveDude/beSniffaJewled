// Only a successful post links a game to a public entry. The remembered
// nickname alone never opts a new player into sharing on a shared device.
function createScores({game,tv,load,save,boardKey,panel,busy,music}) {
  const $=id=>document.getElementById(id);
  const name=$('nickname'),status=$('scoreStatus'),post=$('publishScore'),remove=$('removeScore');
  const dialog=$('dialog'),note=$('recordNote');
  const service=tv || location.protocol==='file:'?'https://besniffajewled.davemandave.chatgpt.site/api/scores':'/api/scores';
  const fmt=value=>value.toLocaleString('en-GB');
  let info=load('.scores')||{},list=[],page=0,pending=null,confirming=false;
  let prompt=null;
  let lastCheck=0,settledScore=game.score,retry;
  function showTop(points,holder='') {
    const label=Number.isSafeInteger(points) && points>0?fmt(points):'—';
    const leader=label!=='—' && typeof holder==='string'?holder:'';
    $('topName').textContent=leader;
    $('topScore').textContent=label;
    $('scores').classList.toggle('long',label.length>9 || leader.length+label.length>16);
    $('scores').title=label==='—'?'High scores (S)':[leader || 'Top score',label,'High scores (S)'].join(' · ');
  }
  const mine=()=>game.scoreKey && info.key===game.scoreKey?info.entry:null;
  function hasImproved() {
    const entry=mine();
    return entry && settledScore>entry.score;
  }
  function improve() {
    if(!hasImproved() || pending?.writing || navigator.onLine===false || document.hidden) return;
    if(confirming && dialog.open && !$('hall').hidden) return;
    sync({key:game.scoreKey,score:settledScore,improve:true});
  }
  function refresh() {
    if(hasImproved()) improve();
    else if(navigator.onLine!==false && !document.hidden && !dialog.open) sync();
  }
  function actions() {
    const entry=mine();
    const unchanged=entry && entry.score>=game.score && entry.name===name.value.trim();
    post.textContent=prompt?'Done':unchanged?'Posted':entry?'Update':'Post score';
    const waiting=prompt?!!pending?.writing:!!pending;
    post.disabled=waiting || !game.score || !!unchanged;
    name.disabled=waiting && (!!prompt || (!list.length && !!entry));
    remove.hidden=!entry;
    remove.disabled=!!pending;
    remove.textContent=confirming?'Yes, remove':'Remove mine';
    $('refreshScores').disabled=!!pending;
  }
  const dateFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'2-digit',timeZone:'UTC'});
  function render() {
    const rows=$('leaderRows');
    rows.replaceChildren();
    $('standings').hidden=!list.length;
    $('nextScores').hidden=list.length<=5;
    $('nextScores').textContent=page?'First five':'Next five';
    const entry=mine();
    for(const [i,item] of list.entries()) {
      if(Math.floor(i/5)!==page) continue;
      const row=document.createElement('tr');
      if(entry && item.name===entry.name && item.score===entry.score && item.date===entry.date) row.className='mine';
      for(const value of [i+1,item.name,dateFormat.format(new Date(item.date)),fmt(item.score)]){
        const td=document.createElement('td');
        td.textContent=value;
        row.append(td);
      }
      rows.append(row);
    }
  }
  async function request(body) {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),9500);
    try {
      const response=await fetch(service,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal,
        ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||'');
      if(!Array.isArray(result.scores)) throw new Error();
      return result;
    } finally {clearTimeout(timer);}
  }
  async function sync(body) {
    // An in-flight leaderboard read must neither swallow Done nor replace
    // the newer standings when its response arrives after the post.
    if(pending && (!body || pending.writing)) return;
    const job={writing:!!body};
    lastCheck=Date.now();
    if(body) clearTimeout(retry);
    pending=job;confirming=false;actions();
    status.textContent=body?(body.remove?'Removing…':body.improve?'Updating…':'Posting…'):'Checking scores…';
    try {
      const result=await request(body);
      if(pending!==job) return;
      if(body) {
        if(result.removed) {
          info={name:info.name};
          status.textContent='Score removed.';
        } else if(result.mine) {
          info={key:body.key,name:result.mine.name,entry:result.mine};
          status.textContent='Posted at #'+result.mine.rank+' · '+fmt(result.mine.score)+' points';
          if(!body.improve) music.play('gift');
        } else throw new Error();
      } else if(!result.scores.length) status.textContent='Be the first to post a score.';
      else if(!game.score) status.textContent='Play a move to earn a score.';
      else if(mine()) status.textContent='Best posted this game · '+fmt(mine().score);
      else status.textContent='Top ten';
      list=result.scores;
      const top=list[0]?.score || 0,topName=list[0]?.name || '';
      showTop(top,topName);
      // Preserve another tab's edits when a background read changes the record.
      if(body || info.top!==top || info.topName!==topName) {
        info={...(body?info:load('.scores')),top,topName};
        save('.scores',info);
      }
      page=result.mine?.rank>5 && result.mine.rank<=10?1:0;
      render();
      return result.mine;
    } catch(error) {
      if(pending!==job) return;
      if(body?.improve) retry=setTimeout(improve,30000);
      if(!body) {list=[];render();}
      status.textContent=/^(Lots of scores|Use 1|Play a move|The high scores)/.test(error.message)?error.message:
        'Can’t reach high scores. Please try again online.';
    } finally {
      if(pending===job) {
        pending=null;actions();
        if(tv && !$('hall').hidden && dialog.open && document.activeElement===document.body) $('close').focus();
        // More moves may have finished during the write. Send just the
        // latest complete turn, even if another cascade is already running.
        if(body && settledScore>body.score) improve();
      }
    }
  }
  function show(){
    if(busy()) return;
    panel('hall','High scores');
    $('namePad').hidden=true;
    $('scoreBody').hidden=false;
    name.value=info.name || '';
    $('runScore').textContent=fmt(game.score);
    if(!pending) {list=[];page=0;render();sync();}
  }
  name.readOnly=tv;
  name.oninput=()=>{
    confirming=false;actions();
    if(prompt) note.textContent=notice;
  };
  async function submit() {
    if(post.disabled) return;
    const nick=name.value.trim().normalize('NFC').replace(/ +/g,' ');
    if(!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’_-]{0,15}$/u.test(nick)) {
      const message='Use 1–16 characters, starting with a letter or number.';
      if(prompt) note.textContent=message;
      else status.textContent=message;
      if(pad.hidden) name.focus();
      else keyFocus(0);
      return;
    }
    name.value=nick;
    if(!/^[0-9a-f]{32}$/.test(game.scoreKey)) {
      game.scoreKey=Array.from(crypto.getRandomValues(new Uint8Array(16)),
        byte=>byte.toString(16).padStart(2,'0')).join('');
      save(boardKey,game);
    }
    const current=prompt;
    if(current) {
      note.textContent='Adding your score…';
      $('return').textContent='Continue';
    }
    const entry=await sync({key:game.scoreKey,score:game.score,name:nick});
    if(!current || current!==prompt || !dialog.open) return;
    if(entry) {
      current.receipt=entry.name+' · Posted at #'+entry.rank;
      dialog.close();
    } else {
      note.textContent=status.textContent;
      $('return').textContent='Not now';
      if(pad.hidden) name.focus();
      else keyFocus(38);
    }
  }
  $('scoreForm').onsubmit=e=>{
    e.preventDefault();
    submit();
  };
  remove.onclick=()=>{
    if(!mine() || pending) return;
    if(!confirming) {
      confirming=true;status.textContent='Remove this game from the table?';actions();return;
    }
    sync({key:game.scoreKey,remove:true});
  };
  $('refreshScores').onclick=()=>sync();
  $('nextScores').onclick=()=>{page=1-page;confirming=false;actions();render();};
  $('scores').onclick=show;
  $('score').onclick=show;
  $('beforeReset').onclick=show;
  // Six rows of six letters/digits and a row of three larger editing keys.
  // No software keyboard or attached USB keyboard is required on the TVs.
  const keys=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789','Space','Erase','Done'];
  const pad=$('namePad'),letters=$('letters');
  let typed='',active=0,replace=false;
  const notice='Done shares your name, score and date publicly. Your score updates as you play.';
  function askName() {
    // Stay inside the completed turn until the player finishes or skips.
    // This also defers a simultaneous level transition or Game Over.
    return new Promise(resolve=>{
      prompt={receipt:''};
      name.value=info.name || '';
      $('recordPoints').textContent=fmt(game.score);
      pad.hidden=true;$('scoreBody').hidden=false;
      note.textContent=notice;
      actions();
      panel('hall','New high score!');
      dialog.dataset.view='record';
      $('return').textContent='Not now';
      if(tv) keyboard();
      else {name.focus({preventScroll:true});name.select();}
      dialog.addEventListener('close',()=>{
        const receipt=prompt.receipt;
        prompt=null;
        pad.hidden=true;$('scoreBody').hidden=false;
        dialog.dataset.view='hall';
        actions();
        resolve(receipt);
      },{once:true});
    });
  }
  function keyFocus(n) {
    active=n;letters.children[n].focus();letters.children[n].scrollIntoView({block:'nearest'});
  }
  function finish(keep) {
    if(keep) {name.value=typed.trim();name.oninput();}
    if(prompt) {
      if(keep) submit();
      else dialog.close();
      return;
    }
    pad.hidden=true;$('scoreBody').hidden=false;
    (keep && !post.disabled?post:name).focus();
  }
  function echo() {
    $('typedName').textContent=typed || 'Your name';
    $('typedName').classList.toggle('selected',replace);
    if(prompt) note.textContent=notice;
  }
  for(const k of keys) {
    const b=document.createElement('button');
    b.textContent=k;
    b.onclick=()=>{
      if(prompt && pending?.writing) return;
      if(k==='Done') return finish(true);
      if(replace) {typed='';replace=false;}
      if(k==='Erase') typed=Array.from(typed).slice(0,-1).join('');
      else if(typed.length<16) typed+=k==='Space'?' ':!typed || typed.endsWith(' ')?k:k.toLowerCase();
      music.play('step',active);echo();
    };
    letters.append(b);
  }
  function keyboard() {
    typed=name.value;replace=!!(prompt && typed);echo();
    $('scoreBody').hidden=true;pad.hidden=false;
    keyFocus(0);
  }
  if(tv) name.onclick=keyboard;
  $('dialog').scoreKeys=(key,dir)=>{
    if($('hall').hidden) return false;
    if(pad.hidden) {
      if(key==='accept' && document.activeElement===name) {keyboard();return true;}
      return false;
    }
    if(key==='back') finish(false);
    else if(key==='accept') letters.children[active].click();
    else if(dir) {
      const x=active%6,y=Math.floor(active/6);
      if(Math.abs(dir)===1) keyFocus(y*6+(x+dir+(y===6?3:6))%(y===6?3:6));
      else {
        const next=(y+Math.sign(dir)+7)%7;
        keyFocus(next*6+(next===6?Math.floor(x/2):y===6?x*2:x));
      }
    }
    return true;
  };
  showTop(info.top,info.topName);
  refresh();
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('online',refresh);
  // Once posted, this game stays quiet even if a rival takes the lead
  // and the player wins it back.
  function beaten(before) {
    const {top}=info;
    if(mine() || !Number.isSafeInteger(top) || top<=0 || before>top || game.score<=top) return 0;
    return top;
  }
  return {posted:()=>!!mine(),beaten,askName,reset(){
    clearTimeout(retry);
    pending=null;confirming=false;
    settledScore=game.score;
    refresh();
  },afterTurn(){
    settledScore=game.score;
    if(hasImproved() || Date.now()-lastCheck>=60000) refresh();
  }};
}
