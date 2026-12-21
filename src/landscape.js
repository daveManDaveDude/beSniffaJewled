// Coordinates are tied to landmarks in each 605 × 340 reference view.
// The underlying art stays still. Reflections, spray, snow and petals have
// independent positions and velocities in the landscape.
function createLandscape(canvas,tv=false) {
  const c=canvas.getContext('2d');
  const {sin,cos,tau,unit,glow,spark,texture}=Light;
  const scenes=Array.from(document.querySelectorAll('.scene'));
  const seq=k=>{const h=sin(k*213.741+19.9)*9471.51;return h-Math.floor(h);};
  let ratio=1,maps=[],last=-Infinity,previous=-1,change=-Infinity,painted=false;
  const flecks=Array.from({length:93},(_,i)=>({
    u:seq(i*4),v:seq(i*4+1),n:seq(i*4+2),k:seq(i*4+3)
  }));
  const petal=texture(72,k=>{
    const gradient=k.createLinearGradient(13,9,47,65);
    gradient.addColorStop(0,'#fff6cb');
    gradient.addColorStop(.43,'#ffabb7');
    gradient.addColorStop(1,'#dd3460');
    k.fillStyle=gradient;
    k.beginPath();k.moveTo(6,54);
    k.bezierCurveTo(6,18,34,4,48,15);
    k.bezierCurveTo(56,10,70,20,64,29);
    k.bezierCurveTo(50,58,28,39,6,54);
    k.fill();
  });
  function resize() {
    ratio=Math.min(tv?960/canvas.clientWidth:1.4,devicePixelRatio || 1);
    canvas.width=canvas.clientWidth*ratio;
    canvas.height=canvas.clientHeight*ratio;
    last=-Infinity;
    maps=scenes.map(scene=>{
      const r=scene.getBoundingClientRect();
      const [x,y]=getComputedStyle(scene).objectPosition.split(' ').map(s=>parseFloat(s)/100);
      const k=Math.max(r.width/605,r.height/340);
      return {k:k*ratio,x:(r.left+(r.width-k*605)*x)*ratio,y:(r.top+(r.height-k*340)*y)*ratio};
    });
  }

  function water(t,points,shore) {
    c.save();
    c.globalCompositeOperation='lighter';
    for(let i=0;i<flecks.length;i++) {
      const p=flecks[i];
      const [base,span,depth,hue]=points[i%points.length];
      const a=t*(1.37+p.n)+p.k*tau;
      const light=(.5+.5*cos(a+p.v*8))**3;
      if(light<.032) continue;
      const x=base+span*((p.u-.5)*1.76+.17*sin(a*.63));
      const y=shore+depth*p.v+.42*sin(a);
      const r=(1.6+5.7*p.v)*(.62+.62*p.n)*(.55+.45*light);
      glow(c,x,y,r,hue,.47*light,.55+p.v*.45);
      if(i%7===1 && light>.66) {
        glow(c,x,y,4,hue,.19*light);
        spark(c,x,y,2.75*(light-.66)*3,hue,.25*sin(t));
      }
    }
    c.restore();
  }
  // White threads travel on the painted falls, gathering speed towards
  // the bottom and breaking into a fine fan of droplets in the mist.
  function falls(t,X,Y,dx,dy,w,hue) {
    c.save();
    c.globalCompositeOperation='lighter';
    c.strokeStyle=hue;
    for(let i=0;i<22;i++) {
      const f=flecks[i];
      const u=(t*(.35+f.n*.23)+f.k)%1;
      const across=(f.u-.5)*w;
      const Y1=u*(.36+.64*u);
      const X1=(.33*u+.67*u*u);
      const d=2.5+6.4*u;
      c.globalAlpha=.072*sin(u*Math.PI);
      c.lineWidth=.38+.39*f.n;
      c.beginPath();
      c.moveTo(X+dx*X1+across,Y+dy*Y1);
      c.lineTo(X+dx*X1+across+d*dx/dy,Y+dy*Y1+d);
      c.stroke();
      if(i<8) {
        const age=(u+f.v)%1;
        const spray=age*(1-age)*4;
        glow(c,X+dx+across+(f.n-.5)*age*24,Y+dy-2-spray*(2+6*f.k),.8+.6*f.u,hue,spray*2);
      }
    }
    c.globalAlpha=1;
    for(let i=0;i<6;i++) {
      const x=X+dx+sin(i+t*.32)*w;
      glow(c,x,Y+dy-2+cos(i*3+t*.32)*2.7,w*1.6,hue,.073+.024*sin(i+t),9.5);
    }
    c.restore();
  }
  function moonlight(t) {
    glow(c,500,50,73,'#fff5d2',.096+.048*sin(t*.39));
    falls(t,535,130,-12,43,10,'#a0dfff');
    falls(t,517,173,-13,44,13,'#a0dfff');
    falls(t,564,162,-16,52,8,'#bbebff');
    falls(t,475,163,-20,50,5,'#cbf7ff');
    water(t,[[480,15,68,'#ffe7aa'],[514,8,62,'#ffc980'],[551,10,39,'#ffbd79'],
      [405,40,65,'#bdc3ff'],[217,64,57,'#7397ea']],224);
    for(let i=0;i<22;i++) {
      const p=flecks[i];
      const a=Math.max(0,sin(t*(.28+p.v*.26)+p.k*tau))**7;
      if(a>.03) spark(c,272+p.u*213,3+p.n*34,(.7+p.v*1.33)*a,'#a8dcff',.1);
    }
  }
  function garden(t) {
    glow(c,498,73,86,'#ffcd78',.17+.038*cos(t*.6));
    falls(t,507,176,-12,84,12,'#ffe7ef');
    for(let i=0;i<27;i++) {
      const p=flecks[i];
      const q=(p.u+t*(.022+.036*p.n))%1;
      const a=t*(.83+p.k*.47)+p.v*23;
      const x=(p.v*655-92)+94*q+sin(a*.88)*12+cos(a*.41)*18;
      const y=4+q*323+sin(a)*5;
      const h=.53+p.n*1.16;
      c.save();
      c.globalAlpha=(.54+.36*p.v)*unit(q*7)*unit((1-q)*7);
      c.translate(x,y);c.rotate(a*.55+.68*sin(a*.7));
      c.scale(h,h*(.14+.86*Math.abs(sin(a))));
      c.drawImage(petal,-3.2,-3.2,6.4,6.4);
      c.restore();
    }
  }
  function winter(t) {
    // Reflected light on the lake and a slow shimmer on the curtains
    // above the mountain peaks.
    c.save();
    c.globalCompositeOperation='lighter';
    for(let i=0;i<76;i++) {
      const x=348+i*2.5,y=98-1.17*i-14*sin(i*.093)-9*sin(i*.157);
      const h=.5+.5*cos(t*.51-i*.24);
      glow(c,x,y+sin(t*.5+i*.11)*3,3.8,i<43?'#4feade':'#6affe2',.033+.075*h,16+11*h);
    }
    c.restore();
    water(t,[[509,23,60,'#ffc675'],[550,29,58,'#ffae52'],[446,22,53,'#e3a978'],
      [360,69,63,'#37fedd']],219);
    for(let i=0;i<flecks.length;i++) {
      const p=flecks[i],q=(p.u+t*(.016+p.n*.029))%1;
      const x=p.v*620-8+sin(t*.42+p.k*tau)*8-18*q;
      const y=q*345-2,r=.52+p.n*.91;
      glow(c,x,y,r*1.39,'#e8fbff',(.46+p.k*.5)*unit(q*9)*unit((1-q)*6));
    }
  }
  function hollow(t) {
    water(t,[[462,25,39,'#ffbd65'],[383,16,46,'#ffb449'],[187,34,35,'#3dcfbd']],254);
    for(const [x,y] of [[47,74],[114,89],[457,64],[504,142],[462,185],[565,39]]) {
      glow(c,x,y,19,'#ffbf58',.15+.056*cos(t*1.3+y));
    }
    c.save();
    c.globalCompositeOperation='lighter';
    for(let i=0;i<64;i++) {
      const p=flecks[i],a=p.k*7+t*(.36+p.v*.5);
      const x=12+p.u*569+11*sin(a)+3*cos(a*3), y=85+206*p.n+15*cos(a*.79)+6*sin(a*1.6);
      const k=(.5+.5*cos(i+t*(1.05+p.n)))**2;
      if(k<.03) continue;
      glow(c,x,y,4+p.n*3,'#ffaa2a',.4*k);
      glow(c,x,y,1+p.n,'#fffaa3',1.9*k);
    }
    c.restore();
  }
  function coast(t) {
    water(t,[[128,19,73,'#ffeab6'],[446,66,75,'#cdfeff'],[530,34,46,'#caffed'],
      [288,90,85,'#e1feff']],195);
    const k=(.5+.5*cos(t*.9))**4;
    glow(c,571,92,31,'#ffcb59',.19+.25*k);
    glow(c,570,92,8,'#fffcd5',.6*k);
    for(let i=0;i<25;i++) {
      const p=flecks[i],x=56+p.u*478;
      const u=(p.n+t*.112)%1;
      glow(c,x,222+48*u+17*sin(.008*x+t*.24+p.v*.7),4+p.v*7,'#e8fffe',
        sin(Math.PI*u)*.31,1.35);
    }
  }
  function palace(t) {
    c.save();
    c.globalCompositeOperation='lighter';
    glow(c,548,137,33,'#ffc75b',.34+.11*cos(t*1.64));
    glow(c,60,80,23,'#ffa54d',.22+.08*sin(t*1.14));
    for(const p of flecks) {
      const k=(.5+.5*cos(t*(.31+p.v)+p.n*27))**8;
      if(k>.09) spark(c,p.u*602,p.k*124,(1.3+p.n*2)*k,'#ffdab9',t*.19);
    }
    for(let i=0;i<4;i++) {
      const q=(t*.075+i*.253)%1;
      if(q>.23) continue;
      const x=598-535*flecks[i].u-86*q/.23,y=15+31*i+42*q/.23;
      const alpha=sin(Math.PI*q/.23)**3;
      const trail=c.createLinearGradient(x,y,x+36,y-18);
      trail.addColorStop(0,'#fff2cf');trail.addColorStop(1,'#d17bff00');
      c.globalAlpha=alpha*.6;c.strokeStyle=trail;c.lineWidth=.63;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+36,y-18);c.stroke();
      glow(c,x,y,3,'#ffeeb5',alpha);
    }
    c.restore();
  }
  const draw=[moonlight,garden,winter,hollow,coast,palace];
  function frame(ms,still) {
    if(still) {
      if(painted) c.clearRect(0,0,canvas.width,canvas.height);
      painted=false;last=-Infinity;
      return;
    }
    if(ms-last<40) return;
    last=ms;
    const scene=scenes.findIndex(s=>s.classList.contains('visible'));
    c.clearRect(0,0,canvas.width,canvas.height);
    if(scene<0 || !maps[scene]) return;
    if(previous!==scene) {
      if(previous!==-1) change=ms;
      previous=scene;
    }
    const map=maps[scene];
    c.save();
    c.setTransform(map.k,0,0,map.k,map.x,map.y);
    c.globalAlpha=unit((ms-change)/1300);
    draw[scene](ms/1000);
    c.restore();
    painted=true;
  }
  return {frame,resize};
}
