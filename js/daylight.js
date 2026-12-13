// One set of window dimensions drives the masonry, cast light and mist.
// Light travels east and north across the south-facing windows.
import * as THREE from 'three';
import { buildRelief } from './relief.js';
import { mulberry32 } from './util.js';

export const bay = { first:-157, step:5, count:9, r:1.74, bottom:1.52, spring:5.06, z:9.56 };
export const sun = new THREE.Vector3(-1.28, .435, 1).normalize();

function makeNoise() {
  // Periodic, mip-filtered noise. R = fractal weathering, G = fine grit,
  // B = soft variations in plaster, A = independent low-frequency noise.
  const rng = mulberry32(11823), n = 512, pixels = new Uint8Array(n*n*4);
  const vals = Float32Array.from({length:n*n},rng);
  const f = t => t*t*(3-2*t);
  function interp(x,y,s) {
    const i=x>>0, j=y>>0, u=f(x-i),v=f(y-j);
    const a=j*n,b=((j+1)%s)*n,k=(i+1)%s;
    return (vals[a+i]*(1-u)+vals[a+k]*u)*(1-v)+(vals[b+i]*(1-u)+vals[b+k]*u)*v;
  }
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
    let a=0;
    const i=(y*n+x)*4;
    for(let k=0;k<7;k++){
      const size=8<<k, p=interp(x*size/n,y*size/n,size);
      if(!k)pixels[i+3]=p*255;
      if(k===2)pixels[i+2]=p*255;
      a+=(p-.5)*Math.pow(.71,k);
    }
    pixels[i]=Math.max(0,Math.min(255,128+a*122));
    pixels[i+1]=vals[i/4]*255;
  }
  const t=new THREE.DataTexture(pixels,n,n);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipMapLinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;
  return t;
}

// A repeatable strip of nine different leaded glass panels. The transmission
// mask is also used by the volume integrator and the diffuse lighting bake.
function makeGlass() {
  const c=document.createElement('canvas');
  c.width=4096;c.height=768;
  const ctx=c.getContext('2d'), rng=mulberry32(2586);
  ctx.fillStyle='black';ctx.fillRect(0,0,c.width,c.height);
  ctx.scale(c.width/45,-c.height/8);ctx.translate(0,-8);
  for(let i=0;i<bay.count;i++){
    ctx.save();
    ctx.translate(2.5+5*i,0);
    const {bottom:b,spring:s,r}=bay;
    ctx.beginPath();ctx.moveTo(-r,b);ctx.lineTo(-r,s);
    ctx.arc(0,s,r,Math.PI,0,true);ctx.lineTo(r,b);ctx.closePath();ctx.clip();
    ctx.fillStyle='#eee';ctx.fillRect(-2,b,4,6);
    for(let a=0;a<6;a++) for(let k=0;k<10;k++){
      const bright= Math.floor(142+110*rng()+(k>3?15:0));
      ctx.fillStyle='rgb('+bright+','+bright+','+bright+')';
      ctx.fillRect(-r+a*r/3,b+k*.59,r/3+.005,.6);
    }
    // Foliage and boughs just beyond the glass diffuse the sunlight.
    function branch(x,y,len,ang,depth){
      const ex=x+Math.cos(ang)*len, ey=y+Math.sin(ang)*len;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);
      ctx.strokeStyle='rgba(10,13,8,.66)';ctx.lineWidth=.013+len*.06;ctx.stroke();
      if(depth>0) {
        for(let j=-1;j<=1;j+=2)branch(ex,ey,len*(.59+rng()*.26),ang+j*(.15+rng()*.74),depth-1);
      } else for(let j=0;j<36;j++){
        ctx.fillStyle='rgba(12,15,8,'+(.12+rng()*.68)+')';
        ctx.beginPath();ctx.ellipse(ex+(rng()-.5)*.7,ey+(rng()-.5)*.6,.02+rng()*.091,.01+rng()*.035,rng()*5,0,7);ctx.fill();
      }
    }
    branch(i%2?2:-2,.6,1.3+rng()*.9,Math.PI*.5+(i%2?1:-1)*rng()*.7,5);
    if(i%3!==1)branch(-2.3,1+rng()*3.3,1.15,.4+rng(),4);
    for(let j=0;j<230;j++){
      ctx.fillStyle='rgba(55,43,32,'+rng()*.29+')';
      ctx.fillRect(rng()*3.6-1.8,1.4+rng()*5.2,.008+rng()*.03,.03+rng()*.59);
    }
    ctx.fillStyle='#060606';
    for(let a=1;a<=5;a++)ctx.fillRect(-r+a*r/3-.022,b,.044,6);
    for(let k=1;k<=9;k++)ctx.fillRect(-r,b+k*.59-.022,2*r,.044);
    ctx.restore();
  }
  const t=new THREE.CanvasTexture(c);
  t.anisotropy=4;
  return t;
}

export const shared = {
  uRelief:{value:buildRelief()},uNoise:{value:makeNoise()},uGlass:{value:makeGlass()},uClock:{value:0},
  uSun:{value:sun},uTorch:{value:0},uAim:{value:new THREE.Vector3()},uEye:{value:new THREE.Vector3()},
};

export const lightingGLSL = /* glsl */ `
uniform sampler2D uNoise, uGlass;
uniform vec3 uSun, uEye, uAim;
uniform float uClock, uTorch;

vec2 glassUV(vec2 xy) {return (xy-vec2(-159.5,0.))/vec2(45.,8.);}
float transmittance(vec3 p, float lod) {
  vec2 q=glassUV(p.xy+(9.56-p.z)*uSun.xy/uSun.z);
  if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.)return 0.;
  return textureLod(uGlass,q,lod).r;
}

float archLight(vec3 p){
  vec2 q=p.xy+(75.25-p.z)*uSun.xy/uSun.z;
  float w=150./22.;
  float a=mod(q.x+75.,w)-w*.5;
  return (1.-smoothstep(1.97,2.08,length(vec2(a,max(0.,q.y-2.4)))))*step(abs(q.x),75.);
}
float lamp(vec3 p,vec3 n) {
  vec3 d=p-uEye;
  float r=length(d);
  float a=dot(normalize(d),uAim);
  float disk=smoothstep(.91,.956,a)*(.7+.3*smoothstep(.93,.987,a));
  return uTorch*(disk+.12*smoothstep(.72,.95,a))*max(0.,dot(-normalize(d),n))*12./(1.+.24*r*r);
}
`;
