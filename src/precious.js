// Procedural cuts and live power effects shared by the board and the guide.
const Precious=(()=>{
  const {glow,star,spark,ring,streak,tau,sin,cos}=Light;

  // A rotating solid, projected onto the effects layer so all six faces
  // are still available on devices without a WebGL context.
  function cube(c,t,rx,ry,spin,shine) {
    const a=.75+.48*sin(t*.0011)+ry,b=.49+.21*cos(t*.0014)+rx;
    const v=[];
    const hue=t*.039%360;
    glow(c,0,0,69,'#43ceff',.66);
    glow(c,12,7,58,'#f641cf',.51);
    c.rotate(spin);
    for(let k=0;k<8;k++) {
      const x=k&1?1:-1, y=k&2?1:-1, z=k&4?1:-1;
      const X=x*cos(a)-z*sin(a),u=x*sin(a)+z*cos(a);
      const Y=y*cos(b)-u*sin(b),Z=y*sin(b)+u*cos(b);
      const scale=27.7/(1-Z*.058);
      v.push([X*scale,Y*scale,Z]);
    }
    const faces=[[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]];
    const poly=(p,colour,line=0,edge=colour)=>{
      c.beginPath();
      for(const q of p) c.lineTo(q[0],q[1]);
      c.closePath();c.fillStyle=colour;c.fill();
      if(line){c.strokeStyle=edge;c.lineWidth=line;c.stroke();}
    };
    const mix=(p,q,f)=>[p[0]*(1-f)+q[0]*f,p[1]*(1-f)+q[1]*f];
    c.lineJoin='round';
    for(let j=0;j<faces.length;j++){
      const face=faces[j].map(i=>v[i]);
      const p=face[0],q=face[1],r=face[2];
      if((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])<=0) continue;
      const mid=mix(face[0],face[2],.5);
      const rim=face.map(k=>mix(k,mid,.23));
      const inner=face.map(k=>mix(k,mid,.56));
      const h=hue+[55,315,225,159,34,200][j];
      const tint=(shift,level)=>'hsl('+(h+shift)+' 100% '+level+'%)';
      poly(face,tint(0,33),3,'#180a56');
      for(let i=0;i<4;i++){
        const k=(i+1)%4;
        const side=face[i],next=face[k],u=mix(rim[i],rim[k],.5);
        const shift=[-53,0,76,26][i];
        const light=sin(t*.003+i*1.73+j)*11;
        poly([side,next,rim[k],rim[i]],tint(shift,[86,59,42,72][i]+light),.65);
        poly([side,next,u],tint(shift+30,[94,72,35,55][i]));
        poly([rim[i],u,inner[i]],tint(shift,63-light),.5);
        poly([inner[i],u,inner[k]],tint(shift-21,32+light),.5);
        poly([inner[k],u,rim[k]],tint(shift,47+light),.5);
      }
      const g=c.createLinearGradient(...inner[0],...inner[2]);
      g.addColorStop(0,tint(48,82));g.addColorStop(.37,tint(0,56));g.addColorStop(1,tint(-55,31));
      poly(inner,g,1.1,'#ffffffab');
      poly([inner[0],inner[1],mid],'#ffffff55');
      poly(face,'#ffffff00',1.35,'#fffaffd9');
      poly(rim,'#ffffff00',.87,'#fffaffb3');
    }
    let peak=v[0];
    for(const p of v) if(p[2]>peak[2])peak=p;
    spark(c,peak[0],peak[1],9+3*sin(t*.006),'#fffef3',t*.00073);
    const top=v.reduce((lo,p)=>p[1]<lo[1]?p:lo);
    spark(c,top[0],top[1],8,'#b6efff',.33);
    glow(c,0,-5,38,'#ffffff',.27*shine);
  }
  function flame(c,t) {
    c.save();
    c.globalCompositeOperation='lighter';
    const angle=t*.003;
    for(let i=0;i<3;i++) {
      const a=angle*.48+tau*i/3;
      ring(c,0,0,42,'#ff5a06',7,.62,a,1.9);
      ring(c,0,0,42,'#ffc135',2.4,1,a+.2,1.43);
    }
    for(let i=-4;i<5;i++){
      const X=i*9,Y=-Math.sqrt(42*42-X*X)+8;
      const a=t*.011+i*1.681,h=8+8*(.5+.5*sin(a))+(i%2?1:5);
      const sway=6*cos(i*2.14+t*.009);
      glow(c,X,Y,15,'#ff5e02',.5,19);
      c.beginPath();c.moveTo(X-8,Y+3);
      c.quadraticCurveTo(X-2,Y-h*.84,X+sway,Y-h);
      c.bezierCurveTo(X+1,Y-h*.47,X+15,Y-6,X+4,Y+5);
      c.fillStyle='#ff5807b2';c.fill();
      c.beginPath();c.moveTo(X-3,Y+1);c.lineTo(X+sway*.73,Y-h*.66);
      c.lineTo(X+5,Y+3);c.fillStyle='#ffd844bd';c.fill();
    }
    for(let k=0;k<8;k++) {
      const p=(k*.619+t*.0017)%1;
      const X=(k%2?1:-1)*(36+7*sin(k*4+p*3));
      glow(c,X,22-p*72,6,'#ff8411',sin(p*Math.PI));
      star(c,X,22-p*72,3*sin(p*Math.PI),'#fff1a3',k);
    }
    c.restore();
    // Small hot core. Leave the colour of the stone visible around it.
    c.translate(0,4);c.scale(.94,.94);
    c.beginPath();c.moveTo(0,21);
    c.bezierCurveTo(-23,14,-14,0,-11,-9);
    c.lineTo(-7,0);c.quadraticCurveTo(2,-16,-4,-25);
    c.quadraticCurveTo(9,-17,9,-3);
    c.lineTo(14,-10);c.bezierCurveTo(22,10,12,19,0,21);
    c.fillStyle='#ff7210';c.fill();c.strokeStyle='#fff2ad';c.lineWidth=2.2;c.stroke();
    c.beginPath();c.moveTo(0,19);c.quadraticCurveTo(-12,12,2,-7);
    c.quadraticCurveTo(12,12,0,19);c.fillStyle='#fffedc';c.fill();
  }
  function storm(c,t) {
    const a=t*.005;
    for(let k=0;k<4;k++) {
      c.rotate(Math.PI*.5);
      const n=sin(a*1.7+k*.5)*6;
      glow(c,35,0,22,'#1daaff',.78,11);
      c.beginPath();c.moveTo(11,0);c.lineTo(28,n-4);c.lineTo(31,n+3);c.lineTo(47,0);
      c.lineWidth=6;c.strokeStyle='#2ba5ffac';c.stroke();
      c.lineWidth=2.2;c.strokeStyle='#d6fffd';c.stroke();
      spark(c,44,0,6+2*sin(a+k),'#78fff9',0);
    }
    glow(c,0,0,34,'#30c6ff',.87);
    const size=24+1.5*cos(a);
    star(c,0,0,size+3,'#18267e',-Math.PI/2,5,.48);
    star(c,0,0,size,'#fffefb',-Math.PI/2,5,.48);
    for(let i=0;i<5;i++) {
      c.rotate(tau/5);c.beginPath();c.moveTo(0,0);
      c.lineTo(0,-size);c.lineTo(size*.27,-size*.38);
      c.fillStyle=i%2?'#71cbff':'#a0f6ff';c.fill();
    }
    spark(c,0,0,11,'#fafaff',a);
  }
  function solar(c,t) {
    const p=t*.002;
    for(let k=0;k<3;k++) {
      c.save();c.rotate(p*.31+k*Math.PI/3);c.scale(1,.34);
      const hue=['#ffac3d','#fff1c8','#f687ff'][k];
      ring(c,0,0,46,hue,5,.62);
      ring(c,0,0,46,'#fffcf7',1.8,.92);
      spark(c,cos(p*2)*46,sin(p*2)*46,11,hue,p);
      c.restore();
    }
    glow(c,0,0,32,'#ff5712',.84);
    ring(c,0,0,29,'#fff8d6',2.5,.96,p,4.7);
    for(const side of [-1,1]) {
      const a=p+side*Math.PI*.5;
      spark(c,cos(a)*29,sin(a)*29,9,'#ff7fd4',a);
    }
    star(c,0,0,26,'#8a0e51',p*.5,8,.48);
    star(c,0,0,24,'#ffbf52',p*.5,8,.46);
    star(c,0,0,19,'#fffffa',p*.5,8,.45);
    glow(c,0,0,20,'#ffffff',.93);
  }
  return {cube,flame,storm,solar};
})();
