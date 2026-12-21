// A short display in the same coordinate system as the level flight. Keep
// the centre legible on a phone and spread the shells out on a wide TV.
function createFireworks(c,sprites,sound,tv,score,previous,preview,quiet) {
  const {tau,cos,sin,unit,out,glow,star,flare,spark,streak}=Light;
  const gold='#ffbd48',rose='#ff3384',ice='#41dfff',lilac='#bb72ff',mint='#45ffc7';
  const format=n=>n.toLocaleString('en-GB');

  // Paint the trophy, laurels and bevelled lettering once, even on the
  // software-rendered TV. The inlay is the same heart cut as on the board.
  const crest=Light.texture(tv?880:1440,(k,size)=>{
    k.translate(size/2,size/2);
    k.scale(size/800,size/800);
    k.lineCap='round';k.lineJoin='round';
    const metal=k.createLinearGradient(-87,0,87,0);
    ['#7c3214','#ffbb41','#fffad8','#ffd567','#b75513','#ffe498','#9e4611']
      .forEach((v,i)=>metal.addColorStop(i/6,v));
    const shape=(path,fill=metal,edge='#ffe88f',width=2)=>{
      const p=new Path2D(path);
      k.fillStyle=fill;k.fill(p);
      k.strokeStyle=edge;k.lineWidth=width;k.stroke(p);
    };
    glow(k,0,-163,330,'#ec6124',.53);
    glow(k,0,-195,155,'#ffe784',.76);
    for(const side of [-1,1]) {
      k.save();k.scale(side,1);
      // Leaf pairs run along the tangent of the branch.
      k.save();k.translate(34,-246);
      for(let i=0;i<10;i++) {
        const a=.12+i*.156;
        k.save();k.rotate(-a);k.translate(0,164);
        streak(k,-15,-.6,15,-.6,3,'#ffc350');
        k.scale(1-i*.032,1-i*.026);
        shape('M-5 0 Q12 -27 40 -17 Q18 -1 -5 0','#ffca56','#fff2ab',1.3);
        shape('M-5 0 Q23 0 40 17 Q9 22 -5 0','#d47b1e','#ffdb71',1.6);
        k.restore();
      }
      k.restore();
      shape('M76 -258 Q135 -282 128 -230 Q123 -194 57 -174 L57 -190 Q110 -209 112 -235 Q114 -256 80 -240Z');
      k.restore();
    }
    shape('M-25 -164 H25 Q3 -116 50 -113 V-103 H-50 V-113 Q-3 -116 -25 -164Z');
    shape('M-89 -269 H89 C82 -110 -82 -110 -89 -269Z');
    shape('M-89 -273 Q0 -284 89 -273 L93 -260 Q0 -249 -93 -260Z');
    shape('M-59 -104 H59 L69 -85 H-69Z','#582660');
    shape('M-71 -87 H71 L78 -78 H-78Z');
    k.drawImage(sprites[0],-47,-254,94,94);
    for(const side of [-1,1]) {
      star(k,side*257,-156,22,'#ffcb63',0,4,.28);
      spark(k,side*257,-156,16,gold);
      star(k,side*301,-185,9,'#fff1b7');
      for(const y of [60,199]) {
        for(let i=0;i<12;i++) {
          const x=side*(27+i*25);
          streak(k,x,y,x+side*25,y,3-i*.19,'#ffcf6c',1-i/12);
        }
        star(k,0,y,15,'#faac3c',0,4,.49);
        star(k,0,y,9,'#fffaba',0,4,.52);
        star(k,side*20,y,4,'#ffe68a',0,4,.6);
      }
    }
    k.textAlign='center';k.textBaseline='middle';
    function letters(title,y,font,gradient,width) {
      k.font=font;
      const finish=k.createLinearGradient(0,y-40,0,y+40);
      gradient.forEach((colour,i)=>finish.addColorStop(i/(gradient.length-1),colour));
      for(const [line,offset,colour] of [[14,6,'#13072f'],[9,5,'#7a2f11'],[6,1,'#c57521'],[2,0,'#fff9bd']]) {
        k.strokeStyle=colour;k.lineWidth=line;k.strokeText(title,0,y+offset,width);
      }
      k.fillStyle=finish;k.fillText(title,0,y,width);
    }
    letters('New High Score!',-8,'italic bold 91px Georgia, serif',
      ['#fffedd','#fff5c4','#ffda60','#ffac32','#fff794'],690);
    letters(format(score),128,'bold 110px Georgia, serif',
      ['#ffffff','#ffffe3','#fff0b0'],650);
    k.font='bold 34px Georgia, serif';
    k.shadowColor='#080321';k.shadowBlur=6;k.fillStyle='#fff1c6';
    k.fillText(preview?'Fireworks preview':'Previous best   '+format(previous),0,246,640);
  });

  // Times are for the burst. Every shell climbs for 460 ms first. The
  // double gold finale is followed by a heart above the cup.
  const shells=[
    [490,-.32,-.31,rose,198], [715,.33,-.30,ice,221],
    [1270,.34,.27,gold,190], [1530,-.35,.24,lilac,204],
    [2110,-.22,-.36,mint,237], [2460,.26,-.35,rose,230],
    [2910,.37,.13,lilac,196], [3250,-.36,.14,ice,213],
    [3780,-.32,-.25,gold,272], [3920,.32,-.25,gold,272],
    [4220,0,-.35,rose,179]
  ].map(([at,x,y,hue,r],index)=>({at,x,y,hue,r,index}));

  function burst(shell,age,x,y) {
    const {index,hue,r}=shell;
    const t=age/1440;
    const heart=index===shells.length-1;
    const count=tv?48:92;
    const speed=out(t),trail=out(t-.13),tail=out(t-.245);
    const fall=111*t*t;
    const fade=unit((1-t)*1.65);
    glow(c,x,y,r*1.4,hue,.62*(1-t)**3);
    flare(c,x,y,r*.82*(1-unit(t*3)),hue,.84);
    for(let i=0;i<count;i++) {
      const a=i*tau/count;
      const d=r*(.42+.58*sin(4.34*i+index)**2);
      const dx=heart?r*sin(a)**3:d*cos(a);
      const dy=heart?r*(-13*cos(a)+5*cos(2*a)+2*cos(3*a)+cos(4*a))/16:d*sin(a);
      const px=x+speed*dx,py=y+speed*dy+fall;
      const colour=i%4?hue:'#ffda69';
      const twinkle=.64+.36*sin(i*42+age*.032);
      const brightness=fade*(1-t+t*twinkle);
      const backX=x+trail*dx,backY=y+trail*dy+111*Math.max(0,t-.13)**2;
      if(t>.13) {
        const u=Math.max(0,t-.245);
        streak(c,x+tail*dx,y+tail*dy+111*u*u,backX,backY,2,colour,brightness*.54);
        if(!tv && i%2) glow(c,backX,backY,6,colour,brightness*twinkle);
      }
      streak(c,backX,backY,px,py,4,colour,brightness*.44);
      streak(c,backX,backY,px,py,1.5,'#fff9d9',brightness);
      glow(c,px,py,10+6*twinkle,colour,brightness);
      if(i%5===0) spark(c,px,py,(3+7*twinkle)*fade,colour,a+t);
    }
  }

  function display(shell,ms,w,h) {
    const age=ms-shell.at;
    if(age< -460 || age>=1440) return;
    const twins=!shell.x && h<1.7*w;
    const x=w*(twins ? .335 : shell.x),y=h*(twins ? -.17 : shell.y);
    if(age<0) {
      if(!shell.launched) {
        shell.launched=true;
        sound.play('launch',shell.x*2);
      }
      const t=-age/460;
      // Eased ascent, with a tapering, curling wake.
      for(let i=0;i<19;i++) {
        const u=t+i*.014;
        const px=x*(1-.45*u)+sin(i*.84+ms*.02)*i*.28,py=y+(h*.53-y)*u*u;
        glow(c,px,py,17-i*.6,i<5?'#ffeda1':shell.hue,1-i/19);
        if(!i) spark(c,px,py,18,gold,ms*.01);
        if(twins) glow(c,-px,py,17-i*.6,i<5?'#ffeda1':shell.hue,1-i/19);
      }
    } else {
      if(!shell.burst) {
        shell.burst=true;
        sound.play('burst',shell.x*2,1-shell.r/225);
      }
      burst(shell,age,x,y);
      if(twins) burst(shell,age,-x,y);
    }
  }

  const rays=c.createRadialGradient(0,0,0,0,0,815);
  rays.addColorStop(0,'#ffcc5470');
  rays.addColorStop(.44,'#ec7ee525');
  rays.addColorStop(1,'#d64eff00');
  return (elapsed,w,h)=>{
    const ms=quiet?0:elapsed;
    c.save();
    c.fillStyle='#070729e6';c.fillRect(-w/2,-h/2,w,h);
    c.globalCompositeOperation='lighter';
    glow(c,0,-125,Math.max(w,h)*.72,'#551a91',.65);
    c.save();c.translate(0,-164);c.rotate(ms*.00012);
    c.beginPath();
    for(let i=0;i<36;i++) {
      c.rotate(tau/36);
      c.moveTo(0,0);c.lineTo(-48,820);c.lineTo(36,820);
    }
    c.fillStyle=rays;c.fill();c.restore();
    for(let i=0;i<(tv?55:126);i++) {
      const x=w*(.5-(i*.618)%1),y=h*(.5-(i*.487)%1);
      const r=1+5*sin(3.53*i+ms*.003)**4;
      star(c,x,y,r,i%2?'#ffe190':'#ffb4ec',0,4,.28);
    }
    if(!quiet) for(const shell of shells) display(shell,ms,w,h);
    c.globalCompositeOperation='source-over';
    const t=quiet?1:unit((ms-220)/590);
    const scale=.56+.44*out(t)+.073*sin(t*Math.PI);
    c.globalAlpha=unit(3*t);
    c.scale(scale,scale);
    glow(c,0,96,573,'#070429',1,298);
    glow(c,0,96,507,'#070429',1,219);
    c.drawImage(crest,-400,-400,800,800);
    spark(c,-61,-268,23+8*sin(ms*.006),gold,ms*.0014);
    spark(c,19,-228,11+6*sin(ms*.009),rose,ms*.0028);
    if(!quiet) {
      const x=(ms-750)%1850/1850;
      if(x>0) flare(c,620*x-310,60,68,gold,.91*sin(Math.PI*x));
    }
    c.restore();
  };
}
