// The bucket hanger is suspended from the trolley: the wheel set follows
// the local tangent, the skip hangs under gravity. Opposing cars use separate
// tracks and turn in a semicircle at each station.
import * as THREE from 'three';
import { MINE } from '../config.js';
import { mulberry32 } from '../util.js';
import { Fabrication,collapse,paint } from './fabrication.js';

const flatAxis=new THREE.Vector3(0,1,0), turnWheel=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI/2);
const pivot=new THREE.Object3D();

function spokedWheel(r,rust,steel) {
  const parts=new THREE.Group(), work=new Fabrication();
  const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.067*r,7,32),rust);
  ring.rotation.y=Math.PI/2;
  parts.add(ring);
  const flange=ring.clone();
  ring.position.x=-r*.053;flange.position.x=r*.053;parts.add(flange);
  work.cyl(steel,0,0,0,r*.186,r*.45,0,0,Math.PI/2);
  work.cyl(rust,0,0,0,r*.125,r*.574,0,0,Math.PI/2);
  for(let i=0;i<4;i++)work.box(rust,0,0,0,r*.099,r*1.97,r*.072,0,i*Math.PI/4);
  work.flush(parts,{shadow:false});
  return collapse(parts,paint(0xffffff));
}

function skipPrototype(){
  const steel=paint(0x4e4440), orange=paint(0xa3552b), dark=paint(0x25262a), faded=paint(0x864b30);
  const gear=new Fabrication(),bucket=new Fabrication(),rock=new THREE.Group();
  // Four steel running rollers and two side cheeks.
  for(const z of [-.48,-.26,.26,.48]){
    gear.cyl(dark,0,.169,z,.138,.165,0,0,Math.PI/2);
    gear.cyl(orange,0,.169,z,.067,.246,0,0,Math.PI/2);
  }
  for(const k of [-1,1]){
    gear.box(steel,k*.119,.146,0,.041,.12,1.17);
    gear.link(steel,[k*.116,.183,.54],[k*.116,-.226,0],.042,.056);
    gear.link(steel,[k*.116,.183,-.54],[k*.116,-.226,0],.042,.056);
    bucket.link(steel,[0,0,0],[k*.756,-.939,0],.064,.076);
    bucket.link(faded,[k*.756,-.936,0],[k*.756,-1.986,0],.082,.089);
    bucket.cyl(dark,k*.739,-1.864,0,.111,.218,0,0,Math.PI/2);
    bucket.cyl(orange,k*.816,-1.864,0,.061,.112,0,0,Math.PI/2);
    // The four sides slope inwards toward the reinforced bottom plate.
    bucket.box(faded,k*.605,-1.898,0,.051,.959,1.586,0,0,-k*.173);
    bucket.box(faded,0,-1.899,k*.801,1.373,.951,.075,k*.155,0);
    for(let j=0;j<4;j++)bucket.cyl(dark,k*.71,-1.486,-.675+.45*j,.023,.039,0,0,Math.PI/2);
    bucket.box(orange,k*.698,-1.426,0,.071,.082,1.847);
    bucket.box(orange,0,-1.426,k*.89,1.415,.082,.074);
    bucket.box(dark,0,-2.331,k*.685,1.149,.071,.067);
    for(const s of [-1,1]){
      bucket.box(steel,k*.649,-1.897,s*.574,.051,.93,.038,0,0,-k*.171);
      bucket.box(steel,s*.52,-1.898,k*.842,.046,.932,.052,k*.13,0);
    }
  }
  bucket.box(dark,0,-2.344,0,1.134,.076,1.53);
  bucket.box(steel,0,-.933,0,1.515,.074,.071);
  bucket.cyl(dark,0,0,0,.103,.487,0,0,Math.PI/2);
  const base=new THREE.Group(), body=new THREE.Group();
  gear.flush(base,{shadow:false});bucket.flush(body,{shadow:false});
  const grain=new THREE.IcosahedronGeometry(1,0),rng=mulberry32(9751);
  for(let j=0;j<28;j++){
    const item=new THREE.Mesh(grain,j%3?dark:steel);
    const x=rng()-.5,z=(rng()-.5)*1.27;
    item.position.set(x,-1.455+.15*(1.-Math.hypot(x,z)),z);
    item.scale.set(.14+rng()*.11,.09+rng()*.12,.14+rng()*.1);
    item.rotation.set(rng(),rng(),rng());rock.add(item);
  }
  const mat=paint(0xffffff);
  return [collapse(base,mat),collapse(body,mat),collapse(rock,mat)];
}

