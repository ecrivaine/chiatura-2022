// A pair of basketballs, one set of leather and lighting parameters.
// All surface detail is anchored to the spinning ball in object space.
import * as THREE from 'three';
import { shared,lightingGLSL } from './daylight.js';
import { mulberry32 } from './util.js';

// A repeat covers about eight centimetres. Each moulded pebble has a
// slightly different crown and centre. The mip chain filters distant balls.
function mould(){
  const n=384,nx=38,ny=42,rng=mulberry32(8172);
  const texels=new Uint8Array(n*n*4);
  for(let i=0;i<nx*ny;i++){
    const row=Math.floor(i/nx);
    const x=(i%nx+.5*(row%2)+.33*(rng()-.5))*n/nx,y=(row+.28*(rng()-.5))*n/ny;
    const rx=4.22+rng()*.91,ry=4.07+rng()*.92,skew=.27*(rng()-.5),height=.77+.23*rng();
    for(let iy=Math.floor(y)-6;iy<=y+6;iy++)for(let ix=Math.floor(x)-6;ix<=x+6;ix++){
      const dy=(iy-y)/ry,dx=(ix-x)/rx+skew*dy;
      const d=1-dx*dx-dy*dy;
      if(d<=0)continue;
      const k=4*(((iy+n)%n)*n+(ix+n)%n);
      texels[k]=Math.max(texels[k],Math.round(255*height*d**.49));
    }
  }
  for(let i=0;i<n*n;i++){
    texels[i*4+1]=rng()*255;texels[i*4+3]=255;
  }
  const map=new THREE.DataTexture(texels,n,n);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.generateMipmaps=true;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.anisotropy=4;map.needsUpdate=true;
  return map;
}

export const handLight=lightingGLSL+`
vec3 surfaceLight(vec3 p,vec3 n,vec3 base,float sheen){
  vec3 view=normalize(cameraPosition-p);
  bool indoor=abs(p.z)<11.&&p.x< -113.;
  vec3 key=indoor?normalize(vec3(-.34,.72,.88)):uSun;
  vec3 fill=indoor?normalize(vec3(.7,.68,-.75)):normalize(vec3(.1,.88,-.26));
  vec3 bounce=mix(vec3(.236,.143,.096),vec3(.265,.311,.37),smoothstep(-.9,.8,n.y));
  if(!indoor)bounce+=vec3(.10,.13,.15);
  vec3 lit=base*(bounce+(indoor?vec3(.88,.765,.65):vec3(1.57,1.28,.92))*max(0.,dot(key,n))
    +vec3(.36,.4,.443)*max(0.,dot(fill,n)));
  float spec=pow(max(0.,dot(n,normalize(key+view))),23.);
  float rim=pow(1.-max(0.,dot(view,n)),3.)*smoothstep(-.76,.32,n.y);
  lit+=sheen*(vec3(.094,.074,.061)*spec+
     vec3(.044,.049,.056)*(rim+pow(max(0.,dot(n,normalize(fill+view))),39.)));
  return lit+base*lamp(p,n);
}`;

export function basketballMaterial(){
  const touch=Array.from({length:6},()=>new THREE.Vector4(0,0,0,0));
  return new THREE.ShaderMaterial({
    uniforms:{...shared,uGrain:{value:mould()},uTouch:{value:touch}},
    vertexShader:`
      varying vec3 vP,vN,vLocal;
      void main(){
        vLocal=normal;vN=mat3(modelMatrix)*normal;
        vP=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }`,
    fragmentShader:handLight+`
      uniform sampler2D uGrain;
      uniform vec4 uTouch[6];
      varying vec3 vP,vN,vLocal;
      vec2 pebble(vec3 p){
        vec3 a=pow(abs(p),vec3(6.));
        a/=a.x+a.y+a.z;
        return a.x*texture2D(uGrain,p.yz*1.49).rg+
          a.y*texture2D(uGrain,p.zx*1.49).rg+a.z*texture2D(uGrain,p.xy*1.49).rg;
      }
      float channels(vec3 p){
        // Two perpendicular great circles and the two curved side panels.
        float x=abs(p.x),y=abs(p.y);
        vec3 slope=vec3(sign(p.x),-.92*p.y,0.);
        float bend=abs(x-.505-.46*y*y)/max(.25,length(slope-dot(slope,p)*p));
        return min(min(x,y),bend);
      }
      void main(){
        vec3 p=normalize(vLocal),n=normalize(vN);
        vec2 grain=pebble(p);
        vec3 stain=texture2D(uNoise,p.xy*.161+p.z*vec2(.137,-.098)+.63).rba;
        vec2 scuff=texture2D(uNoise,p.zy*.54+p.x*vec2(.33,.647)).rg;
        float seam=channels(p);
        float px=clamp(length(fwidth(p))*.28,.001,.11);
        float groove=1.-smoothstep(.017-px,.021+px,seam);
        float welting=smoothstep(.015,.042,seam);
        float lip=1.-smoothstep(.003,.013+px,abs(seam-.033));
        float wear=smoothstep(.48,.76,stain.r*.62+scuff.r*.38);
        // Small dark inflation valve, seated between the panel lines.
        float vent=distance(p,normalize(vec3(-.285,-.542,.794)));
        float black=1.-smoothstep(.031-px,.033+px,vent);
        float height=.00043*grain.r*welting*(1.-.51*wear)+.00145*welting-.00035*black;
        vec3 dx=dFdx(vP),dy=dFdy(vP);
        vec3 x=cross(dy,n),y=cross(n,dx);
        float det=dot(dx,x);
        vec3 detailed=normalize(abs(det)*n-sign(det)*(dFdx(height)*x+dFdy(height)*y));
        n=normalize(mix(n,detailed,1.-smoothstep(.014,.074,px)));
        vec3 mainColour=mix(vec3(.323,.076,.021),vec3(.61,.157,.038),stain.b);
        mainColour*=.87+.18*stain.r+.1*stain.g;
        mainColour*=.81+.32*grain.r+.085*(grain.g-.5);
        mainColour=mix(mainColour,vec3(.545,.274,.14),wear*.42);
        mainColour*=.78+.22*welting+.072*lip;
        vec3 rubber=vec3(.017,.012,.008)*(.72+stain.g*.51+grain.g*.2);
        vec3 colour=mix(mainColour,rubber,max(groove,black));
        colour*=.26+.74*smoothstep(.005-px,.014+px,vent);
        float contact=1.;
        for(int i=0;i<6;i++){
          float gap=max(0.,distance(vP,uTouch[i].xyz)-uTouch[i].w);
          contact*=1.-.56*exp(-gap*gap*12800.);
        }
        float floorY=abs(vP.z)<11.?8.:.13;
        contact*=.43+.57*smoothstep(.0,.041,vP.y-floorY);
        gl_FragColor=vec4(contact*surfaceLight(vP,n,colour,(.36+.52*grain.r)*(1.-.74*groove)),1.);
      }`
  });
}
