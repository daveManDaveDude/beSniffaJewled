// The level goals, the gold squares on the board and the wand share the
// same state. Opening the wand or cancelling a choice costs nothing.
function createJourney({game,art,panel,arm,busy}) {
  const $=id=>document.getElementById(id),J=Jewels;
  const bar=$('quest'),tokens=[$('token'),$('token2')],totals=bar.querySelectorAll('span');
  const labels=['pink hearts','emeralds','yellow gems','rubies','purple drops','sapphires','turquoise gems','orange gems'];
  const detail={
    star:'Zap a row and column.',
    prism:'Clear a colour or copy a power.',
    supernova:'Blast three rows and columns.',
    wildfire:'Turn one colour into Flames.'
  };
  const buttons=new Map();
  let armed='',placement=-1,lastLayout='';
  let previous='';
  function remaining(q) {
    const goals=[[q.colour,game.collected]];
    if(q.kind==='duet') goals.push([q.other,game.second]);
    return goals.filter(([,n])=>n<q.amount).map(([colour,n])=>{
      const more=q.amount-n;
      const noun=more===1?labels[colour].replace(/ies$/,'y').replace(/s$/,''):labels[colour];
      return more+' '+noun;
    }).join(' and ');
  }
  function lastGoal() {
    const q=J.task(game);
    if(!q || J.complete(game,q)) return '';
    if(q.kind==='seal') return 'Hits beside gold squares count now';
    if(q.kind==='pair') return 'Swap two specials together';
    if(q.kind==='fire') return 'Fire the remaining specials';
    return 'Still to collect · '+remaining(q);
  }
  function goalLine(q) {
    if(!q) return 'Fill the points bar.';
    if(J.complete(game,q)) return 'Goal complete. Fill the points bar.';
    if(q.kind==='seal') {
      const double=q.double.length>game.cracked.length;
      const hit=game.progress>=J.goal(game.level,game.originalLevel)?
        'Hits beside gold squares now count too.':'Match or blast gems on gold squares.';
      return hit+(double?' Double seals need two hits.':'');
    }
    if(q.kind==='pair') return 'Swap two specials directly, in any colours. Seven hearts give you a pair.';
    if(q.kind==='fire') return 'Set off special gems. Each one caught in a chain counts too.';
    return 'Collect '+remaining(q)+'.';
  }
  function squares(q) {
    const cells=q?.kind==='seal'?q.cells.filter(i=>!game.lit.includes(i)):[];
    const double=q?.double?.filter(i=>!game.cracked.includes(i)) || [];
    const layout=cells.join(',')+'/'+double.join(',')+'/'+placement;
    if(layout===lastLayout) return;
    lastLayout=layout;
    const holder=$('seals');
    const fresh=new Set(cells);
    if(placement!==-1) fresh.add(placement);
    for(const mark of [...holder.children]) {
      const i=Number(mark.dataset.cell);
      if(fresh.has(i)) {
        fresh.delete(i);
        mark.classList.toggle('suggested',i===placement);
        mark.classList.toggle('double',double.includes(i));
      } else {
        if(q?.kind==='seal' && game.lit.includes(i) && !document.body.classList.contains('gentle')) {
          mark.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(1.38)'}],{
            duration:320,easing:'ease-out'
          }).onfinish=()=>mark.remove();
        } else mark.remove();
      }
    }
    for(const i of fresh) {
      const mark=document.createElement('div');
      mark.className='seal'+(i===placement?' suggested':'')+(double.includes(i)?' double':'');
      mark.dataset.cell=i;
      mark.style.left=J.col(i)*12.5+'%';
      mark.style.top=J.row(i)*12.5+'%';
      holder.append(mark);
    }
  }
  function redraw() {
    const q=J.task(game),balance=game.starlight;
    $('balance').textContent=armed?'×':balance>99?'99+':balance;
    $('magic').classList.toggle('ready',balance>0);
    $('magic').classList.toggle('armed',!!armed);
    $('magic').setAttribute('aria-label',armed?'Cancel '+Motion.title(armed):'Power-ups · '+balance+' starlight');
    $('magic').title=armed?'Cancel (Esc)':'Power-ups · '+balance+' starlight (P)';
    $('level').textContent=armed?Motion.title(armed):'Level '+game.level;
    $('level').parentElement.classList.toggle('placing',!!armed);
    squares(q);
    bar.hidden=!q && !armed;
    if(bar.hidden) return;
    const dual=!armed && q?.kind==='duet';
    const colour=!armed && (dual || q?.kind==='colour');
    tokens[0].hidden=!colour;
    tokens[1].hidden=totals[1].hidden=!dual;
    bar.classList.toggle('done',!armed && J.complete(game,q));
    bar.classList.toggle('duet',dual);
    const caption=armed?'Choose a plain gem or cancel.':goalLine(q);
    bar.title=caption;
    bar.setAttribute('aria-label',caption+' Open level details.');
    if(armed) {
      totals[0].textContent='Pick a plain gem';
      return;
    }
    const count=n=>Math.min(n,q.amount)+' / '+q.amount;
    if(colour) art.sample(tokens[0],q.colour);
    if(dual) {
      art.sample(tokens[1],q.other);
      totals[1].textContent=count(game.second);
    }
    const prefix={pair:'Pairs',seal:q.double?.length?'Layers':'Seals',fire:'Fire'}[q.kind];
    totals[0].textContent=(prefix?prefix+' ':'')+count(game.collected);
    const current=bar.textContent+game.level;
    if(previous && current!==previous && !document.body.classList.contains('gentle')) {
      bar.animate([{transform:'scale(1)'},{transform:'scale(1.1)',color:'#fff6ac'},{transform:'scale(1)'}],
        {duration:320,easing:'ease-out'});
    }
    previous=current;
  }
  for(const [n,spell] of J.spells.entries()) {
    const button=document.createElement('button'),gem=document.createElement('canvas');
    gem.width=gem.height=136;
    art.sample(gem,[5,0,3,7][n],spell.power==='wildfire'?'flame':spell.power);
    const label=document.createElement('span'),heading=document.createElement('b');
    heading.textContent=Motion.title(spell.power);
    label.append(heading,detail[spell.power]);
    const price=document.createElement('strong');
    button.dataset.power=spell.power;
    button.append(gem,label,price);
    button.onclick=()=>{
      if(busy() || button.disabled) return;
      armed=spell.power;placement=J.suggest(game,armed);
      $('dialog').close();
      redraw();
      arm(placement);
    };
    $('spells').append(button);
    buttons.set(spell.power,{button,price});
  }
  function cancel() {
    if(!armed) return;
    armed='';placement=-1;redraw();
  }
  function open() {
    if(busy()) return;
    if(armed) {cancel();return;}
    const q=J.task(game);
    $('missionTitle').textContent='Level '+game.level+' · '+$('track').title.replace(' points','');
    $('missionCopy').textContent=goalLine(q);
    $('wallet').textContent=game.starlight+' starlight';
    for(const spell of J.spells) {
      const {button,price}=buttons.get(spell.power);
      const locked=game.level<spell.level;
      button.hidden=spell.power==='wildfire' && game.level<9;
      button.disabled=locked || game.starlight<spell.cost;
      price.textContent=locked?'Lv '+spell.level:'✦ '+spell.cost;
      button.setAttribute('aria-label',Motion.title(spell.power)+'. '+detail[spell.power]+
        (locked?' Unlocks at level '+spell.level:' Costs '+spell.cost+' starlight.'));
    }
    $('spellHelp').textContent=game.level>J.lastShuffle?
      'Run out of swaps and the game ends. Keep a pair in reserve by placing a Star beside another special.':
      game.starlight?
      'Choose a plain gem. Blue suggests a spot. Match it or pair it with a special.':
      'Finish this level to earn starlight. Save it up or spend it to turn a plain gem into a special.';
    panel('powers','Power-ups');
  }
  $('magic').onclick=open;
  bar.onclick=()=>{if(!armed) open();};
  function arrival() {
    const unlocked=J.spells.find(s=>s.level===game.level);
    const prize='+'+J.prize(game.level)+' starlight';
    const q=J.task(game);
    const title=game.level===J.lastShuffle?'Last level with free shuffles':
      game.level===J.lastShuffle+1?'No more shuffles. Keep a pair in reserve.':
      unlocked?Motion.title(unlocked.power)+' unlocked':q?.kind==='seal'?
      (q.double.length?'Double seals take two hits':'Hit the gold squares'):
      q?.kind==='fire'?'Fire '+q.amount+' specials':q?.kind==='pair'?'Swap '+q.amount+' special pairs':
      q?.kind==='duet'?'Collect both colours':q?'Collect '+q.amount+' '+labels[q.colour]:'';
    return [prize,title].filter(Boolean).join('  ·  ');
  }
  return {redraw,arrival,lastGoal,cancel,get armed(){return armed;}};
}
