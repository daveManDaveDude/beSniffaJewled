// Short flight between levels. Project a set of twisting hoops, star
// trails and loose jewels around a moving camera. The centre stays clear
// for the level title. Nothing here participates in board resolution.
function createPassage(screen,sprites,sound,tv=false) {
  const {sin,cos,unit,out,tau,glow,star,spark,streak,ring,flare}=Light;
  const ctx=screen.getContext('2d',{alpha:true});
  const palettes=[
    ['#7558ff','#1b96ff','#49ddff','#ff92d7','#ffdf87'],
    ['#c03984','#a356ed','#ff6766','#ffa935','#fff7bb'],
    ['#5335d4','#2c8aff','#26ffdb','#7efbb1','#e1caff'],
    ['#0a998a','#16d595','#68ffe4','#fff678','#ffc751'],
    ['#2c8aed','#29e9d4','#ffad75','#ff85a2','#fff0b7'],
    ['#5615bc','#ae62ff','#ff8fc7','#fca85a','#ffebb8']
  ];
  const names=['Moonlit lake','Rose garden','Northern lights','Firefly hollow','Coral bay','Star palace'];
  const dust=Array.from({length:tv?54:390},(_,i)=>({
    u:(i*.20984)%1,a:i*2.3999632,k:sin(48.981*i)**2,
    width:.7+2.1*sin(i*1.615)**4, tint:i%5
  }));
  const ease=t=>.5-.5*cos(Math.PI*unit(t));
  let journey=null,w=1,h=1,scale=1,background;
  function resize() {
    if(!journey) return;
    w=screen.clientWidth;h=screen.clientHeight;
    const px=Math.min(1.65,(tv?960:2300)/Math.max(w,h),window.devicePixelRatio || 1);
    screen.width=Math.ceil(w*px);
    screen.height=Math.ceil(h*px);
    scale=Math.min(w,h)/800;
    ctx.setTransform(px*scale,0,0,px*scale,w*px*.5,h*px*.5);
    w/=scale; h/=scale;
    if(journey.fireworks) return;
    background=ctx.createRadialGradient(0,0,6,0,0,Math.hypot(w,h)*.48);
    background.addColorStop(0,'#282865');
    background.addColorStop(.23,'#130e43');
    background.addColorStop(.7,'#070824');
    background.addColorStop(1,'#030418');
    if(tv) {
      // Bake the static glow and the shadowed lettering once per journey.
      // Keep the hoops, star trails and tumbling jewels in motion.
      const layer=document.createElement('canvas');
      layer.width=screen.width;layer.height=screen.height;
      const c=layer.getContext('2d');
      c.setTransform(ctx.getTransform());
      c.fillStyle=background;
      c.fillRect(-w*.5,-h*.5,w,h);
      c.globalCompositeOperation='lighter';
      if(!journey.quiet) glow(c,0,0,697,palettes[journey.scene][0],.54);
      journey.sky=layer;
      journey.title=Light.texture(730,pen=>{
        pen.translate(365,365);
        plaque(pen,0);
      });
    }
  }
  function fly(t,travel,hues) {
    const c=ctx;
    c.save();
    c.globalCompositeOperation='lighter';
    const winding=t*1.46;
    const radius=Math.hypot(w,h)*.53;
    const opening=(1-unit((t-.32)/.29))*104;
    if(!tv) glow(c,0,0,697,hues[0],.54);
    glow(c,0,0,312+opening,hues[1],.55);
    glow(c,0,0,130+opening,hues[2],.38);
    const hoops=tv?12:32,lights=tv?6:10;
    for(let i=0;i<hoops;i++) {
      const z=1-((i/hoops+travel*.204)%1);
      const r=58/(z+.013);
      const alpha=unit((r-54)/239)*unit((radius-r+80)/320);
      if(alpha<.015) continue;
      const phi=z*3+winding;
      const hue=hues[i%5];
      c.globalAlpha=alpha;
      const dx=22*z*sin(phi),dy=31*z*cos(phi);
      ring(c,dx,dy,r,hue,r*.105,.087);
      ring(c,dx,dy,r,hue,1.08,.39);
      if(i%3===0) {
        for(let j=0;j<lights;j++){
          const a=phi+j*tau/lights;
          ring(c,dx,dy,r*.972,hue,2.4,.71,a,.46);
          spark(c,dx+r*cos(a),dy+r*sin(a),2+r*.019,hue,a);
        }
      }
    }
    c.lineCap='round';
    for(const [j,p] of dust.entries()){
      const u=(p.u+travel*.24)%1;
      const z=1.025-u;
      const start=45+p.k*42;
      const d=start/z;
      const strength=unit((d-65)/121)*unit((radius-d+82)/257);
      if(strength<=.01) continue;
      const a=p.a+winding+z*.58;
      const trail=start/(z+.037+sin(t*Math.PI)**2*.18);
      const x=cos(a)*d,y=sin(a)*d;
      const x0=trail*cos(a+.044),y0=trail*sin(a+.044);
      const thickness=p.width*unit(d/410+.12),hue=hues[p.tint];
      c.globalAlpha=strength;
      if(!tv) streak(c,x0,y0,x,y,5*thickness,hue,.119);
      streak(c,x0,y0,x,y,thickness,hue,.91);
      if(tv) spark(c,x,y,thickness*2.3,hue,a);
      else if(j%3===0) sparkleHead(c,x,y,thickness,hue,a);
      else star(c,x,y,thickness*1.1,'#fffdec',a);
    }
    c.restore();
    for(let k=0;k<29;k++) {
      const z=1.06-(k*.381966+travel*.226)%1;
      const d=96/z;
      const alpha=unit((d-177)/159)*unit((radius-d+66)/241);
      if(!alpha) continue;
      c.save();
      const a=2.4*k+winding+z*.52;
      c.translate(cos(a)*d,sin(a)*d);
      c.rotate(a+t*2+k);
      c.globalAlpha=alpha;
      const s=d*(.065+.073*sin(k*8.46)**2);
      glow(c,0,0,s*1.2,hues[k%5],.63);
      c.drawImage(sprites[k%8],-s*.5,-s*.5,s,s);
      c.restore();
    }
  }
  function sparkleHead(c,x,y,size,hue,a) {
    glow(c,x,y,size*8,hue,.55);
    star(c,x,y,size*3.3,'#fbfeff',a);
  }
  function plaque(c,t) {
    const base=c.createRadialGradient(0,0,0,0,0,356);
    base.addColorStop(0,'#090825fa');base.addColorStop(.53,'#100931f2');base.addColorStop(1,'#09072200');
    c.fillStyle=base;c.fillRect(-365,-365,730,730);
    const r=217;
    for(const side of [-1,1]) {
      const a=(side===1?0:Math.PI);
      ring(c,0,0,r,'#ffba54',1.15,.66,a-1.14,2.28);
      ring(c,0,0,r-8,'#ffebaf',2,.91,a-.91,1.82);
      for(let n=0;n<6;n++) {
        const x=side*(39+n*24);
        streak(c,x,70,x+side*23,70,1.9,'#ffde86',1-n/7);
      }
      star(c,side*r,0,18,'#ffcd73',0,4,.42);
      spark(c,side*r,0,13,'#fff8c7');
    }
    star(c,0,70,15,'#fbbe59',0,4,.47);
    star(c,0,70,9,'#fff9c2',0,4,.48);
    glow(c,0,-105,99,'#f64f9c',.63);
    c.drawImage(sprites[0],-55,-159,110,110);
    spark(c,-18,-130,16+5*sin(t*tau*2),'#fff4bb',t);
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
    c.shadowColor='#070318';c.shadowBlur=10;c.lineWidth=6;
    c.font='bold 89px Georgia, serif';
    const text='Level '+journey.level;
    const gold=c.createLinearGradient(0,-39,0,45);
    for(const [p,hue] of [[0,'#fffde2'],[.4,'#fff4ab'],[.68,'#ffc35d'],[1,'#ffebb0']])gold.addColorStop(p,hue);
    c.strokeStyle='#431c37';c.strokeText(text,0,5,394);
    c.fillStyle=gold;c.fillText(text,0,5,394);
    c.font='italic 33px Georgia, serif';c.fillStyle='#fff3dc';
    c.fillText(names[journey.scene],0,115,313);
  }
  function reveal(){
    if(!journey.arrived){
      journey.arrived=true;
      journey.reveal();
      sound.play('arrival');
    }
  }
  function paint(now) {
    const j=journey;
    if(!j) return;
    const t=unit((now-j.start)/j.duration);
    const quiet=j.quiet;
    if(!j.fireworks && t>=(quiet?.14:.42)) reveal();
    ctx.clearRect(-w*.5,-h*.5,w,h);
    if(t>=1) {
      if(j.fireworks) sound.play('recordEnd');
      screen.hidden=true;screen.width=screen.height=1;
      journey=null;
      j.resolve();
      return;
    }
    if(j.fireworks) {
      screen.style.opacity=String(ease(t/.06)*ease((1-t)/.106));
      j.fireworks(now-j.start,w,h);
      return;
    }
    const opacity=ease(t/.161)*ease((1-t)/.216);
    ctx.save();
    ctx.globalAlpha=opacity;
    if(tv) ctx.drawImage(j.sky,-w*.5,-h*.5,w,h);
    else {
      ctx.fillStyle=background;
      ctx.fillRect(-w*.5,-h*.5,w,h);
    }
    if(!quiet) {
      const progress=1.89*ease(t/.62)+t*.42;
      fly(t,progress,palettes[j.scene]);
      const a=1-unit(Math.abs(t-.415)/.136);
      flare(ctx,0,0,412,'#a3edff',a*a*.76);
    }
    const show=quiet?1:ease((t-.373)/.145);
    const s=quiet?1:.31+out(show)*.69+sin(show*Math.PI)*.075;
    if(show>0) {
      ctx.globalAlpha=show*opacity;
      ctx.scale(s,s);
      if(tv) ctx.drawImage(j.title,-365,-365);
      else plaque(ctx,quiet?0:t);
    }
    ctx.restore();
    screen.style.opacity=String(quiet?.81:unit(opacity*2));
  }
  function begin(state,label) {
    return new Promise(resolve=>{
      journey={...state,resolve};
      screen.style.opacity=0;
      screen.hidden=false;
      screen.setAttribute('aria-label',label+'. Continue');
      resize();
    });
  }
  function open(level,scene,now,quiet,reveal) {
    if(!quiet) sound.play('tunnel');
    return begin({level,scene,quiet,start:now,duration:quiet?1160:2640,reveal},'Level '+level);
  }
  function fireworks(score,previous,preview,now,quiet) {
    const show=createFireworks(ctx,sprites,sound,tv,score,previous,preview,quiet);
    sound.play('record',preview?1:0);
    return begin({fireworks:show,start:now,duration:5600,quiet},
      preview?'Fireworks preview':'New high score! '+score.toLocaleString('en-GB'));
  }
  function skip(){
    if(!journey) return false;
    paint(journey.start+journey.duration);
    return true;
  }
  // Finish the tap before revealing the board or Help. Dismissing on press
  // lets a phone deliver the release click to the button beneath the show.
  screen.addEventListener('click',skip);
  window.addEventListener('resize',resize);
  return {open,fireworks,paint,skip,active:()=>!!journey};
}
