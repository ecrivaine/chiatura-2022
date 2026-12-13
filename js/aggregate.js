// Packed aggregate, from stone dust to fractured centimetre chips.
// Store face tone, two components of the face normal and local relief.
// The mip chain integrates the gaps and bevels at a distance instead
// of turning each grit highlight into a single flickering pixel.
import * as THREE from 'three';
import { mulberry32 } from './util.js';

export function aggregateMap(){
  const size=1024,mask=size-1;
  const bytes=new Uint8Array(size*size*4),rng=mulberry32(719671);
  for(let k=0;k<bytes.length;k+=4){
    bytes[k]=42+53*rng();
    bytes[k+1]=bytes[k+2]=128;bytes[k+3]=16;
  }
  // Intersect two oblique cuts with the four edges of each sliver.
  // A pitched top face breaks into a bevel along the nearest cut.
  function bed(count,min,max){
    for(let n=0;n<count;n++){
      const x0=rng()*size|0,y0=rng()*size|0;
      const r=min+(max-min)*rng()**1.8;
      const shape=.35+.63*rng(),theta=6.283*rng(),c=Math.cos(theta),s=Math.sin(theta);
      const k1=.74+.51*rng(),k2=.71+.51*rng();
      const left=.51+.44*rng(),right=.57+.4*rng();
      const slopeX=(rng()-.5)*.86,slopeY=(rng()-.5)*.91;
      const depth=.52+.42*rng(),tone=.29+.53*rng(),maxI=Math.ceil(1.29*r);
      for(let y=-maxI;y<=maxI;y++)for(let x=-maxI;x<=maxI;x++){
        const u=(x*c+y*s)/r,v=(y*c-x*s)/(r*shape);
        if(Math.abs(v)>1.04||Math.abs(u)>1.04)continue;
        let d=u<0?-u/left:u/right,du=u<0?-1:1,dv=0;
        if(Math.abs(v)>d){d=Math.abs(v);du=0;dv=Math.sign(v);}
        if(Math.abs(.64*u+.76*v)*k1>d){
          d=Math.abs(.64*u+.76*v)*k1;du=.64*Math.sign(.64*u+.76*v);dv=du*1.19;
        }
        if(Math.abs(.77*u-.63*v)*k2>d){
          d=Math.abs(.77*u-.63*v)*k2;du=.77*Math.sign(.77*u-.63*v);dv=-du*.82;
        }
        d+=.064*(rng()-.5);
        if(d>1)continue;
        const i=4*(((y+y0)&mask)*size+((x+x0)&mask));
        const top=.82-u*slopeX*.48-v*slopeY*.48,rim=(1-d)*2.21;
        const h=Math.min(top,rim)*depth;
        if(bytes[i+3]>h*219+9)continue;
        if(top<rim){du=slopeX;dv=slopeY;}else{du*=.87;dv*=.87;}
        const ax=du*c-dv*s,ay=du*s+dv*c;
        bytes[i]=Math.min(255,255*tone*(.59+.41*Math.min(1,h*3.36))*(.92+rng()*.16));
        bytes[i+1]=128+ax*99;bytes[i+2]=128+ay*99;
        bytes[i+3]=Math.min(255,h*219+9);
      }
    }
  }
  bed(49000,1,3.88);bed(18500,3.2,8.5);bed(4160,5,17);bed(609,12,28);
  const map=new THREE.DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.generateMipmaps=true;map.anisotropy=4;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipMapLinearFilter;
  map.needsUpdate=true;
  return map;
}

export const stoneFields=/* glsl */`
uniform sampler2D uAggregate;
// Two incommensurate scales, the second rotated by 53 degrees. Return
// the slopes in one coordinate frame as well as tone and crevice depth.
vec4 grainFaces(vec2 p,float coarse){
  mat2 rot=mat2(.6,.8,-.8,.6);
  vec4 a=texture2D(uAggregate,p);
  vec4 b=texture2D(uAggregate,rot*p*2.457+vec2(.21,.41));
  a.gb-=.502;
  b.gb=(b.gb-.502)*rot;
  return mix(b,a,coarse);
}
vec3 grainNormal(vec3 n,vec2 face,float amount){
  vec3 shear=vec3(face.x,0.,face.y);
  return normalize(n+(shear-n*dot(n,shear))*amount);
}
`;

// Distinguish the heap material from loose stones and mineral collectibles.
// Alluvial streaks and compaction bands are larger than the chips, and
// remain visible from the service road after the grain mips have blended.
export const bankLayer=/* glsl */`
#elif defined(SPOIL)
  vec2 slopeUV=P.xz-vec2(.22,.67)*P.y;
  vec4 broadDust=texture2D(uNoise,P.xz*.036+P.y*.006);
  vec4 windrow=texture2D(uNoise,slopeUV*vec2(.27,.052)+.014*(broadDust.rb-.5));
  vec4 sift=texture2D(uNoise,slopeUV*.471);
  vec2 band=vec2(P.x+.47*P.z,3.24*P.y+1.08*broadDust.r+.33*windrow.b);
  float ledge=texture2D(uNoise,band*vec2(.018,.084)).b;
  float wash=.38*windrow.b+.33*windrow.r+.18*sift.r+.11*broadDust.r;
  float runoff=smoothstep(.55,.79,wash)*smoothstep(.06,.54,1.-N.y);
  float coarse=smoothstep(.29,.69,.29*windrow.b+.39*broadDust.b+.32*sift.b);
  vec4 cut=grainFaces((slopeUV+.053*(broadDust.rb-.5))*.113,.59+.31*coarse);
  vec4 sand=texture2D(uAggregate,slopeUV*.574+vec2(.32,.117));
  float cracks=smoothstep(.51,.75,ledge*.34+wash*.66);
  float face=clamp(.88+1.85*(cut.r-.39)+.76*(cut.a-.29)+.82*(sand.r-.39)+.31*(sand.a-.3),.35,1.83);
  float grade=.912+.19*windrow.r+.16*(ledge-.5)+.17*(broadDust.r-.5);
  vec3 stone=vColor.rgb;
  float recesses=smoothstep(.21,.5,cut.a)*smoothstep(.21,.63,windrow.b);
  stone*=grade*face*(1.-.24*runoff-.124*cracks+.139*recesses);
  stone*=.89+.17*sift.r+.22*(sift.g-.5);
  stone*=mix(vec3(.89,.88,.88),vec3(1.069,1.056,1.034),broadDust.a);
  stone+=vec3(.052,.041,.029)*smoothstep(.59,.77,cut.r)*(.38+.62*coarse);
  diffuseColor.rgb=stone*(.54+.46*smoothstep(.0,.51,P.y+.179*(sift.r-.5)));
  N=grainNormal(N,cut.gb+.53*(sand.gb-.502),1.23);
  roughnessFactor=.99;
  reliefHeight=.010*cut.a+.0026*sand.a-.019*runoff+.0026*sift.r;
`;
