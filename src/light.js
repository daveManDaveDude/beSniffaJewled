// Light sprites are shaded once. Large reactions can reuse hundreds of
// them without constructing gradients, blur filters or shadow masks per hit.
const Light=(()=>{
  const palette=['#ff4b92','#4cff9a','#ffcd32','#ff4446','#cd69ff','#499aff','#31f3ff','#ff8b33','#ffbaff'];
  const rainbow=['#ff426c','#ff8e2d','#ffe54b','#47ffb0','#29e4ff','#688aff','#d664ff'];
  const tau=Math.PI*2;
  const x=i=>(i%8)*100+50, y=i=>Math.floor(i/8)*100+50;
  const unit=t=>Math.max(0,Math.min(1,t));
  const out=t=>1-(1-unit(t))**3;
  const sin=Math.sin,cos=Math.cos;
  const cache=new Map();
  const tv=document.documentElement.hasAttribute('data-tv');
  function texture(size,paint) {
    const image=document.createElement('canvas');
    image.width=image.height=size;
    paint(image.getContext('2d'),size);
    return image;
  }
  function glow(c,x,y,r,colour,alpha=1,height=r) {
    if (r<.5 || height<.25 || alpha<=0) return;
    let sprite=cache.get(colour);
    if (!sprite) {
      sprite=texture(160,k=>{
        const g=k.createRadialGradient(80,80,0,80,80,80);
        for (const [pos,a] of [[0,'ff'],[.105,'d2'],[.28,'7e'],[.51,'36'],[.78,'0b'],[1,'00']]) {
          g.addColorStop(pos,colour+a);
        }
        k.fillStyle=g;k.fillRect(0,0,160,160);
      });
      cache.set(colour,sprite);
    }
    const old=c.globalAlpha;
    c.globalAlpha=old*unit(alpha);
    c.drawImage(sprite,x-r,y-height,2*r,2*height);
    c.globalAlpha=old;
  }
  function star(c,x,y,r,colour='#ffffff',a=0,n=4,inner=.16) {
    if(r<.4) return;
    c.fillStyle=colour;
    c.beginPath();
    for(let i=0;i<n*2;i++) {
      const v=a+i*Math.PI/n, d=i%2?r*inner:r;
      c.lineTo(x+cos(v)*d,y+sin(v)*d);
    }
    c.closePath();c.fill();
  }
  // Reuse the complete layered flash on TV, including both star paths.
  // The palette is fixed, so the cache does not grow with the level.
  function stamp(c,x,y,r,colour,angle,alpha,paint) {
    if(r<.3 || alpha<=0) return;
    const size=paint===spark?64:192;
    const key=size+colour;
    if(!cache.has(key)) {
      cache.set(key,texture(size,k=>paint(k,size/2,size/2,size/4,colour)));
    }
    c.save();
    c.globalAlpha*=unit(alpha);
    c.translate(x,y);
    if(angle) c.rotate(angle);
    c.drawImage(cache.get(key),-2*r,-2*r,4*r,4*r);
    c.restore();
  }
  function spark(c,x,y,r,colour,a=0) {
    glow(c,x,y,r*1.87,colour,.82);
    star(c,x,y,r,'#fff6cc',a);
    star(c,x,y,r*.57,'#ffffff',a+Math.PI/4);
  }
  function flare(c,x,y,r,colour,alpha=1) {
    if(alpha<=0 || r<=0) return;
    c.save();c.globalAlpha*=unit(alpha);
    glow(c,x,y,r,colour,.82);
    glow(c,x,y,r*.55,'#fff4c5',.85);
    glow(c,x,y,r*1.82,colour,.79,r*.086);
    glow(c,x,y,r*1.47,'#fffade',.9,r*.027);
    star(c,x,y,r*.58,'#fffcf6',0,4,.11);
    star(c,x,y,r*.27,'#ffffff',Math.PI/4);
    c.restore();
  }
  function ring(c,x,y,r,colour,width=2,alpha=1,start=0,sweep=tau) {
    if (r<.1 || alpha<=0) return;
    const old=c.globalAlpha;
    c.globalAlpha=old*unit(alpha);
    c.strokeStyle=colour;c.lineWidth=width;
    c.beginPath();c.arc(x,y,r,start,start+sweep);c.stroke();
    c.globalAlpha=old;
  }
  function streak(c,ax,ay,bx,by,width,colour,alpha=1) {
    if(width<.08 || alpha<=0) return;
    const old=c.globalAlpha;
    c.globalAlpha=old*unit(alpha);
    c.strokeStyle=colour;c.lineWidth=width;
    c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();
    c.globalAlpha=old;
  }

  function socket(c,colour) {
    glow(c,0,0,70,colour,.78);
    ring(c,0,0,44,colour,7,.6);
    ring(c,0,0,46,'#fff5c8',1.75,.98);
    for (let i=0;i<8;i++) {
      c.rotate(Math.PI/4);
      star(c,0,43,4.6,'#fff1c6',0,4,.45);
    }
  }

  function emblem(c,g,x,y,k,t,rx=0,ry=0,spin=0,shine=0) {
    const {power,colour}=g;
    if (!power || k<.1) return;
    const light=palette[colour];
    c.save();
    c.translate(x,y);
    c.scale(k,k);
    const angle=t*.0029;
    if (power==='prism') {
      for(let i=0;i<rainbow.length;i++)
        ring(c,0,0,44,rainbow[i],3.6,.98,angle*.38+i*tau/7,tau/7);
      // Keep the host stone's colour and silhouette visible around the cube.
      c.scale(.57,.57);
      Precious.cube(c,t,rx,ry,spin,shine);
    }
    else if (power==='flame') Precious.flame(c,t);
    else if (power==='star') Precious.storm(c,t);
    else if (power==='supernova') Precious.solar(c,t);
    else if (power==='row' || power==='column') {
      if (power==='column') c.rotate(Math.PI/2);
      glow(c,0,0,57,'#ffffff',.73,10);
      c.lineJoin='round';
      for(let side=0;side<2;side++) {
        c.rotate(Math.PI);
        const d=sin(angle*2.2)*2;
        c.save();c.translate(d,0);
        c.beginPath(); c.moveTo(49,0);
        c.lineTo(29,-12); c.lineTo(34,-2.8); c.lineTo(4,-1.3);
        c.lineTo(4,1.3); c.lineTo(34,2.8); c.lineTo(29,12); c.closePath();
        c.lineWidth=2.9;c.strokeStyle='#712f0f';c.stroke();
        c.fillStyle='#ffdc74';c.fill();
        c.fillStyle='#fffce7';
        c.beginPath();c.moveTo(46,0);c.lineTo(33,-8);c.lineTo(37,-1.4);
        c.lineTo(0,-1);c.lineTo(0,1);c.lineTo(37,1.4);c.lineTo(33,8);c.closePath();c.fill();
        c.restore();
      }
      spark(c,0,0,11+sin(angle*2)*2,'#ffdd69',Math.PI/4);
    } else if (power==='nova') {
      // A cut gold star around a hot white centre.
      const r=26+1.7*sin(2.5*angle);
      glow(c,0,0,r*1.5,'#ffb128',.6);
      for(let i=0;i<8;i++){
        const radius=i%2?r*.66:r;
        c.rotate(Math.PI/4);
        c.fillStyle='#ffb436';c.strokeStyle='#78382b';c.lineWidth=1.4;
        c.beginPath();c.moveTo(0,-radius);c.lineTo(6,0);c.lineTo(-6,0);c.closePath();c.stroke();c.fill();
        c.fillStyle='#fffdd3';c.beginPath();c.moveTo(0,-radius);c.lineTo(0,0);c.lineTo(-6,0);c.closePath();c.fill();
      }
      spark(c,0,0,12,'#ffd454');
      for(let i=0;i<3;i++) {
        const a=angle+i*tau/3;
        ring(c,0,0,43,'#ffce5d',2.8,.9,a-1.18,1.2);
        spark(c,cos(a)*43,sin(a)*43,7,'#ffb640',a);
      }
    }
    c.restore();
  }
  return {palette,rainbow,x,y,tau,unit,out,sin,cos,texture,glow,star,ring,streak,socket,emblem,
    spark:tv?(c,x,y,r,hue,a)=>stamp(c,x,y,r,hue,a,1,spark):spark,
    flare:tv?(c,x,y,r,hue,alpha=1)=>stamp(c,x,y,r,hue,0,alpha,flare):flare};
})();