function makeLoop(from,to,spacing,sag){
  const r=spacing/2;
  const dx=to.x-from.x,dz=to.z-from.z,L=Math.hypot(dx,dz);
  const dir=new THREE.Vector3(dx/L,0,dz/L), across=new THREE.Vector3(dir.z,0,-dir.x);
  const angle=Math.atan2(dx,dz);
  const tangent=(to.y-from.y)/L;
  const height=t=>from.y+(to.y-from.y)*t-4*sag*t*(1-t);
  // A small arc-length table makes the line speed independent of slope.
  const arc=[0];
  for(let i=1;i<=128;i++)arc.push(arc.at(-1)+Math.hypot(L/128,height(i/128)-height((i-1)/128)));
  const length=arc.at(-1),bend=Math.PI*r,total=length*2+bend*2;
  function point(t,offset,out){
    out.copy(from).addScaledVector(dir,t*L).addScaledVector(across,offset);
    out.y=height(t);
    return out;
  }
  function stateAt(d,out){
    d=((d%total)+total)%total;
    let yaw=angle,tilt=0,loaded=false,turn=0;
    if(d<length || (d>=length+bend && d<length*2+bend)){
      loaded=d>=length;
      const dist=loaded?length*2+bend-d:d;
      let lo=0,hi=128;
      while(hi-lo>1){const mid=(lo+hi)>>1;if(arc[mid]<=dist)lo=mid;else hi=mid;}
      const t=(lo+(dist-arc[lo])/(arc[hi]-arc[lo]))/128;
      point(t,loaded?r:-r,out);
      if(loaded)yaw+=Math.PI;
      tilt=Math.atan(tangent-4*sag*(1-2*t)/L)*(loaded?-1:1);
    }else{
      const far=d<length+bend;
      const a=(d-(far?length:2*length+bend))/r;
      out.copy(far?to:from).addScaledVector(across,(far?-1:1)*r*Math.cos(a))
        .addScaledVector(dir,(far?1:-1)*r*Math.sin(a));
      yaw+=(far?0:Math.PI)+a;
      turn=Math.sin(a);
      loaded=far?a>Math.PI*.5:a<Math.PI*.5;
      tilt=Math.atan(tangent+(far?4:-4)*sag/L)*(far?1:-1)*Math.cos(a);
    }
    return {yaw,tilt,turn,loaded};
  }
  return {dir,across,angle,length,total,bend,point,stateAt,from,to,spacing};
}

