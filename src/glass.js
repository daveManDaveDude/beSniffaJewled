// Source window and projected width/height for each individual gemstone.
const CUTS = [
  [5,15,421,398,89,85], [437,14,382,384,82,82], [855,9,369,396,83,87],
  [0,431,429,385,92,87], [451,408,339,419,75,89], [839,417,402,402,86,86],
  [16,828,395,419,89,91], [416,846,411,379,90,86], [827,830,415,416,85,85]
];

function createGlass(canvas, atlas, invalidate) {
  let gl;
  try { gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,depth:true}); }
  catch { /* Canvas rendering stays available. */ }
  if (!gl) {canvas.hidden=true;return null;}
  const vertex=`#version 300 es
  layout(location=0) in vec3 point;
  layout(location=1) in vec3 normal;
  layout(location=2) in vec2 uv;
  uniform vec4 pose;
  uniform vec3 angles;
  out vec3 facet;
  out vec2 coord;
  out vec3 local;
  out vec2 world;
  out float depthOfCut;
  mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
  vec3 orient(vec3 p) {
    p.yz=turn(angles.x)*p.yz;
    p.xz=turn(angles.y)*p.xz;
    p.xy=turn(angles.z)*p.xy;
    return p;
  }
  void main(){
    vec3 v = orient(point);
    local=v;
    depthOfCut=point.z;
    world=pose.xy+v.xy*pose.z;
    gl_Position=vec4(world*vec2(.0025,-.0025)+vec2(-1.,1.),pose.w-v.z*.00028,1.);
    facet=orient(normal);
    coord=uv;
  }`;
  const fragment=`#version 300 es
  precision highp float;
  uniform sampler2D precious;
  uniform float time;
  uniform vec3 lamp;
  uniform vec2 lustre;
  in vec3 facet;
  in vec2 coord;
  in vec3 local;
  in vec2 world;
  in float depthOfCut;
  out vec4 colour;
  void main() {
    // Bring back fine facet contrast lost to filtering at phone scale.
    vec4 image=texture(precious,coord,-.48);
    vec3 diffuse=texture(precious,coord,1.15).rgb;
    if(image.a<.08) discard;
    vec3 n=normalize(facet);
    vec3 view=normalize(vec3(-local.xy*.002,1.));
    vec3 refl=reflect(-view,n);
    float phase=lustre.x;
    float strength=lustre.y;
    float rim=pow(1.-max(0.,dot(n,view)),3.);
    vec3 key=normalize(vec3(-.72+.23*cos(time*.78+phase),-.51+.24*sin(time*.84+phase),1.));
    float facetLight=clamp(dot(n,key),0.,1.);
    float white=pow(max(0.,dot(refl,key)),62.);
    float blue=pow(max(0.,dot(refl,normalize(vec3(.78,.54,.38)))),28.);
    float bar=refl.x+.47*refl.y+local.x*.006+.39*sin(time*.95+phase);
    float sky=exp(-65.*bar*bar)*smoothstep(-.1,.92,refl.y);
    float edge=1.-smoothstep(-2.,.65,depthOfCut);
    vec3 body=image.rgb+.28*(image.rgb-diffuse);
    vec3 c=body*(.93+.145*facetLight-.3*edge);
    // A fine reflected rim and a moving strip light along the crown.
    // Anchor their falloff to the unrotated cut, even during a tumble.
    float rimLine=1.-smoothstep(0.,1.65,abs(depthOfCut-.72));
    float strip=refl.x+refl.y*.4+.48+.12*sin(.66*time+phase);
    float box=exp(-95.*strip*strip)*smoothstep(.15,.85,-refl.y);
    c+=vec3(.55,.76,1.)*(blue*.32+sky*.12+rim*.18);
    c+=mix(body,vec3(1.),.58)*rimLine*(.13+.36*facetLight);
    c+=vec3(1.,.975,.91)*(white*(.53+.5*strength)+box*.32);
    float sweep=(local.x+.5*local.y)/58.-sin(5.3*time+phase)*1.35;
    c+=strength*(.07+.48*exp(-19.*sweep*sweep));
    vec2 delta=lamp.xy-world;
    float light=lamp.z/(1.+dot(delta,delta)/21400.);
    c+=light*vec3(1.,.78,.55)*(.08+.55*max(0.,dot(n,normalize(vec3(delta,52.)))));
    colour=vec4(clamp(c,0.,1.)*image.a,image.a);
  }`;
  function shader(kind,code) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,code); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  // Coordinates are in the original atlas. The girdle, two levels of crown
  // and top table form real planar cuts. The pavilion shows during a tilt.
  function circle(x,y,r,n) {
    return Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n)]);
  }
  const outlines=[
    [[221,95],[261,61],[300,43],[341,44],[381,64],[409,101],[416,150],[405,204],
     [376,251],[319,304],[260,353],[220,391],[188,359],[123,307],[64,244],[34,200],
     [22,153],[29,107],[51,70],[91,46],[138,44],[181,61]],
    [[515,33],[741,33],[805,96],[805,316],[739,381],[514,381],[449,316],[449,98]],
    [[1041,19],[1209,118],[1209,302],[1040,396],[870,301],[870,119]],
    [[98,469],[331,469],[417,557],[215,789],[8,558]],
    [[626,415],[685,489],[740,572],[767,633],[776,684],[762,735],[730,777],
      [683,806],[626,819],[563,810],[515,785],[484,739],[469,692],[481,626],[510,559],[567,474]],
    circle(1040,621,185.5,28),
    [[213,835],[395,1039],[215,1235],[30,1041]],
    [[624,863],[673,900],[740,999],[794,1107],[806,1162],[787,1185],[738,1202],
      [615,1208],[486,1197],[450,1184],[430,1164],[441,1112],[497,1004],[564,906]],
    circle(1040,1037,188,28)
  ];
  const centres = [[220,204],[627,206],[1040,210],[213,555],[624,648],
    [1040,621],[213,1039],[620,1071],[1040,1037]];
  const vertices=[],ranges=[];
  function triangle(a,b,c) {
    const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const length=Math.hypot(...n) || 1;
    for (const p of [a,b,c]) vertices.push(p[0],p[1],p[2],...n.map(f=>f/length),p[3],p[4]);
  }
  for (const [type,points] of outlines.entries()) {
    const [x,y,w,h,sx,sy]=CUTS[type], [mx,my]=centres[type];
    const start=vertices.length/8;
    const facet=(a,b,z,u=a,v=b)=>[(a-x-w/2)*sx/w,(b-y-h/2)*sy/h,z,u/atlas.naturalWidth,v/atlas.naturalHeight];
    const ring=(k,z)=>points.map(([a,b])=>facet(mx+(a-mx)*k,my+(b-my)*k,z));
    const band=(a,b)=>{
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        triangle(a[i],a[j],b[i]); triangle(b[i],a[j],b[j]);
      }
    };
    const base=ring(.98,-3),girdle=ring(1,0);
    const top=ring(type===1?.51:.42,14);
    const mid=points.map(([a,b],i)=>{
      const [c,d]=points[(i+1)%points.length];
      const amount=type===1?0:type===3?.24:.41;
      const k=type===1?.77:.79;
      return facet(mx+(a-mx+(c-a)*amount)*k,my+(b-my+(d-b)*amount)*k,8.8);
    });
    band(base,girdle); band(girdle,mid); band(mid,top);
    for(let i=0;i<points.length;i++) {
      const j=(i+1)%points.length;
      triangle(top[i],top[j],facet(mx,my,type===1?14:15.9));
      triangle(base[j],base[i],facet(mx,my,-27));
    }
    ranges.push([start,vertices.length/8-start]);
  }

  let alive=false,uniforms,index=0;
  function setup() {
    try {
      const program=gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      uniforms=Object.fromEntries(['time','lamp','pose','angles','lustre'].map(k=>[k,gl.getUniformLocation(program,k)]));
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
      for(const [a,size,offset] of [[0,3,0],[1,3,12],[2,2,24]]) {
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a,size,gl.FLOAT,false,32,offset);
      }
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clearColor(0,0,0,0);
      alive=true;
    } catch {
      alive=false;
    }
    canvas.hidden=!alive;
    invalidate();
  }
  setup();
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault(); alive=false; canvas.hidden=true; invalidate();
  });
  canvas.addEventListener('webglcontextrestored',setup);
  return {
    start(time,lamp) {
      if (!alive) return false;
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(uniforms.time,time*.001);
      gl.uniform3f(uniforms.lamp,lamp.x,lamp.y,lamp.strength);
      index=0;
      return true;
    },
    gem(g,x,y,size,rx,ry,spin,shine,phase) {
      const [start,n]=ranges[g.colour];
      gl.uniform4f(uniforms.pose,x,y,size,.85-.021*index++);
      gl.uniform3f(uniforms.angles,rx,ry,spin);
      gl.uniform2f(uniforms.lustre,phase,shine);
      gl.drawArrays(gl.TRIANGLES,start,n);
    }
  };
}
