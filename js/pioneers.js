// Vegetation rooted in mortar joints or in the outside shoulder of a
// siding. A clump is a small mesh, so it has a different silhouette when
// seen from above, from the track or at the foot of the stairs.
import * as THREE from 'three';
import { inPassage } from './passage.js';
import { mulberry32, fbm } from './util.js';
import { shared } from './daylight.js';

// The signed fold in util.hash2 gives fbm a 0..0.5 range. Rescale
// only the local density samples, keeping the terrain seed unchanged.
function spray(kind){
  const rng=mulberry32(20587+kind),p=[],rgb=[];
  const v=(pt,f)=>{p.push(...pt);rgb.push(f,f,f);};
  // Narrow stalks and folded leaves. The crease is brighter on one edge.
  function blade(a,y,h,len,w,origin=[0,0],tone=1){
    const dx=Math.cos(a),dz=Math.sin(a);
    const pt=(u,l,z)=>[origin[0]+dx*u-dz*w*l,y+h*z,origin[1]+dz*u+dx*w*l];
    const left=pt(len*.36,-1,.72),right=pt(len*.36,1,.64),tip=pt(len,0,1);
    v(pt(0,-.42,0),.16);v(pt(0,.42,0),.18);v(left,.88*tone);
    v(left,.88*tone);v(pt(0,.42,0),.18);v(right,.59*tone);
    v(left,.88*tone);v(right,.59*tone);v(tip,1.24*tone);
  }
  const count=kind===2?5:kind===1?9:14;
  for(let i=0;i<count;i++){
    const a=rng()+i*2.4,b=.26+rng()*.66,s=.24+rng()*.47;
    blade(a,0,b,s,kind===0?.011+.019*rng():.013,[rng()*.39-.19,rng()*.32-.16],.64+.45*rng());
  }
  if(kind===2){
    const dx=.43*rng()-.14,dz=rng()*.26;
    for(let i=0;i<2;i++){
      const t=i*Math.PI/2;
      v([-.017*Math.cos(t),0,-.017*Math.sin(t)],.23);
      v([.017*Math.cos(t),0,.017*Math.sin(t)],.25);v([dx,1.056,dz],.89);
    }
    for(let i=0;i<11;i++){
      const a=i*2.399,y=.21+i*.076,len=(.51-.32*y)*(.63+.4*rng());
      blade(a,y,.033+rng()*.177,len,.034+rng()*.048,[dx*y,dz*y],.87+y*.48);
    }
  }else if(kind===1){
    for(let i=0;i<3;i++){
      const a=i*2.2,d=.39*rng()+.093;
      const x=d*Math.cos(a),z=d*Math.sin(a),h=.71+.42*rng();
      v([-.01,0,-.005],.18);v([.01,0,.009],.27);v([x*1.07,h*1.07,z*1.07],1.26);
      for(let j=0;j<4;j++){
        const f=.889+j*.039;
        v([x*f,h*f,z*f],.85);v([x*f+(j%2?.028:-.017),h*f+.046,z*f+.019],1.18);
        v([x*f+(.5-j%2)*.043,h*f+.078,z*f-.014],1.44);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  return geo;
}

function plant(g,world,bank,lists){
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uClock=shared.uClock;
    shader.vertexShader='uniform float uClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 centre=(modelMatrix*instanceMatrix)[3].xz;
      float phase=dot(centre,vec2(.79,.39))+.91*uClock;
      float wind=.046*sin(phase)+.024*sin(1.86*phase+uClock*.34);
      transformed.x+=position.y*position.y*wind;
    `);
  };
  const obj=new THREE.Object3D(),tint=new THREE.Color(),group=new THREE.Group();
  lists.forEach((items,k)=>{
    const mesh=new THREE.InstancedMesh(spray(k),material,items.length);
    items.forEach(([x,y,z,w,h,ry,colour,value],i)=>{
      obj.position.set(x,y-.014,z);obj.scale.set(w,h,w);obj.rotation.y=ry;obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,tint.set(colour).multiplyScalar(value));
    });
    mesh.name=bank?'plants along the ballast':'plants between tiers';
    group.add(mesh);
  });
  g.add(group);
  world.updaters.push(()=>{
    const {x,z}=world.camera.position;
    group.visible=bank?x< -161&&z> -21:Math.abs(x)<155&&Math.abs(z)<150;
  });
}

export function terraceGrowth(world,g,spec,side){
  const low=world.quality.lowPower,random=mulberry32(17641+side),lists=[[],[],[]];
  const {z0,rows,rise,depth,len}=spec;
  for(let j=0;j<rows-1;j++){
    const y=.35+rise*(j+.5),shelter=side>0&&j>=11;
    if(shelter&&j>14)continue;
    for(let i=0;i<(low?52:111);i++){
      const x=(random()-.5)*(len-1),z=z0+(j+1)*depth;
      if(Math.abs(x-Math.round(x/28)*28)<1.41)continue;
      const colony=2*fbm(.311*x,.43*z,3);
      if(colony<(shelter?.63:side>0?.411:.37))continue;
      const width=.45+.65*random();
      const density=(low?1.82:3.23)*(.55+random());
      for(let k=0;k<density;k++){
        const u=x+(random()-.5)*width;
        const t=random(),kind=t<.113?2:t<.42?1:0;
        const lip=random()<.22;
        const v=side*(z-(lip?depth-.119:.061)-random()*.119);
        if(side>0&&j<12&&inPassage(u,v,.11))continue;
        const h=(.075+.31*random()**1.64)*(kind===2?1.51:1)*(shelter?.47:1)*(.77+.51*colony);
        const col=kind===2?0x91a540:kind===1?0xb29966:random()<.5?0x7d863d:0x69793c;
        lists[kind].push([u,y,v,.146+h*.52,h,6.28*random(),col,(.51+random()*.94)*(shelter?.51:1)]);
      }
    }
  }
  plant(g,world,false,lists);
}

export function sidingGrowth(g,world){
  const lists=[[],[],[]],rand=mulberry32(37291);
  for(const r of world.phys.railBed){
    if(r.x> -227||r.x< -414)continue;
    const green=r.z>83;
    const n=r.half*(green?37:15)*(world.quality.lowPower?.45:1);
    for(let j=0;j<n;j++){
      const along=(rand()*2-1)*r.half;
      const offset=(rand()<.5?1:-1)*(1.17+(green?1.777:1.05)*rand()**1.33);
      const x=r.x+r.dx*along-r.dz*offset,z=r.z+r.dz*along+r.dx*offset;
      if(Math.abs(x+296)<1.73&&z>73.4&&z<76.6)continue;
      const colony=2*fbm(x*.59,z*.83,3);
      if(colony<(green?.316:.49))continue;
      const type=rand(),kind=type<.076?2:type<.28?1:0;
      const h=.061+(green?.329:.28)*rand()**1.37;
      const c=kind===2?0x7c943a:kind===1?0xb39c65:rand()<.5?0x647635:0x515e2b;
      lists[kind].push([x,world.terrain.heightAt(x,z),z,.14+.77*h,h,rand()*6.28,c,.37+.57*rand()]);
    }
  }
  plant(g,world,true,lists);
}
