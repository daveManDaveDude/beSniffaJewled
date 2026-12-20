// Travel is in the same board units as Motion.transit. Rays split at the
// charge and die outside the board. Each ember follows its own short arc.
function createPyro(c) {
  const {tau,unit,out,sin,cos,glow,spark,star,streak,flare,ring}=Light;
  function fire(e,ms) {
    const thin=e.thin;
    const t=ms/(thin?465:790);
    if(t<0 || t>=1) return;
    const r=e.radius*100;
    const reach=ms*100/88;
    const front=Math.min(reach,r+29+Math.max(0,reach-r-29)*.112);
    const fade=1-unit((reach-r)/221);
    c.save();c.translate(e.X,e.Y);
    c.globalAlpha=thin?.63:1;
    glow(c,0,0,85+front*1.28,'#fd3611',.91*(1-t)**2);
    if(fade>0){
      ring(c,0,0,front,'#ff3506',38,.38*fade);
      ring(c,0,0,front,'#ffc415',11,.55*fade);
      ring(c,0,0,front,'#fff3a6',3,fade);
      for(let k=0;k<(thin?17:47);k++) {
        const a=k*2.4+sin(k)*t*.48;
        const w=.061+.086*cos(k*32.1)**2;
        const h=front*(.77+.37*cos(7.21*k+ms*.014)**2);
        c.save();c.rotate(a);
        const billow=20*sin(3.88*k+ms*.031);
        c.globalAlpha=fade*(thin?.52:.81);
        glow(c,h,0,thin?28:51,'#ff4308',.67,27);
        c.fillStyle=k%3===0?'#ff9127a6':'#ff300c80';
        c.beginPath();c.moveTo(h*.5,-h*w);
        c.quadraticCurveTo(h,-h*w+billow,h*1.19,billow);
        c.quadraticCurveTo(h*.89,billow*.58,h*.72,h*w);
        c.lineTo(h*.51,0);c.fill();
        streak(c,h*.72,0,h*.97,billow*.7,2.8,'#ffef7c',.65);
        c.restore();
      }
    }
    for(let k=0;k<(thin?9:59);k++){
      const u=unit(t*(1+.32*cos(k*1.24)));
      const a=k*2.4, d=(42+r*(.66+.91*sin(3.32*k)**2))*out(u);
      const X=d*cos(a),Y=d*sin(a)-u*(65+82*sin(k*5.2)**2)-u*u*41;
      const size=(1.4+sin(k*13.78)**2*3.6)*(1-u);
      if(size<=.05) continue;
      streak(c,X,Y,X-14*cos(a)*(1-u),Y-12*sin(a)*(1-u)+u*17,size,'#ff751a',1-u);
      glow(c,X,Y,size*3.71,'#ff520d',1-u);
      star(c,X,Y,size,'#ffe78e',a+u*5,4,.43);
    }
    flare(c,0,0,(thin?92:197)*(1-t),'#ff9f24',(1-t)**4);
    c.restore();
  }
  function ray(length,lengthMax,age,seed,solar,thin) {
    const alive=1-unit((length-lengthMax)/390);
    if(!alive || length<.01) return;
    const reach=Math.min(length,lengthMax);
    const tail=Math.max(0,length-680);
    if(tail>=reach) return;
    c.save();
    const hue=solar?(thin?'#ff781b':'#ffbc25'):'#099bff';
    const edge=solar?'#ff70ae':'#76faff';
    const alpha=alive*(thin?.68:1);
    c.globalAlpha=alpha;
    for(const [w,a] of [[84,.088],[43,.16],[20,.47]]) streak(c,tail,0,reach,0,w*(thin?.57:1),hue,a);
    streak(c,tail,0,reach,0,thin?2:5,'#fffcec',.89);
    const pulse=age*.051;
    for(let k=0;k<(thin?1:3);k++) {
      const n=Math.max(1,Math.ceil((reach-tail)/15));
      c.beginPath();c.moveTo(tail,0);
      for(let f=1;f<=n;f++) {
        const x=tail+(reach-tail)*f/n;
        const off=sin(seed+f*43.1+k*5.74+pulse)+.61*cos(f*3.71+pulse*2.3+k*4);
        const y=f===n?0:(solar?6:11)*off*(1+.41*k);
        c.lineTo(x,y);
        if(!thin && k===1 && f%5===1 && f<n-2) {
          c.lineTo(x+9,y*1.6);c.lineTo(x+19,y*1.3);c.lineTo(x+39,y*2.4);c.moveTo(x,y);
        }
      }
      for(const [lineWidth,colour,a] of [[8,edge,.31],[3,edge,.93],[1.6,'#ffffff',1]]) {
        c.strokeStyle=colour;c.lineWidth=lineWidth;c.globalAlpha=alpha*a;c.stroke();
      }
    }
    c.globalAlpha=alpha;
    flare(c,reach,0,thin?62:119,edge,alive);
    glow(c,reach,0,thin?44:83,edge,.81);
    if(!thin && length>lengthMax) {
      for(let k=0;k<17;k++) {
        const d=(1-alive)*127,phi=k*2.4;
        spark(c,reach+d*cos(phi),d*sin(phi),6*alive,edge,phi);
      }
    }
    c.restore();
  }
  function bolts(e,ms) {
    if(ms<0 || ms>660) return;
    const solar=e.power==='supernova';
    const r=100*ms/(solar?52:46);
    const u=unit(ms/(solar?620:440));
    for(const l of e.lines) {
      const across=l.axis==='row';
      const lane=100*l.index+50;
      const origin=across?e.X:e.Y;
      const offset=lane-(across?e.Y:e.X);
      const length=Math.sqrt(Math.max(0,r*r-offset*offset));
      c.save();
      if(across) c.translate(origin,lane);
      else {c.translate(lane,origin);c.rotate(Math.PI*.5);}
      for(let side=0;side<=1;side++) {
        if(side) c.scale(-1,1);
        ray(length,(side?origin:800-origin)+26,ms,side*7+lane,solar,e.thin || !!offset);
      }
      c.restore();
    }
    c.save();c.translate(e.X,e.Y);
    if(solar && !e.thin) {
      c.globalAlpha=(1-u)**1.4;
      for(let k=0;k<3;k++) {
        const h=k===0?'#ffd531':k===1?'#f651ea':'#ff8021',radius=(368-k*59)*out(u);
        ring(c,0,0,radius,h,24,.23);ring(c,0,0,radius,'#fffbd7',2.3,.86);
        for(let i=0;i<18;i++) {
          const a=tau*i/18+(k-1)*u*3;
          const b=a-.3;
          ring(c,0,0,radius,h,4,.91,b,.24);
          spark(c,cos(a)*radius,sin(a)*radius,10,h,a);
        }
      }
      glow(c,0,0,288,'#fd6c2c',1-u);
    }
    if(!e.thin && u<1) {
      c.globalAlpha=(1-u)**1.8;
      const size=solar?285:179;
      star(c,0,0,size*out(u*2.1),solar?'#ffb12b85':'#64c4ff85',u,8,.23);
      flare(c,0,0,size*(1-u),solar?'#ffd553':'#93ddff');
    }
    c.restore();
  }
  return {fire,bolts};
}
