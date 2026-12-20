function createArt(game, prefs) {
  const {row, col} = Jewels;
  const el = id => document.getElementById(id);
  const grid = el('grid'), fx = el('fx'), sky = el('sky');
  const ctx = grid.getContext('2d'), glow = fx.getContext('2d'), air = sky.getContext('2d');
  const colours = ['#ff66ae','#50ff87','#ffda49','#ff503c','#df7cff','#5eaaff','#5afaff','#ff992e','#ffecff'];
  const cx = i => col(i)*100 + 50, cy = i => row(i)*100 + 50;
  const ease = t => (1 - Math.cos(t * Math.PI)) / 2;
  const clamp = t => Math.max(0, Math.min(1,t));
  const tau = Math.PI * 2;
  const atlas = el('atlas');
  // Each crop includes its glint. Compensate for the perceived weight of
  // each cut so a square and a teardrop sit comfortably in the same cell.
  const crops = [
    [5,6,421,398,82,78], [437,14,382,384,72,72], [855,9,369,396,75,80],
    [0,423,429,385,89,80], [451,408,339,419,69,85], [839,417,402,402,78,78],
    [16,828,395,419,84,88], [416,846,411,379,86,80], [827,830,415,416,83,83]
  ];
  const sprites = crops.map(([sx,sy,sw,sh,w,h]) => {
    const image = document.createElement('canvas');
    image.width = image.height = 240;
    const c = image.getContext('2d');
    c.scale(2.4,2.4);
    c.imageSmoothingQuality = 'high';
    c.shadowColor = '#020113ed';
    c.shadowOffsetY = 8;
    c.shadowBlur = 11;
    c.drawImage(atlas,sx,sy,sw,sh,(100-w)/2,(100-h)/2,w,h);
    return image;
  });
  function star(c,x,y,r,colour,angle=0) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    c.beginPath();
    for (let i=0;i<8;i++) {
      const a = i*tau/8, d = i%2 ? r*.19 : r;
      c.lineTo(Math.cos(a)*d,Math.sin(a)*d);
    }
    c.closePath();
    c.fillStyle = colour;
    c.fill();
    c.restore();
  }
  function disc(c,x,y,r,colour) {
    c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle=colour; c.fill();
  }
  function haze(c,x,y,r,colour) {
    const light = c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,colour);
    light.addColorStop(1,colour.slice(0,7)+'00');
    c.fillStyle=light;
    c.fillRect(x-r,y-r,r*2,r*2);
  }
  const reflection=document.createElement('canvas');
  reflection.width=reflection.height=240;
  const glass=reflection.getContext('2d');
  function polished(sprite,t) {
    const x=(t%2400)*.44-130;
    if (x>380) return sprite;
    glass.clearRect(0,0,240,240);
    glass.globalCompositeOperation='source-over';
    glass.drawImage(sprite,0,0);
    const light=glass.createLinearGradient(x-46,95,x+46,145);
    light.addColorStop(0,'#ffffff00');
    light.addColorStop(.4,'#ffffff24');
    light.addColorStop(.6,'#ffffff82');
    light.addColorStop(.68,'#ffffff19');
    light.addColorStop(1,'#ffffff00');
    glass.globalCompositeOperation='source-atop';
    glass.fillStyle=light;
    glass.fillRect(0,0,240,240);
    return reflection;
  }
  function drawGem(c,g,x,y,scale=1,t=0,shine=false) {
    if (scale <= 0) return;
    const {colour, power} = g;
    c.save();
    c.translate(x,y);
    c.scale(scale,scale);
    if (power) {
      c.shadowBlur=14;
      c.shadowColor=colours[colour];
      haze(c,0,0,60,colours[colour]+'e0');
    }
    const sprite=sprites[colour];
    c.drawImage(shine && !prefs.gentle ? polished(sprite,t) : sprite,-50,-50,100,100);
    if (power) {
      c.strokeStyle='#fffad6';
      c.fillStyle='#fff';
      c.shadowColor='#fff';
      c.shadowBlur=6;
      if (power==='row' || power==='column') {
        if (power==='column') c.rotate(Math.PI/2);
        for (let dir=0;dir<2;dir++) {
          c.rotate(Math.PI);
          c.beginPath();
          c.moveTo(48,0); c.lineTo(30,9); c.lineTo(33,2.5);
          c.lineTo(-1,2.5); c.lineTo(-1,-2.5); c.lineTo(33,-2.5); c.lineTo(30,-9);
          c.closePath(); c.fill();
        }
      } else {
        c.lineWidth = 2;
        c.beginPath(); c.arc(0,0,42,0,tau); c.stroke();
        if (power==='nova') {
          star(c,0,0,25,'#fffed7');
          star(c,0,0,16,'#fff',Math.PI/4);
        }
        for (let k=0;k<4;k++) {
          const a = t*.001+k*tau/4;
          star(c,42*Math.cos(a),42*Math.sin(a),9,'#fff');
        }
      }
    }
    c.restore();
  }

  function sample(canvas,colour,power='') {
    const c = canvas.getContext('2d');
    c.clearRect(0,0,canvas.width,canvas.height);
    c.save(); c.scale(canvas.width/100,canvas.width/100);
    drawGem(c,{colour,power},50,50); c.restore();
  }
  sample(el('heart'),0);
  document.querySelectorAll('#guide canvas').forEach((c,i)=>sample(c,[5,0,8][i],['row','nova','prism'][i]));

  let skyW,skyH, ratio, dirty=true;
  function resize() {
    ratio = Math.min(2.5,devicePixelRatio || 1);
    for (const canvas of [grid,fx]) {
      const w = canvas.getBoundingClientRect().width;
      canvas.width = canvas.height = Math.round(w*ratio);
      const s = canvas.width/800;
      if (canvas===grid) ctx.setTransform(s,0,0,s,0,0);
      else {
        const offset = canvas.width*.0655;
        glow.setTransform(s*.869,0,0,s*.869,offset,offset);
      }
    }
    skyW=sky.clientWidth; skyH=sky.clientHeight;
    sky.width=skyW*ratio; sky.height=skyH*ratio;
    air.setTransform(ratio,0,0,ratio,0,0);
    dirty=true;
  }
  resize();
  new ResizeObserver(resize).observe(grid);
  addEventListener('resize',resize);
  const motes = Array.from({length:64},(_,i)=>({
    x:Math.random(), y:Math.random(), r:.5+Math.random()*1.5, phase:i*3.43, speed:1+Math.random()*2
  }));
  function background(t) {
    air.clearRect(0,0,skyW,skyH);
    if (prefs.gentle) return;
    for (const m of motes) {
      const x=m.x*skyW+Math.sin(m.phase+t*.00032)*14;
      const y=(m.y*skyH-t*.0025*m.speed%skyH+skyH)%skyH;
      air.globalAlpha=.12+.79*Math.pow(.5+.5*Math.cos(m.phase+t*.0012),2);
      haze(air,x,y,m.r*6,'#ffbe5f99');
      disc(air,x,y,m.r,'#fff4ac');
    }
  }
  function highlight(i, colour, width, fill) {
    ctx.save();
    ctx.beginPath(); ctx.roundRect(cx(i)-46,cy(i)-46,92,92,14);
    ctx.fillStyle=fill;
    ctx.fill();
    ctx.strokeStyle=colour;
    ctx.lineWidth=width;
    ctx.shadowColor=colour; ctx.shadowBlur=10;
    ctx.stroke();
    ctx.restore();
  }
  let selection=-1, cursor=-1, hover=-1, hint=null, animation=null;
  let time=0, previous=0, lastSky=-100, lastDraw=-100;
  const bursts=[];
  function render(t) {
    ctx.clearRect(0,0,800,800);
    const pulse = prefs.gentle ? .7 : Math.sin(t*.006);
    if (hover>=0 && !animation) highlight(hover,'#ffefb785',2,'#ffeedd15');
    if (cursor>=0 && !animation) highlight(cursor,'#fff',2,'#fff2');
    if (selection>=0) highlight(selection,'#ffe288',4,'#ffd27c3b');
    if (hint) {
      for (const i of [hint.a,hint.b]) highlight(i,'#ffdf71',4+pulse,'#ffda504d');
    }
    for (let i=0;i<64;i++) {
      if (animation?.skip?.has(i)) continue;
      const scale = selection===i ? 1.09+.02*pulse : 1;
      drawGem(ctx,game.board[i],cx(i),cy(i),scale,t,selection===i || hint?.a===i || hint?.b===i);
    }
    if (hint) {
      const x=(cx(hint.a)+cx(hint.b))/2, y=(cy(hint.a)+cy(hint.b))/2;
      ctx.save(); ctx.translate(x,y);
      if (col(hint.a)===col(hint.b)) ctx.rotate(Math.PI/2);
      ctx.shadowColor='#5c3000'; ctx.shadowBlur=5; ctx.strokeStyle='#fffbe0';
      ctx.lineWidth=6; ctx.lineCap='round'; ctx.lineJoin='round';
      ctx.beginPath();
      ctx.moveTo(-19,0);ctx.lineTo(19,0);ctx.moveTo(10,-9);ctx.lineTo(19,0);ctx.lineTo(10,9);
      ctx.moveTo(-10,-9);ctx.lineTo(-19,0);ctx.lineTo(-10,9);ctx.stroke(); ctx.restore();
    }
    if (animation) animation.draw(clamp((time-animation.start)/animation.duration));
  }
  function animate(duration,skip,draw) {
    return new Promise(finish => {
      animation={start:time,duration,skip,draw,finish};
    });
  }
  function exchange(a,b,back=false) {
    return animate(prefs.gentle?68:back?170:205,new Set([a,b]),p=>{
      const k=ease(p), dx=(cx(b)-cx(a))*k,dy=(cy(b)-cy(a))*k;
      const arc=prefs.gentle?0:Math.sin(p*Math.PI)*.16;
      drawGem(ctx,game.board[b],cx(b)-dx,cy(b)-dy,1-arc);
      drawGem(ctx,game.board[a],cx(a)+dx,cy(a)+dy,1+arc);
    });
  }
  function shatter(result,points,chain) {
    const shards=[];
    const cells = [...result.hit];
    const mid = cells.reduce((v,i)=>[v[0]+cx(i)/cells.length,v[1]+cy(i)/cells.length],[0,0]);
    for (const i of cells) {
      for (let n=0;n<(cells.length>22?6:14);n++) {
        const a=(n+Math.random())*2.4, r=30+Math.random()*86;
        shards.push({ x:cx(i),y:cy(i),dx:Math.cos(a)*r,dy:Math.sin(a)*r-54,
          colour:colours[game.board[i].colour], spin:a, r:2+Math.random()*9, star:n%3===0 });
      }
    }
    bursts.push({start:time,shards,mid,points,chain,effects:result.effects});
    return animate(prefs.gentle?115:result.effects.length?430:280,result.hit,p=>{
      for (const i of cells) {
        const x=cx(i), y=cy(i);
        if (prefs.gentle) {
          ctx.globalAlpha=1-p;
          drawGem(ctx,game.board[i],x,y);
          ctx.globalAlpha=1;
        } else {
          drawGem(ctx,game.board[i],x,y,p<.26 ? 1+.21*p/.26 : 1.21*(1-clamp((p-.26)/.51)));
          haze(ctx,x,y,61*Math.sin(p*Math.PI),'#fffbdbbd');
        }
        if (result.born.has(i)) drawGem(ctx,result.born.get(i),x,y,clamp((p-.52)/.48));
      }
    });
  }
  function drop(fall) {
    const moving=new Set();
    fall.forEach((d,i)=>{if(d) moving.add(i);});
    const ms = i => 145+Math.sqrt(fall[i])*101 + (col(i)%3)*16;
    const duration = prefs.gentle?100:Math.max(...[...moving].map(ms))+126;
    return animate(duration,moving,p=>{
      for (const i of moving) {
        const dt = p*duration-ms(i);
        const bounce = dt<=0?0:Math.sin(clamp(dt/126)*Math.PI)*Math.min(13,5+fall[i]*2.5);
        const offset = prefs.gentle ? 9*(1-p) : dt<0 ? fall[i]*100*(1-(1+dt/ms(i))**2) : bounce;
        drawGem(ctx,game.board[i],cx(i),cy(i)-offset);
      }
    });
  }
  function shuffle(next) {
    return animate(prefs.gentle?180:680,new Set(next.keys()),p=>{
      const k=Math.abs(Math.cos(Math.PI*p));
      for (let i=0;i<64;i++) {
        drawGem(ctx,(p<.5?game.board:next)[i],cx(i),cy(i),k);
      }
    });
  }

  function beams({source,power,targets},p) {
    const x=cx(source),y=cy(source);
    glow.save();
    glow.globalAlpha=Math.sin(p*Math.PI);
    glow.strokeStyle='#fffedf'; glow.shadowColor='#ff97fb'; glow.shadowBlur=13;
    glow.lineWidth=power==='prism'?3:9;
    glow.beginPath();
    if(power==='nova') {
      glow.arc(x,y,235*Math.sqrt(p),0,tau);
    } else if (power==='prism') {
      for (const i of targets) {
        glow.moveTo(x,y);
        glow.lineTo(x+(cx(i)-x)*clamp(p*3),y+(cy(i)-y)*clamp(p*3));
      }
    } else {
      if (power==='row') {glow.moveTo(0,y); glow.lineTo(800,y);}
      else {glow.moveTo(x,0); glow.lineTo(x,800);}
    }
    glow.stroke(); glow.restore();
  }
  function effects(t) {
    glow.clearRect(-70,-70,940,940);
    if (!animation && !prefs.gentle) {
      for (let k=0;k<3;k++) {
        const cycle=(t+k*1141)/2570;
        const i=(Math.floor(cycle)*17+13+k*23)%64;
        const strength=Math.sin(clamp((cycle%1)*3.2)*Math.PI);
        if(strength<=.01) continue;
        const x=cx(i)-18, y=cy(i)-21;
        haze(glow,x,y,22*strength,'#fffabda0');
        star(glow,x,y,20*strength,'#fff',t*.0008);
      }
    }
    for (let n=bursts.length-1;n>=0;n--) {
      const burst=bursts[n], ms=time-burst.start, p=clamp(ms/820);
      if (p>=1) { bursts.splice(n,1); continue; }
      if (!prefs.gentle) {
        for (const e of burst.effects) if(ms<490) beams(e,ms/490);
        const u=clamp((ms-60)/650), v=1-(1-u)**2;
        for (const s of burst.shards) {
          const x=s.x+s.dx*v, y=s.y+s.dy*v+122*u*u;
          const r=s.r*Math.sin(Math.PI*Math.sqrt(u));
          if (r<.3) continue;
          glow.save();
          glow.globalAlpha=1-u*u;
          if (s.star) star(glow,x,y,r*1.45,'#fff7c8',s.spin+u*3);
          else {
            glow.translate(x,y); glow.rotate(s.spin+u*6);
            glow.beginPath(); glow.moveTo(-r,-r*.45);glow.lineTo(r,0);glow.lineTo(0,r*1.25);
            glow.closePath();glow.fillStyle=s.colour;glow.fill();
            glow.strokeStyle='#fff9'; glow.lineWidth=1.1;glow.stroke();
          }
          glow.restore();
        }
      }
      glow.save();
      glow.textAlign='center'; glow.font='bold 40px Georgia, serif';
      glow.globalAlpha=clamp(p*6)*clamp((1-p)*4);
      glow.fillStyle='#fff8cb';glow.lineWidth=7;glow.lineJoin='round';glow.strokeStyle='#311442';
      glow.shadowBlur=10;glow.shadowColor='#7d328d';
      const text=(burst.chain>1?'×'+burst.chain+'   ':'')+'+'+burst.points.toLocaleString('en-GB');
      const x=Math.max(108,Math.min(692,burst.mid[0])),y=Math.max(26,burst.mid[1]+10-(prefs.gentle?0:p*81));
      glow.strokeText(text,x,y);glow.fillText(text,x,y);
      glow.restore();
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || el('dialog').open) {previous=0;return;}
    time+=previous?Math.min(now-previous,65):16;
    previous=now;
    const t=prefs.gentle?0:time;
    if (dirty || (!prefs.gentle && time-lastSky>=50)) {background(t);lastSky=time;}
    if (dirty || animation || (!prefs.gentle && (selection>=0 || hint || time-lastDraw>=66))) {
      render(t); lastDraw=time;
    }
    if (dirty || bursts.length || (!prefs.gentle && (animation || time-lastDraw<17))) effects(t);
    dirty=false;
    if (animation && time>=animation.start+animation.duration) {
      animation.finish(); animation=null; dirty=true;
    }
  }
  requestAnimationFrame(frame);
  function focus(selected,keyboard,move) {
    selection=selected; cursor=keyboard; hint=move; dirty=true;
  }
  return {sample,focus,exchange,shatter,drop,shuffle,
    hover(i) {if (hover!==i) {hover=i;dirty=true;}},
    redraw() {dirty=true;}
  };
}
