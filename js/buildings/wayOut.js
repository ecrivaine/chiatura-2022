// Recollected, not surveyed: the gate between the works and the sports
// complex is a different object from the stone east entrance in zone A.
import * as THREE from 'three';
import { Fabrication, paint } from './fabrication.js';
import { WALK } from '../config.js';
import { parkedCar } from './taxi.js';

// The 2022 pictures fix the rail corridor but not the ends of the fence.
// Follow the site frontage, ending at the warehouse and the siding piers.
function frontage(world,frame,x,z,half,steel,rust,plaster,blue){
  const {phys,terrain}=world;
  const panel=(ax,az,bx,bz)=>{
    const distance=Math.hypot(bx-ax,bz-az),bays=Math.ceil(distance/3.54);
    const ang=Math.atan2(bx-ax,bz-az),dx=(bx-ax)/bays,dz=(bz-az)/bays;
    for(let i=0;i<bays;i++){
      const a=ax+i*dx,b=az+i*dz,X=a+.5*dx,Z=b+.5*dz;
      const y=terrain.heightAt(X,Z),h=distance/bays;
      const tilt=-Math.atan2(terrain.heightAt(a+dx,b+dz)-terrain.heightAt(a,b),h);
      const base=terrain.heightAt(a,b);
      frame.box(blue,a,base+1.214,b,.099,2.516,.106,ang);
      frame.box(rust,a,base+2.452,b,.137,.067,.145,ang);
      if(i%4===0){
        frame.box(plaster,a,base+.381,b,.33,.771,.34,ang);
        frame.box(plaster,a,base+.759,b,.378,.091,.388,ang);
      }
      for(const height of [.31,1.963,2.169])frame.box(steel,X,y+height,Z,.059,.055,h+.026,ang,tilt);
      frame.box(plaster,X,y+.091,Z,.259,.322,h+.006,ang,tilt);
      const bars=Math.max(3,Math.round(h/.213));
      for(let k=1;k<bars;k++){
        const u=k/bars,px=a+u*dx,pz=b+u*dz,Y=terrain.heightAt(px,pz);
        frame.box(steel,px,Y+1.264,pz,.029,2.073+.043*Math.cos(k*57+a),.036,ang);
        if((k+i)%4===0)frame.box(blue,px,Y+.508,pz,.054,.466,.094,ang);
      }
      if(ax===bx||az===bz)phys.addBoxC(X,y+1.21,Z,ax===bx?.34:h+.04,2.46,az===bz?.34:h+.04,{walk:false});
      else phys.addBarrier(a,b,a+dx,b+dz,.152,y-.08,y+2.49);
    }
  };
  // The working gate and the railway are independent openings. In
  // particular no curb or invisible collider crosses either rail.
  const chains=[
    [[x,z-half-.22],[x,33],[x,4],[-211,-4],[-225.3,-6.3]],
    [[-238,-13.28],[-238,-32],[-244,-48],[-251,-46]],
    [[x,z+half+.22],[x,87.48]],
    [[x,95.74],[x,104],[-247,104],[-289,103.1],[-349,108.2],[-396,111.8],[-424,90.2]]
  ];
  for(const points of chains)for(let i=1;i<points.length;i++)panel(...points[i-1],...points[i]);
  for(const [px,pz] of [[x,33],[x,4],[x,87.48],[x,95.74],[x,104],[-424,90.2],[-211,-4]]){
    const y=terrain.heightAt(px,pz);
    frame.box(plaster,px,y+1.307,pz,.453,2.634,.474);
    frame.box(plaster,px,y+2.646,pz,.55,.098,.571);
    frame.box(rust,px,y+2.714,pz,.537,.04,.552);
  }
}

