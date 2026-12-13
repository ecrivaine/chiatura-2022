// Each load has a distinct crest, broad apron and a lower fan against
// the retaining wall. Heights are measured on the triangles used for
// drawing, including the cuts left by slipping ore.
import * as THREE from 'three';
import { fbm, mulberry32, smoothstep } from '../util.js';

const noise=(x,z,n=3)=>fbm(x,z,n)*2-.5;

export function stockpile(group,phys,terrain,settings,stone,material,small){
  const [x,z,width,depth,h,seed]=settings;
  const rng=mulberry32(seed),main=seed===512;
  const samples=(main?6.55:h>4?5.12:6.03)*(small?.57:1);
  const nx=Math.ceil(width*samples),nz=Math.ceil(depth*samples);
  const geo=new THREE.PlaneGeometry(width,depth,nx,nz);
  geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position,colors=new Float32Array(pos.count*3);
  // x, z, top, radii, width of flat crown, relative lightness.
  // The double crown and dark forebank are visible between the engines
  // in 17:38:24. Other tips are offset so their gullies don't line up.
  const loads=main?[
    [-.071,-.076,.911,.319,.51,.201,1.04],[.051,-.062,.842,.32,.508,.264,.82],
    [.276,.006,.78,.241,.428,.128,.96],[-.294,-.073,.529,.204,.368,.061,.76],
    [-.292,.287,.372,.208,.22,.287,.65],[-.176,.28,.389,.169,.236,.257,.79],
    [-.067,.309,.334,.153,.183,.239,.72],[.098,.294,.354,.183,.205,.232,1.12],
    [.278,.26,.31,.172,.176,.117,.89],[.368,.183,.239,.118,.178,.183,.74]
  ]:[
    [-.144,-.067,.86,.306,.449,.131,.76],[.071,-.012,1,.309,.49,.106,1.04],
    [.256,.036,.614,.225,.371,.082,.82],[-.269,.161,.419,.216,.323,.169,.94],
    [.127,.236,.352,.257,.225,.157,.74]
  ];
  const tips=loads.map(([cx,cz,high,wx,wz,cap,tone])=>({
    cx:cx+(main?0:(rng()-.5)*.088),cz:cz+(main?0:(rng()-.5)*.069),
    high,wx,wz,cap,tone,phase:rng()*6.28,cuts:Math.round(8+rng()*10)
  }));
  for(let j=0;j<pos.count;j++){
    const u=pos.getX(j),v=pos.getZ(j),px=x+u,pz=z+v;
    const a=u/width,b=v/depth;
    const large=noise(px*.32,pz*.32),medium=noise(px*1.1,pz*1.1),crust=noise(px*3.2,pz*3.2,2);
    let peak=0,shade=.81;
    for(const tip of tips){
      const {cx,cz,high,wx,wz,cap,tone,phase,cuts}=tip;
      const dx=(a-cx)/wx,dz=(b-cz)/wz;
      const r=Math.sqrt(dx*dx+dz*dz);
      if(r>1.27)continue;
      const ang=Math.atan2(dz,dx),phi=ang+phase;
      const trace=phi*cuts+.58*Math.sin(5*phi+2.33*r)+.34*r+.55*large+.39*medium;
      const furrow=Math.max(0,Math.cos(trace))**6;
      const rill=Math.max(0,Math.sin(2.39*trace+.88*Math.sin(ang*13)))**4;
      const swell=.024*Math.sin(3*phi)+.017*Math.sin(7*phi+r)+.052*large;
      const radius=r*(1+swell)+.008*medium;
      const incline=smoothstep(cap*.81,cap+.113,radius);
      const slope=Math.max(0,radius-cap)/(1-cap);
      const crest=high*h*(1-slope-.033*dx-.024*dz);
      const incision=(.046*furrow+.029*rill)*incline*Math.min(2.42,h*high*.41);
      const slump=.059*Math.sin(trace*.573+.48)*incline+.15*large+.056*medium;
      const height=crest+(slump-incision)*Math.min(1,h/3);
      if(height<=0)continue;
      const blend=Math.max(0,.216-Math.abs(peak-height));
      if(height>peak)shade=tone*(1.-incline*(.167*furrow+.097*rill)+.045*Math.sin(4.68*phi+phase));
      peak=Math.max(peak,height)+blend*blend/.864;
    }
    const edge=.5-Math.max(Math.abs(a),Math.abs(b));
    const taper=smoothstep(0,.053,edge);
    // A loader has sheared the lower face, leaving shelves with
    // crumbling lips. Make the edge follow the tip, not a contour line.
    if(main&&v>6.8){
      const cut=10.367+1.22*Math.sin(.226*u+.1)+.43*Math.sin(.872*u)+.66*medium;
      const ledge=smoothstep(-.32,.238,v-cut);
      const cap=1.377+.4*large+.163*medium+.097*Math.sin(2.01*u)+.43*Math.cos(.77*u);
      const removed=Math.min(1.37,Math.max(0,peak-cap))*ledge*smoothstep(-17.,-9.,u)*(1-smoothstep(8.,12.,u));
      peak-=removed;
      shade*=1.-.142*removed;
    }
    const fragments=(.123*crust+.063*medium+.075*(rng()-.5))*smoothstep(0,.24,peak);
    const y=(peak+fragments)*taper-.075;
    pos.setY(j,terrain.heightAt(px,pz)+y);
    const mix=shade*(.96+.263*large+.22*crust+.158*(rng()-.5))*(.72+.28*smoothstep(0,.59,y));
    colors[3*j]=.168*mix;
    colors[3*j+1]=(.145+.015*medium)*mix;
    colors[3*j+2]=(.121+.028*(1-shade)+.014*large)*mix;
  }
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.name='ore bank '+seed;mesh.position.set(x,0,z);
  mesh.receiveShadow=mesh.castShadow=true;
  group.add(mesh);
  const x0=x-width/2,z0=z-depth/2;
  function sample(px,pz) {
    const gx=(px-x0)*nx/width,gz=(pz-z0)*nz/depth;
    const i=Math.max(0,Math.min(nx-1,Math.floor(gx))),k=Math.max(0,Math.min(nz-1,Math.floor(gz)));
    const f=gx-i,t=gz-k,idx=k*(nx+1)+i;
    const a=pos.getY(idx),b=pos.getY(idx+1),c=pos.getY(idx+nx+1),d=pos.getY(idx+nx+2);
    return f+t<=1?a+(b-a)*f+(c-a)*t:d+(c-d)*(1-f)+(b-d)*(1-t);
  }
  phys.addSurface(x0,x0+width,z0,z0+depth,sample);
  // Fractured pieces tend to run down into pockets. An irregular tail
  // of smaller fragments continues from each larger stone down slope.
  const count=Math.ceil((small?.48:1)*width*depth*(main?3.78:1.32));
  for(let i=0;i<count;i++){
    const u=x0+width*rng(),v=z0+depth*rng(),y=sample(u,v);
    if(y<.029||rng()<.52*y/h)continue;
    const gx=sample(u-.063,v)-sample(u+.063,v);
    const gz=sample(u,v-.063)-sample(u,v+.063);
    const ang=Math.atan2(gz,gx),c=Math.cos(ang),s=Math.sin(ang);
    const size=(.028+.113*rng()**2.37)*(1.15-.44*y/h);
    const num=1+Math.floor(rng()*5.8);
    for(let k=0;k<num;k++){
      const r=k?size*(.16+.63*rng()):size;
      const d=k?size*(1.04+3.4*rng()):0,t=k?size*(rng()-.5)*2.41:0;
      const xx=u+d*c-t*s,zz=v+d*s+t*c;
      if(xx<x0||xx>x0+width||zz<z0||zz>z0+depth)continue;
      const level=sample(xx,zz);
      if(level>.003)stone(xx,level-r*.076,zz,r,true);
    }
  }
}

