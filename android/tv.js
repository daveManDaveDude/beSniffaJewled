// Included only in the offline TV edition. Return false on Back at the
// board root to let Android close the activity. All other keys stay here.
function installTV(music,control,menu,state) {
  const $=id=>document.getElementById(id);
  const dialog=$('dialog');
  const tools=['hint','sound','help','settings','title'].map($);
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
    tips.textContent='OK selects   ·   Left edge for menu';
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
        if (s.selected<0 && !s.hint) return false;
        control('back');
        board();
      } else if (key==='left' && s.cursor%8===0 && s.selected<0) {
        showTool(0);
      } else {
        if (key==='ok') control('accept');
        else if (delta[key]) control('move',delta[key]);
        tips.textContent=state().selected>=0?'OK swaps   ·   Back cancels':'OK selects   ·   Left edge for menu';
      }
    }
    return true;
  };
  board();
}