export function buildWayOut(world) {
  const {scene,phys}=world;
  const group=new THREE.Group();
  group.name='yard threshold';
  scene.add(group);
  const steel=paint(0x3d4541),rust=paint(0x8e4a2f,'OXIDE');
  const plaster=paint(0xae9d7a,'PIER'),blue=paint(0x346259,'ENAMEL');
  const frame=new Fabrication(),guard=new Fabrication();
  const [x,z]=WALK.gate, half=WALK.width*.5;
  frontage(world,frame,x,z,half,steel,rust,plaster,blue);
  for(const side of [-1,1]){
    const start=z+side*(half+.22);
    frame.box(plaster,x,1.64,start,.513,3.29,.435);
    frame.box(rust,x,3.264,start,.68,.073,.57);
    phys.addBoxC(x,1.62,start,.52,3.3,.45,{walk:false});
    for(const y of [.496,2.18])frame.cyl(rust,x,y,start,.099,.273);
  }
  // Looking back from the road: the two leaves meet at z=80. Each
  // hinge carries its own collision segment, including during the swing.
  const span=half-.063;
  const leaves=[1,-1].map((dir,k)=>{
    const pivot=new THREE.Group(),gate=new Fabrication();
    pivot.name=k?'yard leaf south':'yard leaf north';
    pivot.position.set(x,0,z-dir*half);group.add(pivot);
    const panel=paint(k?0x41655d:0x396058,'ENAMEL');
    const box=(m,u,y,v,w,h,d)=>gate.box(m,u,y,dir*v,w,h,d);
    const rivet=(u,y,v,r=.015)=>gate.cyl(rust,u,y,dir*v,r,.024,0,0,Math.PI/2);
    // Angle-iron perimeter and a short second row of pickets at the top.
    for(const post of [0,span])box(blue,0,1.278,post,.087,2.548,.092);
    for(const y of [.132,.767,2.169,2.466])box(blue,0,y,span/2,.087,.084,span);
    for(let i=1;i<14;i++){
      const v=span*i/14;
      box(steel,0,1.609,v,.031,1.684,.038);
      if(i%2===1)box(rust,.021,2.312,v,.037,.121,.072);
    }
    // Corrugated kick panel with separate seams, folded lower edge and
    // small rivets. Rust is concentrated at fasteners and return edges.
    for(let i=0;i<4;i++){
      const v=(i+.5)*span/4;
      box(panel,-.012,.448,v,.031,.568,span/4-.013);
      box(steel,.012,.453,v-.29,.027,.543,.035);
      box(blue,.009,.45,v+.27,.029,.542,.025);
      for(const h of [.185,.71])for(const t of [-.23,.23])rivet(.016,h,v+t,.011);
    }
    box(rust,.027,.163,span*.5,.035,.031,span-.093);
    for(const h of [.487,2.159]){
      // Fixed pin, moving sleeve, bolted strap.
      frame.box(rust,x,h,z-dir*(half+.109),.144,.169,.294);
      gate.cyl(steel,0,h,0,.079,.288);
      for(const q of [-1,1])gate.cyl(rust,0,h+.134*q,0,.093,.039);
      box(rust,.055,h,.239,.034,.104,.424);
      for(const t of [.141,.32,.408])rivet(.081,h,t);
    }
    // Matching diagonals, left and right pulls and the centre latch.
    gate.link(rust,[.044,.805,dir*.049],[.044,2.128,dir*(span-.069)],.042,.051);
    box(steel,.056,1.179,span-.071,.038,.323,.194);
    for(const h of [1.065,1.29]){
      gate.cyl(rust,.127,h,dir*(span-.124),.019,.138,0,0,Math.PI/2);
      rivet(.091,h,span-.049);
    }
    gate.cyl(steel,.189,1.18,dir*(span-.124),.019,.238);
    box(rust,.086,.908,span-.124,.078,.109,.268);
    for(const v of [span-.039,span-.206]){
      box(steel,.132,.918,v,.063,.119,.033);
      rivet(.173,.923,v);
    }
    if(k===0){
      gate.cyl(steel,.136,.915,span-.064,.02,.614,0,Math.PI/2);
      gate.cyl(steel,.136,.869,span-.32,.018,.119);
    }
    gate.flush(pivot,{shadow:false,bevel:.004});
    const barrier=phys.addBarrier(x,pivot.position.z,x,z,.071,.008,2.554);
    function swing(angle){
      pivot.rotation.y=dir*angle;
      barrier.dx=span*Math.sin(angle);
      barrier.dz=dir*span*Math.cos(angle);
      barrier.len2=span*span;
    }
    return {pivot,barrier,swing,dir};
  });
  function setAngles(a,b){
    leaves[0].swing(a);leaves[1].swing(b);
  }
  setAngles(WALK.gateRest,WALK.gateRest);
  frame.flush(group);

  // The little hut is empty. A single chair is left outside its open door.
  const bx=x-3.7,bz=z-6.46;
  guard.box(plaster,bx,.14,bz,4.4,.27,3.71);
  guard.box(steel,bx,2.95,bz,4.96,.228,4.4);
  guard.box(blue,bx,2.743,bz,4.43,.184,3.82);
  for(const side of [-1,1]){
    guard.box(plaster,bx+side*2.09,1.44,bz,.22,2.86,3.66);
    guard.box(blue,bx+side*2.08,.456,bz,.29,.646,3.67);
    guard.box(plaster,bx+side*1.344,1.45,bz-1.768,1.72,2.79,.138);
    phys.addBoxC(bx+side*2.09,1.44,bz,.22,2.86,3.66,{walk:false});
  }
  guard.box(plaster,bx,1.416,bz-1.815,4.313,2.79,.16);
  guard.box(plaster,bx-.94,.691,bz+1.769,2.398,1.156,.21);
  guard.box(blue,bx-.94,1.249,bz+1.841,2.43,.082,.47);
  guard.box(blue,bx+1.837,1.45,bz+1.787,.341,2.82,.214);
  for(let k=0;k<5;k++)guard.box(blue,bx-2.016+.589*k,1.954,bz+1.773,.063,1.45,.072);
  guard.box(blue,bx+.381,1.43,bz+1.761,.122,2.8,.142);
  guard.box(steel,bx+1.561,1.379,bz+1.26,.057,2.238,1.085,.142);
  guard.box(rust,bx-.491,.916,bz+.818,2.826,.095,.912);
  for(const side of [-1,1])guard.box(steel,bx-.49+side*1.121,.56,bz+.816,.08,.781,.671);
  phys.addBoxC(bx,1.49,bz-1.798,4.38,2.95,.196,{walk:false});
  phys.addBoxC(bx-1,1.16,bz+1.77,2.62,2.37,.235,{walk:false});
  phys.addBoxC(bx,.14,bz,4.4,.27,3.71,{solid:false});
  const cx=bx-.81,cz=bz+2.67;
  guard.box(rust,cx,.466,cz,.512,.064,.451);
  guard.box(rust,cx,.875,cz-.225,.477,.214,.05);
  for(const side of [-1,1]){
    for(const dir of [-1,1])guard.cyl(steel,cx+.201*side,dir<0?.468:.233,cz+.198*dir,.022,dir<0?.95:.456);
  }
  guard.flush(group,{bevel:.008});
  const vehicle=parkedCar(world);
  group.add(vehicle.body);
  world.updaters.push(()=>{
    group.visible=world.camera.position.x< -87||world.camera.position.x>58;
    vehicle.body.visible=world.camera.position.x>58;
  });
  return {setAngles,leaves,vehicle,group};
}