export function buildHaulage(world,group){
  const {phys,terrain}=world;
  const rust=paint(0x945435,'OXIDE'),steel=paint(0x51423b),old=paint(0x72412a,'OXIDE');
  const concrete=paint(0x858074,'SILO'),iron=paint(0x312f2c),faded=paint(0x7c6d59);
  const main=new Fabrication(),stays=new Fabrication(),lines=new Fabrication();
  const sheaves=[],routes=[],cars=[];
  const wheel=spokedWheel(.831,rust,steel);
  const addWheel=(pos,angle,scale,rate)=>{
    const hub=wheel.clone();hub.position.copy(pos);
    hub.scale.setScalar(scale);hub.rotation.order='YXZ';hub.rotation.y=angle;
    hub.receiveShadow=true;
    group.add(hub);sheaves.push({hub,rate});
  };
  for(const [id,config] of MINE.flyways.entries()){
    const [x,z]=config.from,[tx,tz]=config.to;
    const from=new THREE.Vector3(x,25.72,z);
    const to=new THREE.Vector3(tx,terrain.heightAt(tx,tz)+12.6,tz);
    const track=makeLoop(from,to,config.separation,config.sag);
    routes.push(track);
    const {angle,dir,across}=track;
    const r=config.separation/2;
    const anchor=(side,dy,along=0)=>from.clone().addScaledVector(across,side).addScaledVector(dir,along).addScaledVector(new THREE.Vector3(0,1,0),dy);
    const at=(u,y,v)=>anchor(u,y-from.y,v).toArray();
    // Cantilever floor, underslung stiffeners, anchor struts and railings.
    main.box(steel,x,17.42,64.35,8.8,.17,4.74);
    for(let i=-4;i<=4;i++){
      main.box(rust,x+i*1.02,17.225,64.33,.109,.36,4.86);
      main.box(steel,x+i*1.02,17.035,64.33,.184,.064,4.86);
      if(i%2===0) main.link(old,[x+i*1.02,17.158,62.31],[x+i*1.02,15.45,66.31],.118,.129);
      stays.box(rust,x+i*1.035,17.976,62.027,.048,1.079,.048);
    }
    for(const y of [17.938,18.49])stays.box(old,x,y,62.027,8.706,.046,.046);
    for(const sign of [-1,1]){
      const u=sign*r;
      // Keep the travelling hangers inboard of the auxiliary sheaves.
      addWheel(anchor(u+sign*.867,-.831,0),angle+sign*.229,1,config.speed*sign/.831);
      addWheel(anchor(u,-6.87,.09),angle+Math.PI*.5,.857,-config.speed*sign/.714);
      const guide=u+sign*.867;
      main.link(steel,at(guide,17.44,-1.61),at(guide,24.912,0),.155,.228);
      main.link(iron,at(guide,24.95,0),at(u,25.54,0),.093,.106);
      main.link(steel,at(guide,24.828,0),at(guide,26.74,0),.125,.132);
      main.link(rust,at(guide,26.62,0),at(u,26.62,0),.162,.138);
      main.link(steel,at(u,26.62,0),at(u,26.153,0),.096,.086);
      const high=at(guide,25.72,0);
      lines.link(steel,high,at(guide,21.09,-2.68),.034);
      for(const off of [-.18,.18]){
        main.link(rust,at(guide+off,17.42,-.51),at(guide+off,25.675,-.54),.167,.206);
        main.link(steel,at(guide+off,24.859,1.01),at(guide+off,24.859,-1.11),.148,.192);
        main.link(rust,at(guide+off,19.46,-2.17),at(guide+off,23.94,-.554),.163,.172);
      }
      main.link(iron,at(guide-.386,24.889,0),at(guide+.386,24.889,0),.121);
      main.link(steel,at(u,17.51,.49),at(u,19.86,.49),.152,.172);
      for(let j=0;j<12;j++){
        const y=19.87+j*.401;
        stays.link(steel,at(guide-.27,y,-.69),at(guide+.27,y,-.69),.024);
      }
      if(sign===1)for(const y of [17.91,19.72,21.72])main.link(rust,at(-r-.991,y,-.52),at(r+.991,y,-.52),.155,.204);
      for(const dy of [0,-.457]){
        const p0=new THREE.Vector3(),p1=new THREE.Vector3();
        for(let j=0;j<106;j++){
          track.point(j/106,u,p0);track.point((j+1)/106,u,p1);
          p0.y+=dy;p1.y+=dy;
          lines.link(iron,p0.toArray(),p1.toArray(),dy===0?.044:.018);
        }
      }
    }
    // Visible return loops and large horizontal terminal bullwheels.
    for(const end of [0,1]){
      const center=end?to:from;
      const disk=wheel.clone();
      disk.rotation.z=Math.PI/2;disk.scale.set(r*.41/.831,r/.831,r/.831);
      disk.position.copy(center);disk.position.y+=.065;
      // The traction disk sits above the return so the buckets pass underneath.
      if(!end){
        disk.scale.set(.32,1.74,1.74);
        disk.position.y+=1.13;
        main.link(rust,at(-r-.867,26.69,0),at(r+.867,26.69,0),.22,.18);
        main.link(steel,at(0,26.65,0),at(0,27.36,0),.126);
      }
      group.add(disk);
      sheaves.push({hub:disk,rate:config.speed/r,flat:true});
      for(let j=0;j<36;j++){
        const d=(end?track.length:track.length*2+track.bend)+track.bend*j/36;
        const p0=new THREE.Vector3(),p1=new THREE.Vector3();
        track.stateAt(d,p0);track.stateAt(d+track.bend/36,p1);
        lines.link(iron,p0.toArray(),p1.toArray(),.042);
      }
    }
    // A tapered trestle under each route, on the far side of the river.
    const t=id?.699:.678;
    const tower=track.point(t,0,new THREE.Vector3());
    const ground=terrain.heightAt(tower.x,tower.z);
    const height=tower.y-ground-3.92, levels=Math.max(3,Math.ceil(height/3.74));
    const node=(k,s,f)=>{
      const kf=k/levels,w=2.18-1.25*kf;
      const p=tower.clone().addScaledVector(across,w*s).addScaledVector(dir,w*f);
      p.y=ground+kf*height;
      if(k===0)p.y=terrain.heightAt(p.x,p.z)-.48;
      return p.toArray();
    };
    for(const s of [-1,1])for(const f of [-1,1]){
      const a=node(0,s,f);
      main.box(concrete,a[0],a[1]+.41,a[2],.973,1.296,.975);
      for(let k=0;k<levels;k++){
        main.link(steel,node(k,s,f),node(k+1,s,f),.147,.145);
        stays.link(old,node(k,s,f),node(k+1,-s,f),.078,.079);
        stays.link(old,node(k,s,f),node(k+1,s,-f),.072,.071);
        if(s===-1)stays.link(iron,node(k+1,s,f),node(k+1,-s,f),.098,.098);
        if(f===-1)stays.link(iron,node(k+1,s,f),node(k+1,s,-f),.098,.098);
      }
    }
    // Tall central fork keeps the hanging skips outboard of the crossarm.
    main.box(steel,tower.x,tower.y-2.042,tower.z,.39,4.11,.49,angle);
    main.box(rust,tower.x,tower.y+.86,tower.z,config.separation+1.34,.298,.505,angle);
    for(const side of [-1,1]){
      const saddle=track.point(t,side*r,new THREE.Vector3());
      main.box(rust,saddle.x,saddle.y+.52,saddle.z,.198,.55,.356,angle);
      addWheel(saddle.add(new THREE.Vector3(0,.31,0)),angle,.367,config.speed*side/.31);
    }
    phys.addBoxC(tower.x,ground+height*.5,tower.z,2.22,height,2.22,{walk:false});
    // Ridge terminus, stepped on the slope rather than a floating cube.
    for(const dx of [-3.85,3.85])for(const dz of [-3,3]){
      const base=terrain.heightAt(tx+dx,tz+dz)-.49;
      main.box(concrete,tx+dx,(base+to.y+2.57)*.5,tz+dz,.48,to.y+2.57-base,.58);
    }
    main.box(concrete,tx,to.y-3.44,tz,9.8,.62,8.06);
    main.box(steel,tx,to.y+2.02,tz,9.5,.287,8.91);
    main.box(faded,tx,to.y+2.35,tz,10.27,.32,9.44);
    main.box(iron,tx,to.y-.79,tz-3.35,8.2,5.2,.31);
    for(const sign of [-1,1])main.box(old,tx+sign*4.153,to.y-.45,tz,.16,5.91,6.45);
    for(let k=0;k<config.count;k++){
      const d=config.speed?track.total*(k+.065)/config.count:[.078,.222,.569][k]*track.total;
      cars.push({track,d,speed:config.speed,phase:k*2.31+id});
    }
  }
  main.flush(group);
  stays.flush(group,{shadow:false});
  lines.flush(group,{shadow:false});
  const bodies=skipPrototype().map(proto=>{
    const mesh=new THREE.InstancedMesh(proto.geometry,proto.material,cars.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.receiveShadow=true;group.add(mesh);
    return mesh;
  });
  const origin=new THREE.Vector3();
  const update=t=>{
    for(const {hub,rate,flat} of sheaves){
      if(!rate)continue;
      if(flat)hub.quaternion.setFromAxisAngle(flatAxis,-t*rate).multiply(turnWheel);
      else hub.rotation.x=t*rate;
    }
    let loads=0;
    cars.forEach((car,index)=>{
      const {yaw,tilt,turn,loaded}=car.track.stateAt(car.d+t*car.speed,origin);
      pivot.position.copy(origin);
      pivot.rotation.set(-tilt,yaw,0,'YXZ');
      pivot.updateMatrix();bodies[0].setMatrixAt(index,pivot.matrix);
      pivot.position.y-=.212;
      const sway=car.speed?.015*Math.sin(1.74*t+car.phase)+turn*.068:.019;
      pivot.rotation.set(.009*Math.sin(1.19*t+car.phase),yaw,sway,'YXZ');
      pivot.updateMatrix();bodies[1].setMatrixAt(index,pivot.matrix);
      if(loaded && car.speed)bodies[2].setMatrixAt(loads++,pivot.matrix);
    });
    bodies[2].count=loads;
    bodies.forEach(b=>b.instanceMatrix.needsUpdate=true);
  };
  update(0);
  world.haulage={routes,cars,bodies,update};
  let localTime=0;
  world.updaters.push((_,dt)=>{localTime+=dt||0;update(localTime);});
}
