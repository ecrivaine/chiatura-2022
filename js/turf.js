import * as THREE from 'three';
import { mulberry32 } from './util.js';
import {shared} from './daylight.js';

// The grass and its base have one metre-space marking function. Away from
// the camera the geometry fades and the whitewash remains in exactly place.
export const pitchGLSL=/* glsl */`
uniform vec3 uFootball;
float fieldPaint(vec2 p,float aa) {
  vec2 q=abs(p);
  float touch=min(abs(q.x-52.44),abs(q.y-34.94));
  float center=min(q.x,abs(length(p)-9.15));
  float area=min(abs(q.x-36.)+max(q.y-20.16,0.),abs(q.y-20.16)+max(36.-q.x,0.));
  float goal=min(abs(q.x-47.)+max(q.y-9.16,0.),abs(q.y-9.16)+max(47.-q.x,0.));
  float spot=length(q-vec2(41.5,0.));
  float corner=abs(length(q-vec2(52.44,34.94))-1.);
  float line=min(corner,min(min(touch,center),min(area,goal)));
  line=min(line,max(q.x-36.,abs(spot-9.15)));
  line=min(line,min(spot-.064,length(q)-.064));
  return 1.-smoothstep(.061-aa,.061+aa,line);
}
vec3 grassColor(vec2 p,float aa){
  vec4 lawn=texture2D(uNoise,p*.052);
  vec4 moss=texture2D(uNoise,p*.187);
  vec2 q=abs(p);
  // The two passes of the mower overlap slightly. Track marks thin
  // out at the turn, near the touch lines and by the goal mouths.
  float pass=p.y+.098*sin(.22*p.x)+.07*(lawn.b-.5);
  float mowing=(smoothstep(-.32,.32,cos(pass*3.14159/3.78))-.45)*.078;
  float trace=abs(fract(pass/1.79)-.5);
  float wheel=.058*(1.-smoothstep(.017,.064,abs(trace-.335)));
  vec4 cut=texture2D(uNoise,vec2(p.x*.07,p.y*.67)+.021*moss.rb);
  float straw=texture2D(uNoise,p*.703+cut.rg*.145).r;
  float cover=.47*lawn.r+.38*moss.r+.084*cut.b+.066*straw;
  vec3 c=mix(vec3(.086,.159,.035),vec3(.222,.291,.079),smoothstep(.244,.773,cover));
  c*=.935+.14*cut.r+(mowing-wheel)*(1.-smoothstep(48.,52.4,q.x));
  float wearCentre=1.-smoothstep(.66,4.66,length(p*vec2(.84,1.68))+.91*moss.b);
  float wearGoal=1.-smoothstep(.62,4.7,length((q-vec2(51.58,.5))*vec2(1.,.55))+.88*moss.r);
  float edge=min(52.5-q.x,35.-q.y);
  float dry=max(.72*wearCentre,.93*wearGoal)+.39*(1.-smoothstep(.18,1.48,edge+moss.r*.46));
  dry+=.32*smoothstep(.57,.76,moss.r*.44+lawn.a*.36+cut.b*.2);
  c=mix(c,vec3(.301,.203,.084)*(.72+.37*straw+.26*cut.g),clamp(dry,0.,.93));
  float chalk=fieldPaint(p+(moss.rb-.5)*.034,aa);
  float whitewash=.31+.39*straw+.209*moss.g;
  c=mix(c,vec3(.62,.605,.445),chalk*whitewash*(1.-.56*dry));
  vec2 coord=p*vec2(1.574,2.334);
  vec4 flecks=texture2D(uNoise,coord);
  c*=1.+.53*(flecks.g-.5)+.48*(flecks.r-.48)+.19*(moss.g-.5)+.41*(straw-.5);
  return c;
}
vec3 fieldColor(vec2 p,float aa){
  vec3 c=grassColor(p,aa);
  vec2 foot=p-uFootball.xz;
  return c*(1.-.81*exp(-dot(foot,foot)*15.)*exp(-max(0.,uFootball.y-.4)));
}
`;

