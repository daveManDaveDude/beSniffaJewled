// Special effects follow the same time-of-impact curves as the game rules.
function createBursts(c,prefs,tv=false) {
  const {palette,rainbow,x,y,tau,unit,out,sin,cos,texture,glow,star,spark,flare,ring,streak}=Light;
  const waves=[];
  let pyro=createPyro(c);
  function setContext(next) {
    if(next===c) return;
    c=next;
    pyro=createPyro(c);
  }
  const chips=palette.map(colour=>texture(80,k=>{
    // A translucent tetrahedron with three differently lit planes.
    const face=(points,fill)=>{
      k.fillStyle=fill;k.beginPath();
      for(const [x,y] of points) k.lineTo(x,y);
      k.closePath();k.fill();
    };
    const a=[3,11],b=[73,1],d=[46,77],tip=[34,29];
    face([a,b,d],colour);
    face([a,tip,d],'#170d4166');
    face([a,b,tip],'#ffffffbe');
    face([b,d,tip],'#ffffff26');
    streak(k,...tip,...b,3,'#ffffff');
    streak(k,...a,...tip,3,'#ffffff');
    streak(k,...b,...d,2,'#fff1b4');
  }));

  function debris(cell,amount) {
    const parts=[];
    for(let i=0;i<amount;i++) {
      const a=(i+Math.random()*.8)*tau/amount;
      const chip=i%3===0, range=(chip?62:95)+Math.random()*(chip?104:142);
      parts.push({
        dx:cos(a)*range,dy:sin(a)*range-(chip?85:19),life:chip?410+Math.random()*350:240+Math.random()*330,
        colour:cell.power==='prism'?i%7:cell.colour,
        spin:(Math.random()-.5)*14, a, size:chip?10+Math.random()*14:1+Math.random()*3.2,
        chip, star:i%4===1
      });
    }
    return parts;
  }

  function launch(plan,points,now) {
    const many=plan.breaks.length>16;
    const n=tv?Math.max(2,Math.min(9,Math.floor(64/plan.breaks.length))):many?11:22;
    const cells=plan.breaks.map(b=>({...b,X:x(b.i),Y:y(b.i),parts:prefs.gentle?[]:debris(b,n)}));
    const mid=cells.reduce((r,b)=>({x:r.x+b.X/cells.length,y:r.y+b.Y/cells.length}),{x:0,y:0});
    const blasts=plan.blasts.map((e,i)=>({
      ...e,X:x(e.source),Y:y(e.source),thin:tv || e.copied || i>=3,
      bolts:e.power==='prism' && !e.aurora ? e.targets.filter(j=>j!==e.source).map((j,k)=>{
        const dx=x(j)-x(e.source),dy=y(j)-y(e.source);
        const len=Math.hypot(dx,dy);
        const stops=tv?Math.round(4+len/58):Math.round(7+len/29);
        const bend=(k%2?-1:1)*Math.min(58,len*.14);
        const path=[];
        for (let n=0;n<=stops;n++) {
          const u=n/stops;
          const offset=sin(Math.PI*u)*(bend+(Math.random()-.5)*26);
          path.push([u*dx-offset*dy/len,u*dy+offset*dx/len]);
        }
        return {path,colour:rainbow[k%7],end:e.arrivals[e.targets.indexOf(j)]};
      }) : []
    }));
    const loudest=blasts.reduce((t,e)=>Math.max(t,e.time),0);
    const scoreAt=plan.blasts.length?Math.max(loudest+62,plan.end*.74):plan.end;
    waves.push({start:now,plan,cells,mid,blasts,scoreAt,points,
      until:now+Math.max(plan.end+830,loudest+940,scoreAt+864)});
  }
  function fragments(cell,ms,thin) {
    const X=cell.X,Y=cell.Y;
    if (ms<0 || ms>760) return;
    const hue=palette[cell.colour];
    if (ms<245) {
      const u=ms/245;
      const z=1-u;
      glow(c,X,Y,86+26*u,hue,z*(thin?.52:.86));
      if(!thin) {
        const r=18+out(u)*48;
        const a=cell.i*.97+u;
        ring(c,X,Y,r,hue,z*8,z*z*.31,a,2.5);
        ring(c,X,Y,r,'#fff8e7',z*2,z*z*.75,a,1.4);
        ring(c,X,Y,r*.88,hue,z*4,z*z*.54,a+Math.PI,2);
      }
      if(ms<134) flare(c,X,Y,(thin?46:71)*(1-u*.6),hue,1-ms/134);
    }
    for(const p of cell.parts) {
      const u=ms/p.life;
      if(u>=1) continue;
      const d=1-(1-u)**2;
      const ax=X+p.dx*d,ay=Y+p.dy*d+(p.chip?186:43)*u*u;
      const alpha=unit((1-u)*2.1);
      const size=p.size*(1-u*.82);
      c.globalAlpha=alpha;
      if(p.chip) {
        if(u<.57) glow(c,ax,ay,size*1.85,palette[p.colour],.51-u*.81);
        c.save();
        c.translate(ax,ay);c.rotate(p.a+p.spin*u);
        const width=size*(.25+Math.abs(cos(u*p.spin))*.75);
        c.drawImage(chips[p.colour],-width*.5,-size*.55,width,size*1.1);
        if (sin(p.spin*u)>.88) star(c,0,-size*.4,size*.57,'#fffef3');
        c.restore();
      } else if(p.star) {
        spark(c,ax,ay,size*2.64,palette[p.colour],p.spin*u);
      } else {
        const bx=ax-p.dx*.178*(1-u),by=ay-p.dy*.178*(1-u);
        streak(c,bx,by,ax,ay,size*1.75,hue,.62);
        streak(c,bx,by,ax,ay,size*.56,'#fffdce');
        glow(c,ax,ay,3.1*size,hue,.76);
      }
    }
    c.globalAlpha=1;
  }

  function charge(e,ms) {
    const p=unit((ms-e.start)/(e.time-e.start));
    if(!p || p>=1) return;
    const colour=({flame:'#ff5306',nova:'#ff794f',prism:'#ca84ff',supernova:'#ffad0f'})[e.power] || '#38caff';
    const r=36+(1-p)*(e.thin?51:106);
    glow(c,e.X,e.Y,83,colour,p);
    ring(c,e.X,e.Y,r,colour,5,p*.54);
    ring(c,e.X,e.Y,r-3,'#fff8c6',1.6,p);
    for(let i=0;i<(e.thin?4:11);i++) {
      const a=i*2.4+p*.67;
      const length=11+15*sin(i*65)**2;
      streak(c,e.X+cos(a)*r,e.Y+sin(a)*r,e.X+cos(a)*(r+length),e.Y+sin(a)*(r+length),
        2.4,colour,p);
    }
    flare(c,e.X,e.Y,62*p,colour,p*.73);
  }

  function comet(e,ms) {
    if(ms<0 || ms>552) return;
    const r=ms*100/42;
    for(const l of e.lines) {
      const horizontal=l.axis==='row';
      const start=horizontal?e.X:e.Y;
      const lane=l.index*100+50;
      const length=horizontal?e.Y:e.X;
      const thin=e.thin || lane!==length;
      const colour=thin?'#9080ff':horizontal?'#44dcff':'#57c6ff';
      c.save();
      if(horizontal) c.translate(start,lane);
      else {c.translate(lane,start);c.rotate(Math.PI/2);}
      for (const dir of [1,-1]) {
        c.save();c.scale(dir,1);
        const bound=(dir===1?800-start:start)+22;
        const head=Math.min(r,bound);
        const tail=Math.max(0,r-518);
        const alive=1-unit((r-bound)/457);
        if(alive>0) {
          c.globalAlpha=alive*(thin?.74:1);
          const thick=(thin?.65:1)*alive;
          const drift=sin(ms*.025);
          // A pair of incandescent lances with braided plasma trails.
          for (const [width,shade,a] of [[69,colour,.092],[36,colour,.23],[15,colour,.61],[5,'#fffef6',.94]]) {
            streak(c,tail,0,head,0,width*thick,shade,a);
          }
          for (let n=0;n<3;n++) {
            const h=(n-1)*21;
            c.strokeStyle=n===0?'#f48bff':n===1?'#fffad7':'#67faff';c.lineWidth=2*thick;
            c.beginPath();c.moveTo(tail,0);
            c.bezierCurveTo(head*.52,h*drift*3,head*.85,-h*2,head,0);
            c.stroke();
          }
          glow(c,(head+tail)*.5,0,(head-tail)*.76,colour,.7,45);
          glow(c,head,0,125,colour,.95,52);
          flare(c,head,0,thin?53:82,'#aaffff');
          if(!thin) {
            for(let j=1;j<=13;j++){
              const sx=head-j*19%177,sy=sin(j*1.74+ms*.01)*22;
              if(sx>0) streak(c,sx-12,sy,sx+8,sy,1.68,j%2?'#ffdb84':'#c7f7ff',.85);
            }
            if(r>bound) {
              const t=unit((r-bound)/390);
              for(let i=0;i<19;i++){
                const angle=sin(i*2.01)*1.42;
                const d=(30+sin(i*4.3)**2*108)*out(t);
                const ax=bound+d*cos(angle),ay=d*sin(angle);
                streak(c,ax,ay,ax+cos(angle)*(1-t)*22,ay+sin(angle)*(1-t)*22,
                  1+2*(1-t),i%2?'#ffc05b':'#fff9e7',1-t);
                if(i%4===0) spark(c,ax,ay,8*(1-t),'#ffba54',angle);
              }
            }
          }
        }
        c.restore();
      }
      c.restore();
    }
  }

  // A rippling wavefront. Coherent harmonics keep the moving edges fluid,
  // and changing the phase exposes a second, cooler edge behind the heat.
  function corona(radius,age,alpha,aurora) {
    if(alpha<.02 || radius<8) return;
    c.save();
    const sides=aurora?14:7;
    const detail=Math.max(6,Math.round(radius*1.13/sides));
    for(let k=0;k<sides;k++) {
      const a=k*tau/sides;
      const colour=aurora?rainbow[k%7]:k%2?'#ff537b':'#ff951b';
      c.beginPath();
      for(let j=0;j<=detail;j++) {
        const b=a+tau*j/(detail*sides);
        const offset=sin(8*b+age*7)+.46*sin(b*23-age*12)+.22*sin(71*b+age*13);
        const d=radius+Math.min(radius*.15,17)*offset;
        c.lineTo(d*cos(b),d*sin(b));
      }
      for(const [w,f] of [[29,.109],[14,.18],[5,.48],[1.5,.85]]) {
        c.globalAlpha=alpha*f;
        c.lineWidth=w;c.strokeStyle=w<2?'#fff6da':colour;c.stroke();
      }
      const hue=aurora?rainbow[(k+2)%7]:'#ff9536';
      const r=radius*.94;
      glow(c,r*cos(a),r*sin(a),89,hue,.74);
    }
    c.restore();
  }

  function nova(e,ms) {
    const aurora=e.aurora;
    const life=aurora?850:e.thin?411:620;
    if(ms<0 || ms>=life) return;
    const u=ms/life,z=1-u;
    const r=ms*100/(aurora?51:61);
    const R=aurora?864:e.radius*100+82;
    const reach=Math.min(r,R+Math.max(0,r-R)*.137);
    const alpha=unit(1-(r-R)/320)*z**.52*(e.thin?.58:1);
    const colour=aurora?'#75d6ff':'#ff6c35';
    c.save();c.translate(e.X,e.Y);
    glow(c,0,0,Math.min(426,104+reach),colour,z*z*(e.thin?.6:1));
    if(!e.thin){
      for(let i=0;i<24;i++){
        const a=i*tau/24+.071*sin(i*1.21)+u*.21;
        const d=reach*(.77+.36*sin(i*3.5)**2);
        const w=(i%3===0?.085:.023)*z;
        const l=d*unit(u*3.2);
        c.fillStyle=aurora?rainbow[i%7]:i%2?'#ffbc43':'#ff54a0';
        c.globalAlpha=z*z*.35;
        c.beginPath();c.moveTo(cos(a-w)*l,sin(a-w)*l);
        c.lineTo(cos(a)*d,sin(a)*d);
        c.lineTo(cos(a+w)*l,sin(a+w)*l);
        c.closePath();c.fill();
      }
    }
    if(!e.thin) {
      corona(reach,u,alpha,aurora);
      if(aurora) corona(reach*.78,u+.5,alpha*.72,true);
    }
    c.globalAlpha=alpha;
    ring(c,0,0,reach,colour,61,.1);
    ring(c,0,0,reach,colour,24,.16);
    ring(c,0,0,reach,'#ffbf93',8,.31);
    ring(c,0,0,reach,'#fffeda',2.7,.84);
    ring(c,0,0,reach*.73,'#fff5c2',1.6,.45);
    const sweeps=e.thin?7:21;
    for(let i=0;i<sweeps;i++) {
      const a=i*tau/sweeps+u*(i%2===0?1:-1)*1.75;
      const rr=reach*(.985+.065*sin(i*1.74+u*22));
      const hue=aurora?rainbow[i%7]:i%2?'#ff86db':'#ffe688';
      ring(c,0,0,rr,hue,3.12,.9,a,.27+sin(i)**2*.16);
      spark(c,cos(a)*rr,sin(a)*rr,4+10*sin(i*2.1)**2,hue,a);
    }
    c.globalAlpha=z;
    flare(c,0,0,(e.thin?93:222)*z,colour,z**2);
    c.restore();
  }

  function prism(e,elapsed) {
    const ms=elapsed-e.time;
    if (ms<0) return;
    c.save();c.translate(e.X,e.Y);
    const a=1-unit(ms/458);
    for (const bolt of e.bolts) {
      const {path,colour,end}=bolt;
      const f=unit(ms/(end-e.time));
      const fade=1-unit((elapsed-end)/163);
      if(!fade) continue;
      const head=Math.min(path.length-1,Math.round(f*(path.length-1)));
      c.globalAlpha=fade;
      c.beginPath(); c.moveTo(0,0);
      for(let i=1;i<=head;i++) {
        const [px,py]=path[i],j=i===path.length-1?0:sin(i*1.46+ms*.063)*4;
        c.lineTo(px+j,py-j*.9);
      }
      const strokes=tv?[[11,colour,.62],[2.25,'#fffdf8',1]]:[[24,colour,.12],[11,colour,.42],[5,colour,.87],[2.25,'#fffdf8',1]];
      for (const [width,shade,alpha] of strokes) {
        c.globalAlpha=alpha*fade;
        c.strokeStyle=shade;c.lineWidth=width;c.stroke();
      }
      const [tx,ty]=path[head];
      if (f<1) spark(c,tx,ty,13,colour,ms*.008);
      const target=path[path.length-1];
      ring(c,target[0],target[1],41+sin(f*Math.PI)*13,colour,2.6,.79,f*tau,4.6);
      glow(c,target[0],target[1],67,colour,.45);
    }
    if (a>0) {
      c.globalAlpha=a;
      for(let i=0;i<7;i++){
        const angle=ms*.009+i*tau/7;
        const r=35+out(ms/320)*58;
        ring(c,0,0,r,rainbow[i],9,.7,angle,.9);
        glow(c,cos(angle)*r,sin(angle)*r,61,rainbow[i],.88);
      }
      flare(c,0,0,151,'#ae83ff',a);
    }
    c.restore();
  }
  function forge(wave,ms) {
    const t=(ms-wave.plan.birth);
    if(t< -235 || t>479) return;
    for(const source of wave.cells) {
      if (!source.born) continue;
      const X=source.X,Y=source.Y,colour=source.born.colour;
      const light=palette[colour];
      if (t<0) {
        for(const b of wave.cells) {
          if(source.colour!==b.colour || b===source || ms<b.time) continue;
          const k=unit((ms-b.time)/(wave.plan.birth-b.time));
          const d=k*k;
          const tx=b.X+(X-b.X)*d,ty=b.Y+(Y-b.Y)*d-28*sin(k*Math.PI);
          streak(c,tx,ty,(b.X-tx)*.43+tx,(b.Y-ty)*.43+ty,6,light,.52);
          spark(c,tx,ty,13,light,t*.012);
        }
      } else {
        const z=1-t/479;
        for(let i=0;i<7;i++){
          const a=t*.003+i*tau/7;
          ring(c,X,Y,45+77*out(t/479),source.born.power==='prism'?rainbow[i]:light,4*z,z,a,.9);
        }
        flare(c,X,Y,155*z,'#ffe59a',z**3);
      }
    }
  }
  function score(wave,ms) {
    const {plan,points,mid,scoreAt}=wave;
    const p=unit((ms-scoreAt)/810);
    if(p<=0 || p>=1) return;
    const label=plan.label || (plan.chain>1?'Cascade':'');
    const z=unit(p*11)*unit((1-p)*3.6);
    c.save();
    c.globalAlpha=z;
    c.textAlign='center'; c.lineJoin='round';
    const X=Math.min(661,Math.max(139,mid.x));
    const Y=Math.min(754,Math.max(88,mid.y));
    c.translate(X,Y+11-(prefs.gentle?0:out(p)*63));
    const k=prefs.gentle?1:.78+.22*out(p*6)+.18*sin(unit(p*3.9)*Math.PI);
    c.scale(k,k);
    if(tv) {
      if(!wave.caption) {
        const image=document.createElement('canvas');
        image.width=460;image.height=140;
        const pen=image.getContext('2d');
        pen.translate(230,94);
        pen.textAlign='center';pen.lineJoin='round';
        caption(pen,points,plan,label);
        wave.caption=image;
      }
      c.drawImage(wave.caption,-230,-94);
    } else caption(c,points,plan,label);
    c.restore();
  }
  function caption(c,points,plan,label) {
    c.fillStyle='#fff1c2';
    const text=points===null ? plan.breaks.length+' jewels'
      : (plan.chain>1?'×'+plan.chain+'  ':'')+'+'+points.toLocaleString('en-GB');
    c.font='bold '+(label?52:44)+'px Georgia, serif';
    c.lineWidth=7;c.strokeStyle='#1d0b39';c.strokeText(text,0,8);
    const gold=c.createLinearGradient(0,-32,0,8);
    gold.addColorStop(0,'#ffffff');gold.addColorStop(.5,'#fff8bd');gold.addColorStop(1,'#ffbd53');
    c.fillStyle=gold;c.fillText(text,0,8);
    if(label) {
      c.font='bold italic 36px Georgia, serif';
      c.lineWidth=6;c.strokeText(label,0,-43);
      c.fillStyle='#fffbec';c.fillText(label,0,-43);
    }
  }
  function paint(now) {
    for(let n=waves.length-1;n>=0;n--) {
      const wave=waves[n];
      if (now>=wave.until) { waves.splice(n,1);continue; }
      const ms=now-wave.start;
      if (!prefs.gentle) {
        c.save();c.globalCompositeOperation='lighter'; c.lineCap='round';
        for (const e of wave.blasts) {
          if(ms<e.time) charge(e,ms);
          else if(e.power==='flame') pyro.fire(e,(ms-e.time)/e.speed);
          else if(e.power==='star' || e.power==='supernova') pyro.bolts(e,(ms-e.time)/e.speed);
          else if(e.radius || e.aurora) nova(e,(ms-e.time)/e.speed);
          else if (e.power==='prism') prism(e,ms);
          else comet(e,(ms-e.time)/e.speed);
        }
        forge(wave,ms);
        c.restore();
        for (const b of wave.cells) fragments(b,ms-b.time,wave.cells.length>(tv?6:16));
      }
      score(wave,ms);
    }
  }
  return {launch,paint,setContext,clear(){waves.length=0;},active(){return waves.length>0;}};
}
