// A linear, tileable material atlas. Red/green are the relief and colour of
// individual aggregate particles. Blue holds fissures, alpha holds small pits.
// Generated at native resolution once. No photographs or network resources.
import * as THREE from 'three';
import { mulberry32 } from './util.js';

export function buildRelief() {
  const n = 1024, mask = n - 1;
  const data = new Uint8Array(n * n * 4);
  const random = mulberry32(301702);
  const index = (x, y) => 4 * ((y & mask) * n + (x & mask));
  for (let k = 0; k < data.length; k += 4) {
    data[k] = 45 + random() * 32;
    data[k+1] = 88 + random() * 60;
    data[k+3] = 171 + random() * 84;
  }
  function grains(count, size, holes) {
    for (let i = 0; i < count; i++) {
      const x = random()*n|0, y = random()*n|0;
      const r = size * (.28 + .72 * random() ** 2);
      const angle = 6.283 * random(), a = Math.cos(angle)/r, b = Math.sin(angle)/r;
      const ratio = 1.05 + random()*1.16, max = Math.ceil(r);
      const value = 58 + 178 * random(), height = 65 + 120 * random();
      for (let j = -max; j <= max; j++) for (let l = -max; l <= max; l++) {
        const u = l*a + j*b, v = (j*a - l*b) * ratio;
        const d = Math.max(Math.abs(u), Math.abs(v), .71 * (Math.abs(u)+Math.abs(v))) + .085 * random();
        if (d > 1) continue;
        const k = index(x+l, y+j);
        if (holes) {
          data[k+3] = Math.min(data[k+3], Math.floor(18 + 182*d*d));
          continue;
        }
        const z = Math.max(0, 1 - d*d);
        const level = 43 + height * Math.sqrt(z);
        if (level < data[k] && d < .83) continue;
        data[k] = level;
        data[k+1] = Math.min(255, value * (.51 + .52 * Math.min(1, 4*z)) + random()*15);
      }
    }
  }
  grains(72000,3.8,false);
  grains(7600,10.3,false);
  grains(1110,19,false);
  grains(24000,2.3,true);
  grains(940,5.9,true);

  function fracture(x,y,angle,steps,width,depth) {
    const direction = angle;
    for (let j=0;j<steps;j++) {
      angle += (random()-.5)*1.06 + (direction-angle)*.22;
      const dx=Math.cos(angle), dy=Math.sin(angle);
      const length=3+(random()*12|0);
      const radius=width*(.55+.45*random())*(1-.72*j/steps);
      for(let k=0;k<length;k++){
        x+=dx; y+=dy;
        const reach=Math.ceil(radius+1);
        for(let i=-reach;i<=reach;i++)for(let l=-reach;l<=reach;l++){
          const px=(x|0)+i, py=(y|0)+l, off=index(px,py)+2;
          const distance=Math.sqrt((px-x)**2+(py-y)**2);
          const amount=Math.min(1,Math.max(0,radius+.75-distance));
          if(amount>0)data[off]=Math.max(data[off],amount*(170+85*random()));
        }
      }
      if (depth && random()<.105) fracture(x,y,angle+(random()<.5?-1:1)*(.55+random()),steps*.41,width*.59,depth-1);
    }
  }
  for(let i=0;i<20;i++)fracture(random()*n,random()*n,random()*6.28,12+random()*46,.71+random()*1.45,2);
  const texture=new THREE.DataTexture(data,n,n);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}

// Bump gradients in world metres. Bounded slopes keep silhouettes and grazing
// views stable under magnification. Keep this separate from albedo variation.
export const reliefGLSL=/* glsl */`
uniform sampler2D uRelief;
vec3 reliefNormal(vec3 p,vec3 n,float h){
  vec3 a=dFdx(p), b=dFdy(p);
  vec3 r1=cross(b,n), r2=cross(n,a);
  float det=dot(a,r1);
  vec3 slope=(r1*dFdx(h)+r2*dFdy(h)) * (sign(det)/max(1.e-10,abs(det)));
  return normalize(n-slope/max(1.,length(slope)*1.28));
}
float speckle(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}
float joinLines(vec2 uv,float width){
  vec2 s=abs(fract(uv+.5)-.5);
  vec2 aa=min(vec2(.49),fwidth(uv)*.55)+vec2(.0001);
  vec2 g=smoothstep(width-aa,width+aa,s);
  return mix(1.-g.x*g.y,0.,smoothstep(.18,.48,max(aa.x,aa.y)));
}
`;
