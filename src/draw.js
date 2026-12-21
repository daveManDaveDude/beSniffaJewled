function createArt(game,prefs,sound) {
  const {palette,x,y,unit,out,tau,sin,cos,texture,glow,spark,star,flare,ring,streak,socket,emblem}=Light;
  const el=id=>document.getElementById(id);
  const grid=el('grid'),jewels=el('jewels'),fx=el('fx'),sky=el('sky'),board=grid.parentNode;
  const tv=document.documentElement.hasAttribute('data-tv');
  const ctx=grid.getContext('2d'),overlay=fx.getContext('2d'),air=sky.getContext('2d');
  const atlas=el('atlas');
  let light=overlay;
  const bursts=createBursts(light,prefs,tv);
  const scenery=createLandscape(el('breeze'),tv);
  let dirty=true, real=false, skyW=0,skyH=0,box,meter,plaque,celebration=-Infinity;
  let reward=null;
  const wisps=[];
  const renderer=el('renderer');
  const glass=createGlass(jewels,atlas,()=>{dirty=true;});
  let previousGL=false,hybrid=false;
  function syncRenderer() {
    const available=!!glass && !jewels.hidden;
    hybrid=prefs.renderer==='hybrid';
    renderer.disabled=!available;
    renderer.options[0].textContent=available?'Full 3D':'2D fallback';
    renderer.value=available?prefs.renderer:'full';
    // Hybrid can share its effects surface with the flat tiles. Full 3D
    // needs emblems, hints and captions in front of every glass mesh.
    fx.hidden=tv && (hybrid || !available);
    light=fx.hidden?ctx:overlay;
    bursts.setContext(light);
  }
  syncRenderer();
  jewels.addEventListener('webglcontextlost',syncRenderer);
  jewels.addEventListener('webglcontextrestored',syncRenderer);
  // Only the straight rails stretch. Scale the corners and central stones
  // uniformly so a thinner frame can surround a larger touch surface.
  function frameArt() {
    const source=el('filigree'),frame=el('frame'),c=frame.getContext('2d');
    const n=frame.width=frame.height=source.naturalWidth;
    const cuts=[0,.17,.34,.66,.83,1].map(f=>Math.round(f*n));
    const dest=[0,.111,.396,.604,.889,1].map(f=>Math.round(f*n));
    c.imageSmoothingQuality='high';
    for(let i=0;i<5;i++) for(let j=0;j<5;j++) {
      if(i>0 && i<4 && j>0 && j<4) continue;
      c.drawImage(source,cuts[i],cuts[j],cuts[i+1]-cuts[i],cuts[j+1]-cuts[j],
        dest[i],dest[j],dest[i+1]-dest[i],dest[j+1]-dest[j]);
    }
  }
  frameArt();
  const sprites=CUTS.map(([sx,sy,sw,sh,w,h])=>texture(260,c=>{
    c.scale(2.6,2.6); c.imageSmoothingQuality='high';
    c.drawImage(atlas,sx,sy,sw,sh,(100-w)/2,(100-h)/2,w,h);
  }));
  const shadows=sprites.map(image=>texture(160,c=>{
    // Only the diffuse shadow is inside the canvas. A sharp copy of the
    // original silhouette would stick out from behind a tumbling stone.
    c.shadowColor='#00011ffe';c.shadowBlur=13;c.shadowOffsetY=8;c.shadowOffsetX=180;
    c.drawImage(image,-180,0,160,160);
  }));
  const tiles=tv && createTVStones(ctx,sprites,shadows);
  const passage=createPassage(el('passage'),sprites,sound,tv);
  function sample(canvas,colour,power='') {
    const c=canvas.getContext('2d');
    c.clearRect(0,0,canvas.width,canvas.height); c.save();
    c.scale(canvas.width/100,canvas.height/100); c.translate(50,50);
    if(power) socket(c,palette[colour]);
    c.drawImage(sprites[colour],-50,-50,100,100);
    emblem(c,{colour,power},0,0,1,0);
    c.restore();
  }
  sample(el('heart'),0);

  function resize() {
    scenery.resize();
    const dpr=Math.min(3,devicePixelRatio || 1);
    for(const canvas of [grid,jewels,fx]) {
      const r=(canvas===jewels?grid:canvas).getBoundingClientRect();
      const px=tv?800:Math.min(2400,Math.round(r.width*dpr));
      if(canvas.width!==px || canvas.height!==px) canvas.width=canvas.height=px;
      if(canvas===grid) ctx.setTransform(px/800,0,0,px/800,0,0);
      if(canvas===fx && !tv) {
        const w=grid.getBoundingClientRect().width*px/r.width;
        light.setTransform(w/800,0,0,w/800,(px-w)/2,(px-w)/2);
      }
    }
    skyW=sky.clientWidth; skyH=sky.clientHeight;
    box=grid.getBoundingClientRect();
    meter=el('track').getBoundingClientRect();
    plaque=document.querySelector('.stats').getBoundingClientRect();
    const scale=Math.min(tv?960/skyW:1.35,dpr);
    sky.width=skyW*scale;sky.height=skyH*scale;
    air.setTransform(scale,0,0,scale,0,0);
    dirty=true;
  }
  resize(); new ResizeObserver(resize).observe(grid);
  addEventListener('resize',resize);
  const dust=Array.from({length:tv?26:56},(_,i)=>({
    x:Math.random(), y:Math.random(), r:.5+Math.random()*1.5, phase:i*3.43, speed:1+Math.random()*2
  }));
  function collect(plan) {
    if(prefs.gentle) return;
    const progress=parseFloat(el('fill').style.width)/100;
    const goal=meter.left+meter.width*Math.max(.035,progress);
    const amount=Math.min(plan.breaks.length,tv?3:plan.blasts.length?7:plan.chain>1?4:2);
    for(let j=0;j<amount;j++) {
      const b=plan.breaks[Math.floor(j*plan.breaks.length/amount)];
      const fromX=box.left+box.width*x(b.i)/800;
      const fromY=box.top+box.height*y(b.i)/800;
      const toY=meter.top+meter.height*.5;
      const d=Math.hypot(goal-fromX,toY-fromY);
      const bend=Math.min(d*.29,box.width*.28)*(j%2?1:-1);
      const dx=(toY-fromY)/(d||1),dy=(fromX-goal)/(d||1);
      wisps.push({fromX,fromY,toX:goal,toY,controlX:(goal+fromX)/2+bend*dx,
        controlY:(toY+fromY)/2+bend*dy,start:now+b.time+67+j*15,
        duration:368+Math.min(227,d*.213),colour:palette[b.colour],big:amount>=4});
    }
  }
  function flight(w,p) {
    const u=unit(p),s=u*u*(3-2*u);
    return [(1-s)**2*w.fromX+2*s*(1-s)*w.controlX+s*s*w.toX,
      (1-s)**2*w.fromY+2*s*(1-s)*w.controlY+s*s*w.toY];
  }
  function background(t) {
    const ambient=!tv || !animation;
    if(ambient) scenery.frame(t,prefs.gentle);
    air.clearRect(0,0,skyW,skyH);
    if (prefs.gentle) {wisps.length=0;return;}
    if(!ambient && !wisps.length && t-celebration>=1410) return;
    for (const m of ambient?dust:[]) {
      const X=m.x*skyW+sin(m.phase+t*.00032)*14;
      const Y=(m.y*skyH-t*.0025*m.speed%skyH+skyH)%skyH;
      if (X>box.left && X<box.right && Y>box.top && Y<box.bottom) continue;
      if (X>plaque.left && X<plaque.right && Y>plaque.top && Y<plaque.bottom) continue;
      air.globalAlpha=.12+.79*(.5+.5*cos(m.phase+t*.0012))**2;
      glow(air,X,Y,m.r*8,'#ffb540',.8);
      star(air,X,Y,m.r*1.34,'#fff4ac',m.phase,5,.59);
    }
    air.globalAlpha=1;
    if(t-celebration<1410) {
      const p=(t-celebration)/1410;
      const scale=meter.width/210;
      for(const side of [-1,1]) {
        const u=meter.left+meter.width*(.5+.48*side);
        const v=meter.top;
        flare(air,u,v,91*scale,'#ffe286',(1-p)**4);
        for(let i=0;i<29;i++) {
          const q=unit(p*1.31-(i%5)*.073);
          const d=(102+87*cos(i*4.57))*out(q)*scale;
          const a=-Math.PI/2+sin(i*2.49)*1.27;
          const X=u+side*d*cos(a),Y=v+d*sin(a)+125*scale*q*q;
          air.globalAlpha=sin(q*Math.PI);
          spark(air,X,Y,(4+4*sin(i)**2)*scale,i%2?'#ffce64':'#ff91cd',a+q);
        }
        air.globalAlpha=1;
      }
    }
    if(!wisps.length) return;
    const size=Math.min(1.7,Math.max(.6,box.width/750));
    air.lineCap='round';
    for(let j=wisps.length-1;j>=0;j--){
      const w=wisps[j],u=(t-w.start)/w.duration;
      if(u<0) continue;
      if(u>1.42) {wisps.splice(j,1); continue;}
      const k=size*(w.big?1:.78);
      let [hx,hy]=flight(w,u);
      for(let n=1;n<=13;n+=tv?3:1) {
        const f=u-n*.013;
        if(f<0)break;
        const [tx,ty]=flight(w,f);
        const a=(1-n/14)*unit((1.16-u)*7);
        streak(air,hx,hy,tx,ty,6*k*a,w.colour,a*.42);
        streak(air,hx,hy,tx,ty,2.2*k*a,'#fff8cd',a);
        hx=tx;hy=ty;
      }
      if (u<1) {
        const [X,Y]=flight(w,u);
        spark(air,X,Y,k*11*unit(u*10),w.colour,u*5);
      } else {
        const z=1-(u-1)/.42;
        flare(air,w.toX,w.toY,43*k*z,'#ffc451',z);
      }
    }
  }

  let selection=-1,cursor=-1,hover=-1,hint=null,held=null,animation=null;
  let now=0,prev=0,lastSky=-100,lastDraw=-100,pressTime=0;
  const marked=[],impulses=[];
  const lamp={x:0,y:0,strength:0};
  const ease=t=>(1-cos(unit(t)*Math.PI))*.5;
  function highlight(i,colour,width,fill) {
    ctx.save();
    const X=x(i),Y=y(i);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(X-46,Y-46,92,92,14);
    else ctx.rect(X-46,Y-46,92,92); // Android TV 12's original WebView
    ctx.fillStyle=fill;ctx.fill();
    ctx.strokeStyle=colour;ctx.lineWidth=width;
    ctx.shadowColor=colour;ctx.shadowBlur=9;ctx.stroke();
    ctx.restore();
  }
  function cues(event) {
    if(event.kind==='snap') sound.play('snap',event.cell);
    else sound.cue(event);
    if(prefs.gentle || tv) return;
    const e=event.blast;
    if (event.kind==='fire') {
      const strength=e.aurora || e.power==='supernova'?1.1:e.copied?.33:e.radius?.96:e.power==='star'?.82:.67;
      impulses.push({i:e.source,at:now,power:strength});
    }
    if (event.kind==='match') impulses.push({i:event.cell,at:now,power:event.special?.225:.26});
    if (event.kind==='land' && event.cells.some(p=>p.d>=3)) {
      impulses.push({i:event.cells[0].i,at:now,power:.115});
    }
    if(event.kind==='forge') impulses.push({i:event.cell,at:now,power:.32});
  }

  // An underdamped response, measured as a fraction of board width, so
  // even the biggest hit moves the frame by less than half a tile's bevel.
  function impact() {
    lamp.strength=0;
    if(prefs.gentle) impulses.length=0;
    let ax=0,ay=0;
    for(let i=impulses.length-1;i>=0;i--) {
      const v=impulses[i], dt=now-v.at;
      if (dt>320) { impulses.splice(i,1);continue; }
      const k=v.power*Math.exp(-dt/91);
      ax+=.49*k*cos(dt*.069+v.i)*sin(dt*.048+.2);
      ay+=.52*k*cos(dt*.061);
      if (k>lamp.strength) {
        lamp.strength=k;lamp.x=x(v.i);lamp.y=y(v.i);
      }
    }
    if (impulses.length) board.style.translate= Math.max(-.42,Math.min(.42,ax))+'% '+Math.max(-.46,Math.min(.46,ay))+'%';
    else if(board.style.translate) board.style.translate='';
  }
  function stone(g,i,X=x(i),Y=y(i),size=1,rx=0,ry=0,spin=0,shine=0,lift=0) {
    if(size<.002 || Y< -54 || Y>857) return;
    const colour=g.colour;
    if (g.power) marked.push({g,x:X,y:Y,k:size,rx,ry,spin,shine});
    const moving=spin!==0 || shine===.74 || Math.abs(ry)>.25;
    const mesh=glass && !jewels.hidden && (!hybrid || (!g.power && moving));
    if(mesh && !real) real=glass.start(prefs.gentle?0:now,lamp);
    if(tv) {
      if(!mesh || !real) return tiles.draw(g,X,Y,size,rx,ry,spin,shine);
      tiles.shadow(g,X,Y,size);
      return glass.gem(g,X,Y,size,rx,ry,spin,shine,(hybrid?colour:i)*1.49);
    }
    ctx.save();ctx.translate(X,Y);
    ctx.scale(size,size);
    const motion=Math.min(.68,Math.abs(rx)+Math.abs(ry));
    ctx.globalAlpha=.89-lift*.45-motion*.52;
    ctx.rotate(spin);
    const sw=100-24*motion;
    ctx.drawImage(shadows[colour],-sw*.5,-sw*.5+8*lift,sw,sw);
    ctx.rotate(-spin);
    ctx.globalAlpha=1;
    if (g.power) socket(ctx,palette[colour]);
    if (mesh && real) glass.gem(g,X,Y,size,rx,ry,spin,shine,i*1.49);
    else {
      ctx.rotate(spin);
      ctx.drawImage(sprites[colour],-50,-50,100,100);
      if (shine) glow(ctx,0,-9,37,'#fffed8',shine*.43);
    }
    ctx.restore();
  }
  function staticStone(i,t) {
    const g=game.board[i];
    const selected=selection===i;
    const focus=selected || hint?.a===i || hint?.b===i;
    const warm=hover===i && !animation;
    const moving=!prefs.gentle;
    const p=moving?sin(t*.0058+i):0;
    const lit=focus?.74:warm?.29:0;
    const size=selected?1.107+.024*p:warm?1.048:g.power?1+.018*p:1;
    let u=0,v=0;
    if (moving && (focus || warm || g.power)) {
      u=sin(t*.0037+i)*(focus?.187:.08);
      v=cos(t*.0037+i)*(focus?.205:.09);
    }
    stone(g,i,x(i),y(i)-(selected?3:0),size,u,v,0,lit,lit);
  }
  function drawHeld(t) {
    const {i,dx,dy,to}=held;
    const a=unit((now-pressTime)/78);
    const d=Math.hypot(dx,dy);
    if (to>=0) {
      const k=d*.43;
      stone(game.board[to],to,x(to)-dx*.43,y(to)-dy*.43,1-k*.004,dy*.004,-dx*.004);
    }
    const shade=palette[game.board[i].colour];
    if(!prefs.gentle){
      glow(ctx,x(i)+dx,y(i)+dy,67,shade,.38);
      ring(ctx,x(i),y(i),22+a*37,shade,3,1-a);
    }
    const scale=prefs.gentle?1.05:1.05+.11*out(a);
    stone(game.board[i],i,x(i)+dx,y(i)+dy-(prefs.gentle?0:4),scale,
      prefs.gentle?0:dy*.006+.13,prefs.gentle?0:-dx*.006+.08,0,.75,.91);
  }
  function drawIdle(t) {
    const pulse=prefs.gentle?0:sin(t*.006);
    if(hover>=0 && !held) highlight(hover,'#ffefb785',2,'#ffeedd15');
    if(cursor>=0) highlight(cursor,tv?'#a4fbff':'#fff2bf',tv?6:2.4,'#fff2');
    if(selection>=0) highlight(selection,'#ffe288',tv?7:4,'#ffd27c3b');
    if(hint) for(const i of [hint.a,hint.b]) highlight(i,'#ffdf71',4+pulse,'#ffda504d');
    for(let i=0;i<64;i++) {
      if (held?.i===i || held?.to===i) continue;
      staticStone(i,t);
    }
    if (held) drawHeld(t);
  }
  function hintArrow({a,b},alpha=1) {
    const X=(x(a)+x(b))/2,Y=(y(a)+y(b))/2;
    light.save();light.translate(X,Y);
    light.globalAlpha=alpha;
    if(x(a)===x(b)) light.rotate(Math.PI/2);
    light.shadowColor='#5c3000';light.shadowBlur=5;light.strokeStyle='#fffbe0';
    light.lineWidth=6;light.lineCap='round';light.lineJoin='round';
    light.beginPath();light.moveTo(-19,0);light.lineTo(19,0);
    light.moveTo(10,-9);light.lineTo(19,0);light.lineTo(10,9);
    light.moveTo(-10,-9);light.lineTo(-19,0);light.lineTo(-10,9);
    light.lineWidth=10;light.strokeStyle='#651958';light.stroke();
    light.lineWidth=5;light.strokeStyle='#fffbe0';light.stroke();light.restore();
  }

  function animate(duration,events,paint) {
    return new Promise(finish=>{
      animation={start:now,duration,events,paint,finish,next:0};
    });
  }

  function exchange(a,b,back=false) {
    reward=null;
    const dx=x(b)-x(a),dy=y(b)-y(a);
    const lead=held?.i===a && held.to===b ? Math.hypot(held.dx,held.dy)/100 : 0;
    held=null;
    const ms=prefs.gentle?83:back?159:185-lead*91;
    const events=back?[]:[{kind:'snap',time:ms*.79,cell:b}];
    return animate(ms,events,(dt,t)=>{
      for(let i=0;i<64;i++) if(i!==a && i!==b) staticStone(i,t);
      const p=unit(dt/ms),k=ease(p/.88);
      const overshoot=prefs.gentle?0:.067*sin(unit((p-.68)/.32)*Math.PI);
      const first=lead+(1-lead)*k+overshoot,second=.43*lead+(1-.43*lead)*k+overshoot;
      const arc=prefs.gentle?0:sin(p*Math.PI);
      const roll=arc*(back?.17:.34);
      const bend=arc*(back?.073:.123);
      const ax=x(a)+dx*first-dy*bend,ay=y(a)+dy*first+dx*bend;
      const bx=x(b)-dx*second+dy*bend,by=y(b)-dy*second-dx*bend;
      if(arc) {
        for (const [i,X,Y] of [[a,ax,ay],[b,bx,by]]) {
          const hue=palette[game.board[i].colour];
          glow(ctx,X,Y,71,hue,.54*arc);
          for (let n=-1;n<=1;n++) {
            const u=dy*n*.093,v=dx*n*.093;
            streak(ctx,x(i)+u,y(i)+v,X+u,Y+v,n?4:21,hue,arc*(n?.82:.37));
          }
        }
      }
      stone(game.board[b],b,bx,by,1-arc*.116,-dy*.01*roll,dx*.01*roll,-arc*.11,.45*arc);
      stone(game.board[a],a,ax,ay,1+arc*.162+lead*.26*(1-p),dy*.01*roll,-dx*.01*roll,arc*.12,.92*arc,arc);
      if(!prefs.gentle && p>.66) flare(light,x(b),y(b),39,'#ffc469',sin((p-.66)*Math.PI/.34));
    });
  }

  function shatter(result,points,chain,onHit) {
    const plan=Motion.clear(result,game.board,chain,prefs.gentle);
    const when=new Map(plan.breaks.map(b=>[b.i,b.time]));
    const firing=new Map(plan.blasts.map(b=>[b.source,b]));
    const big=plan.blasts.filter(b=>!b.copied);
    let scored=false;
    bursts.launch(plan,points,now);
    return animate(plan.duration,plan.events,(ms,t)=>{
      if(!scored && ms>=plan.breaks[0].time){
        scored=true;
        if(onHit) {onHit();collect(plan);}
      }
      if(big.length && !prefs.gentle) {
        ctx.fillStyle='rgba(4,0,26,'+.39*sin(unit(ms/plan.duration)*Math.PI)+')';
        ctx.fillRect(0,0,800,800);
      }
      for(let i=0;i<64;i++) {
        const g=game.board[i],X=x(i),Y=y(i);
        if(!when.has(i)) {
          let dx=0,dy=0;
          if(!prefs.gentle) for(const e of big) {
            const ux=X-x(e.source),uy=Y-y(e.source),d=Math.hypot(ux,uy);
            const q=unit((ms-e.time-d*.26)/208);
            const mag=sin(q*Math.PI*2)*((1-q)*9)/(1+d*d/120000);
            dx+=ux/d*mag;dy+=uy/d*mag;
          }
          stone(g,i,X+dx,Y+dy,1,dy*.017,-dx*.017);
          continue;
        }
        const dt=ms-when.get(i);
        const e=firing.get(i);
        if(dt<76) {
          const a=unit((dt+84)/84),p=unit(dt/76);
          const charge=e?unit((ms-e.start)/(e.time-e.start)):0;
          const size=prefs.gentle?1-p:(1+.123*a+.171*charge)*(1-p*p);
          const current=e?.copied && charge ? {power:e.power,colour:g.colour} : g;
          stone(current,i,X,Y,size,0,0,charge*.16,a+.5*charge,.45*a);
        }
        const born=result.born.get(i);
        if (born && ms>=plan.birth) {
          const p=unit((ms-plan.birth)/(155*plan.rate));
          const k=prefs.gentle?1:out(p)+sin(p*Math.PI)*.2;
          stone(born,i,X,Y,k,0,(1-k)*.82,(k-1)*.71,1-p);
        }
      }
    });
  }

  function drop(fall,chain) {
    const plan=Motion.gravity(fall,chain,prefs.gentle);
    return animate(plan.duration,plan.events,(ms,t)=>{
      for(let i=0;i<64;i++) if(!fall[i]) staticStone(i,t);
      for(const {i,d,delay,contact} of plan.pieces) {
        const dt=ms-contact,u=unit((ms-delay)/(contact-delay));
        const g=game.board[i],X=x(i),Y=y(i),sign=(i%2?1:-1);
        const q=unit(dt/(99*plan.rate));
        const rebound=sin(q*Math.PI)*(1-q)*Math.min(19,8+d*3.3);
        const height=prefs.gentle?8*(1-u):d*100*(1-u*u)+rebound;
        if(Y-height< -55) continue;
        const roll=prefs.gentle?0:sin(u*Math.PI)*Math.min(.66,.23+.093*d);
        if(!prefs.gentle) {
          if(dt<0 && u>.27) {
            const velocity=unit(.42*u*Math.sqrt(d));
            const hue=palette[g.colour];
            glow(ctx,X,Y-height-velocity*38,32,hue,velocity*.75,81);
            if(!tv) for(const side of [-1,1]) streak(ctx,X+side*16,Y-height,X+side*16,Y-height-velocity*97,2.1,hue,velocity*.48);
          }
          if(dt>=0 && q<1) {
            const bright=unit((1-q)*(.4+d*.105));
            glow(ctx,X,Y+32,44,palette[g.colour],bright,11);
            if(d>1) spark(light,X+sign*21,Y+35,11*bright,'#fff8b3',q);
          }
        }
        stone(g,i,X,Y-height,1,roll,-roll*.53*sign,roll*.39*sign,roll*.72);
      }
    });
  }
  function present({link,before,spell=false}) {
    const ms=prefs.gentle?205:712;
    reward=spell?null:{a:link[0],b:link[1],start:now+ms};
    const hit=ms*.68;
    const hearts=el(spell?'magic':'hearts').getBoundingClientRect();
    const X=hearts.left+hearts.width/2,Y=hearts.top+hearts.height/2;
    if (!prefs.gentle) {
      for (const [j,i] of link.entries()) {
        const tx=box.left+box.width*x(i)/800,ty=box.top+box.height*y(i)/800;
        for(let k=0;k<(link.length>4?1:3);k++) {
          wisps.push({fromX:X,fromY:Y,toX:tx,toY:ty,controlX:(X+tx)/2+box.width*(j?.17:-.17),
            controlY:(Y+ty)/2+box.height*(j?-.25:.25),start:now+k*41,
            duration:hit-k*41,colour:k===1?'#ffce59':'#ff408f',big:true});
        }
      }
    }
    return animate(ms,[{time:hit,kind:'snap',cell:link[0]}],(dt,t)=>{
      for(let i=0;i<64;i++) if(!link.includes(i)) staticStone(i,t);
      for (const [j,i] of link.entries()) {
        const a=unit((dt-hit)/190);
        const k=dt<hit?1-unit((dt-hit+145)/145)**2:out(a)+.25*sin(a*Math.PI);
        stone(dt<hit?before[j]:game.board[i],i,x(i),y(i),prefs.gentle?1:k,0,(1-k)*.6,0,a);
        if(!prefs.gentle && dt>=hit) {
          ring(light,x(i),y(i),36+56*out(a),'#ffcf7d',3,1-a);
          flare(light,x(i),y(i),124,'#ff5c92',(1-a)**2);
        }
      }
    });
  }
  function shuffle(next) {
    const ms=prefs.gentle?175:645;
    return animate(ms,[],dt=>{
      const p=unit(dt/ms),k=Math.abs(cos(Math.PI*p));
      for(let i=0;i<64;i++) {
        stone((p<.5?game.board:next)[i],i,x(i),y(i),k,0,prefs.gentle?0:(1-k)*1.05);
      }
    });
  }
  function render() {
    const t=prefs.gentle?0:now;
    const elapsed=animation?now-animation.start:0;
    if(animation) {
      while (animation.next<animation.events.length && animation.events[animation.next].time<=elapsed) {
        cues(animation.events[animation.next++]);
      }
    }
    if(!tv) impact();
    ctx.clearRect(0,0,800,800);
    if(light!==ctx) light.clearRect(-240,-240,1280,1280);
    marked.length=0;
    real=false;
    if (animation) animation.paint(elapsed,t);
    else drawIdle(t);
    // Clear the WebGL layer exactly once when the final hybrid mesh settles.
    if(previousGL && !real) glass.start(t,lamp);
    previousGL=real;
    if(marked.length) {
      light.save();light.beginPath();light.rect(0,0,800,800);light.clip();
      for(const s of marked) {
        if(tv && animation) tiles.badge(light,s);
        else emblem(light,s.g,s.x,s.y,s.k,t,s.rx,s.ry,s.spin,s.shine);
      }
      if (!animation && !held) {
        for (const a of marked) for(const b of marked) {
          if(!((b.x-a.x===100 && a.y===b.y) || (b.y-a.y===100 && a.x===b.x))) continue;
          const X=(a.x+b.x)/2,Y=(a.y+b.y)/2;
          const d=.5+.5*sin(t*.0052);
          glow(light,X,Y,29,'#ff5eaf',.79);
          spark(light,X,Y,11+5*d,'#ffdb98',t*.0013);
        }
      }
      light.restore();
    }
    if(reward && (selection!==-1 || hint || held || now-reward.start>5400)) reward=null;
    if(hint) hintArrow(hint);
    else if(reward && !animation && !prefs.gentle) {
      const dt=now-reward.start;
      hintArrow(reward,unit(dt/100)*unit((5400-dt)/550)*(.86+.14*cos(dt*.007)));
    }
    if(!animation && !prefs.gentle) {
      for(let i=0;i<3;i++) {
        const f=(t+1108*i)/2740;
        const n=(Math.floor(f)*17+9+i*23)%64;
        const v=sin(unit((f%1)*3.4)*Math.PI);
        if (v>.01) spark(light,x(n)-18,y(n)-19,v*19,'#fff9e4',t*.00083);
      }
    }
    bursts.paint(now);
  }

  function frame(stamp) {
    requestAnimationFrame(frame);
    if(document.hidden || el('dialog').open) {prev=0;return;}
    now+=prev?Math.min(72,stamp-prev):16;prev=stamp;
    if(passage.active()) {
      passage.paint(now);
      dirty=true;return;
    }
    const ambient=(!tv || !animation) && now-lastSky>(tv?100:53);
    if(dirty || wisps.length || (!prefs.gentle && (ambient || now-celebration<1450))) {background(now);lastSky=now;}
    if (dirty || animation || bursts.active() || impulses.length ||
        (!prefs.gentle && (held || (!tv && (selection!==-1 || hint)) || now-lastDraw>=(tv?80:40)))) {
      render();lastDraw=now;
    }
    dirty=false;
    if(animation && now>=animation.start+animation.duration) {
      animation.finish();animation=null;dirty=true;
    }
  }
  requestAnimationFrame(frame);
  return {
    sample,exchange,shatter,drop,present,shuffle,
    fireworks(score,previous,preview=false) {
      return passage.fireworks(score,previous,preview,now,prefs.gentle);
    },
    crossing(level,scene,reveal) {
      board.style.translate='';
      wisps.length=0;impulses.length=0;bursts.clear();
      background(now);render();
      return passage.open(level,scene,now,prefs.gentle,reveal);
    },
    inPassage:passage.active,skip:passage.skip,
    hold(ms) {return animate(ms,[],(dt,t)=>drawIdle(t));},
    focus(sel,key,move) {selection=sel;cursor=key;hint=move;dirty=true;},
    hover(i) {if(hover!==i) {hover=i;dirty=true;}},
    press(i,dx=0,dy=0,to=-1) {
      if(!held) pressTime=now;
      held=i<0?null:{i,dx,dy,to};dirty=true;
    },
    celebrate() {
      if(prefs.gentle) return;
      celebration=now;
      el('level').animate([
        {transform:'scale(1)'},{transform:'scale(1.23)',color:'#fffce4',textShadow:'0 0 .5em #ff9621',offset:.24},
        {transform:'scale(1.1)',offset:.67},{transform:'scale(1)'}
      ],{duration:1320,easing:'ease-out'});
      el('track').animate([{boxShadow:'0 0 24px 4px #ffea9d'},{boxShadow:'0 0 0 #ffea9d00'}],
        {duration:1090,easing:'ease-out'});
    },
    reset() {held=null;reward=null;celebration=-Infinity;bursts.clear();impulses.length=0;wisps.length=0;dirty=true;},
    refresh() {if(!animation) {background(now);render();}},
    redraw() {syncRenderer();dirty=true;}
  };
}