// Trace the actual wet/dry boundary of all the tips in one plan.
// A narrow band anchors the foot. A wider band carries loose fines
// out of the footprint, including the gap in the retaining wall.
export function oreFootprints(surfaces,terrain){
  const w=1152,h=384,source=new Uint8Array(w*h),tmp=new Uint8Array(w*h),data=new Uint8Array(w*h*2);
  for(const s of surfaces){
    const x0=Math.max(0,Math.ceil((s.x0+424)*6)),x1=Math.min(w-1,Math.floor((s.x1+424)*6));
    const z0=Math.max(0,Math.ceil((s.z0-8)*6)),z1=Math.min(h-1,Math.floor((s.z1-8)*6));
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const x=i/6-424,z=j/6+8;
      const rise=s.heightAt(x,z)-terrain.heightAt(x,z);
      source[j*w+i]=Math.max(source[j*w+i],Math.round(smoothstep(.002,.26,rise)*255));
    }
  }
  for(let band=0;band<2;band++){
    const r=band===0?3:14,d=r*2+1;
    for(let j=0;j<h;j++){
      let acc=0;
      for(let i=0;i<w;i++){
        const addr=j*w+i;
        if(i+r<w)acc+=source[addr+r];
        if(i>r)acc-=source[addr-r-1];
        tmp[addr]=Math.round(acc/d);
      }
    }
    for(let i=0;i<w;i++){
      let acc=0;
      for(let j=0;j<h;j++){
        const addr=j*w+i;
        if(j+r<h)acc+=tmp[addr+w*r];
        if(j>r)acc-=tmp[addr-w*(r+1)];
        data[addr*2+band]=Math.round(acc/d);
      }
    }
  }
  const tex=new THREE.DataTexture(data,w,h,THREE.RGFormat);
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