export function shortGrass(world,group) {
  const n=world.quality.lowPower?110:212;
  shared.uFootball={value:new THREE.Vector3(8,.38,3)};
  const geo=new THREE.InstancedBufferGeometry();
  const v=[];
  for(let k=0;k<4;k++){
    const a=2.4*k,c=Math.cos(a),s=Math.sin(a),dx=.018*s,dz=.018*c;
    v.push(dx-.008*c,0,dz+.008*s,dx+.008*c,0,dz-.008*s,dx+.024*c,.7+.1*k,dz-.014*s);
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  geo.instanceCount=n*n;
  const mat=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,uniforms:shared,
    vertexShader:`
      uniform float uClock;
      uniform sampler2D uNoise;
      varying vec3 blade;
      float random(vec2 p){
        vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yxz+33.33);
        return fract((h.x+h.y)*h.z);
      }
      void main(){
        const int S=${n};
        vec2 cell=vec2(gl_InstanceID%S,gl_InstanceID/S);
        vec2 f=fract(cameraPosition.xz/12.-cell/float(S)+.5);
        vec2 root=cameraPosition.xz+(.5-f)*12.;
        vec2 index=floor(root*float(S)/12.+.5);
        float phase=random(index);
        root+=(vec2(phase,random(index.yx+9.))-.5)*20.2/float(S);
        float fade=1.-smoothstep(2.8,5.95,length(root-cameraPosition.xz));
        fade*=step(abs(root.x),52.46)*step(abs(root.y),34.96);
        float rough=texture2D(uNoise,root*.18).r;
        float lengthM=(.018+.044*phase)*(.64+.91*rough);
        lengthM*=.65+.35*smoothstep(.0,1.8,length((abs(root)-vec2(51.3,0.))*vec2(.98,.54)));
        float a=random(index*3.771)*6.283185;
        vec2 uv=root+mat2(cos(a),sin(a),-sin(a),cos(a))*position.xz+vec2(.006*sin(uClock*1.7+root.x*3.),0.)*position.y;
        blade=vec3(uv,.603+.32*phase+.327*position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(uv.x,.158+position.y*lengthM*fade,uv.y,1.);
      }`,
    fragmentShader:`
      uniform sampler2D uNoise;
      varying vec3 blade;
      ${pitchGLSL}
      void main(){
        vec3 c=fieldColor(blade.xy,.016)*vec3(.738,.581,.631);
        gl_FragColor=vec4(c*blade.z,1.);
      }`
  });
  const patch=new THREE.Mesh(geo,mat);
  patch.frustumCulled=false;
  group.add(patch);
  world.updaters.push(()=>{
    const p=world.camera.position;
    patch.visible=Math.abs(p.x)<58&&Math.abs(p.z)<41&&p.y<6;
    if(world.football)shared.uFootball.value.copy(world.football);
  });
}
// The running surface is a series of old repairs. Weeds take root along
// the expansion joints, mostly on the unused strips beyond each goal.
export function apronSurface(world,group){
  const material=new THREE.MeshLambertMaterial({color:0xffffff});
  material.onBeforeCompile=sh=>{
    sh.uniforms.uNoise=shared.uNoise;sh.uniforms.uRelief=shared.uRelief;
    sh.vertexShader='varying vec2 pathP;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      pathP=(modelMatrix*vec4(position,1.)).xz;
    `);
    sh.fragmentShader='uniform sampler2D uNoise,uRelief; varying vec2 pathP;\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=pathP;
      vec4 a=texture2D(uNoise,p*.041),b=texture2D(uNoise,p*.355);
      vec2 shift=(a.rb-.5)*.133+(b.gr-.5)*.022;
      vec2 cut=abs(fract((p+shift)/vec2(4.92,3.45)+.5)-.5)*vec2(4.92,3.45);
      float crack=min(cut.x,cut.y);
      float aa=min(.095,.008+fwidth(crack)*.58);
      float seam=1.-smoothstep(.007-aa,.012+aa,crack);
      vec4 grit=texture2D(uRelief,p*.52);
      vec4 sand=texture2D(uNoise,p*2.18);
      float d=texture2D(uRelief,(p+shift)*.152).b;
      float scab=smoothstep(.452,.536,.5*a.a+.31*b.b+.19*b.r);
      vec3 col=mix(vec3(.084,.078,.071),vec3(.151,.137,.109),scab*.48+.36*a.r);
      float border=min(abs(abs(p.x)-52.5),abs(abs(p.y)-35.));
      float damp=smoothstep(.5,.86,b.r*.5+a.r*.5);
      float shoots=(1.-smoothstep(.013,.12+.121*b.r,crack))*smoothstep(.43,.72,a.r*.68+.32*b.r);
      // Asphalt patches are feathered at the boundaries of individual
      // pours. Only cracks reaching the surface hold moss or grass.
      vec2 bay=floor((p+shift)/vec2(4.92,3.45)+.5);
      float repair=fract(sin(dot(bay,vec2(117.1,48.21)))*918.71);
      vec4 tar=texture2D(uNoise,p*.096+.021*a.rb);
      float flake=smoothstep(.478,.59,tar.b*.5+.24*b.r+.26*grit.r);
      col*=.91+.14*repair+.077*flake;
      col*=.47+.416*grit.g+.34*sand.g+.23*b.r+.147*a.b;
      col*=1.-.34*seam-.5*d*smoothstep(.23,.58,tar.r)-.21*damp;
      shoots*=.42+.53*tar.a;
      col=mix(col,vec3(.077,.084,.049)*(.56+.73*sand.g),d*flake*.64);
      col=mix(col,vec3(.083,.143,.026)*(.61+.96*b.r),.78*shoots);
      col*=.67+.33*smoothstep(0.,.19,border);
      float entry=1.-smoothstep(0.,.88,length(max(vec2(0.),abs(p-vec2(-98.,0.))-vec2(2.,3.47))));
      float shell=1.-smoothstep(0.,.61,abs(p.y+25.)+.08*a.r);
      shell*=smoothstep(-103.,-101.,p.x)*(1.-smoothstep(-79.,-77.,p.x));
      col*=1.-.51*entry-.34*shell;
      diffuseColor.rgb=col;
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.061,.077,.098);
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=>'ground-apron';
  const path=new THREE.Mesh(new THREE.PlaneGeometry(196,92),material);
  path.rotation.x=-Math.PI/2;path.position.set(-9,.1,0);path.receiveShadow=true;
  group.add(path);
  const rng=mulberry32(15033),positions=[],colours=[];
  for(let i=0;i<(world.quality.lowPower?390:840);i++){
    const x=rng()*175-88,z=rng()*88-44;
    if(Math.abs(x)<53&&Math.abs(z)<35.43||x< -51&&z< -15||Math.abs(x)>79&&Math.abs(z)<6)continue;
    const along=rng()<.58,a=along?x:Math.round(x/4.92)*4.92,b=along?Math.round(z/3.45)*3.45:z;
    const growth=rng()**2;
    for(let j=0;j<14;j++){
      const px=a+(rng()-.5)*(along?1.18:.099),pz=b+(rng()-.5)*(along?.095:1.18);
      const h=.02+rng()*.118*growth,dx=(rng()-.5)*.115,dz=(rng()-.5)*.103;
      positions.push(px-.016,.104,pz-.013,px+.014,.105,pz+.013,px+dx,.1+h,pz+dz);
      const tint=rng()*.8+.52;
      colours.push(.029,.038,.006,.044,.063,.016,.143*tint,.212*tint,.052*tint);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  const verge=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  group.add(verge);
}
