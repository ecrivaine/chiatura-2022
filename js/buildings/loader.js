// Rail-side bin house, based on the long view at 17:35:32 and the east
// elevation at 17:31:33. Open bays, tapered concrete bottoms, broken roof.
import * as THREE from 'three';
import { MINE } from '../config.js';
import { mulberry32 } from '../util.js';
import { Fabrication,paint } from './fabrication.js';

export function buildLoader(world,g) {
  const {phys}=world;
  const rng=mulberry32(173532);
  const {west:a,east:b,centerZ:z,depth,bays,deck,roof}=MINE.loader;
  const width=b-a,d=width/bays,m=(a+b)/2,n=z-depth*.5,s=z+depth*.5;
  const frame=new Fabrication(),fine=new Fabrication();
  const cast=paint(0x9d9486,'SILO'),dark=paint(0x746a5f,'SILO'),cap=paint(0x524839,'SILO');
  const rust=paint(0x85513d,'OXIDE'),iron=paint(0x51413a),sheet=paint(0x827263,'STEEL');
  const steel=paint(0x423936),black=paint(0x2c2827,'MASONRY');
  const hopper=new THREE.CylinderGeometry(Math.SQRT1_2,Math.SQRT1_2,1,4,1,true,Math.PI*.25);
  // Four joined trapezoids, scaled to the width of each storage cell.
  const p=hopper.attributes.position;
  for(let i=0;i<p.count;i++){
    p.setX(i,p.getX(i)*(p.getY(i)>0?d-.57:2.13));
    p.setZ(i,p.getZ(i)*(p.getY(i)>0?depth-.38:2.81));
  }
  const funnels=new THREE.InstancedMesh(hopper,dark,bays);
  const matrix=new THREE.Matrix4();
  funnels.castShadow=funnels.receiveShadow=true;
  g.add(funnels);
  for(let j=0;j<=bays;j++){
    const x=a+j*d;
    for(const wallZ of [n,s]){
      frame.box(cast,x,8.68,wallZ,.857,17.36,.914);
      frame.box(dark,x,.585,wallZ,1.21,1.17,1.235);
      frame.box(dark,x,6.24,wallZ,.976,.67,1.067);
      frame.box(cast,x,(deck+roof)/2,wallZ,.524,roof-deck,.602);
      frame.box(cap,x,deck-.33,wallZ,.91,.77,1.042);
      for(const y of [1.36,3.06,6.81,11.32,15.38])fine.box(iron,x,y,wallZ,.879,.041,.945);
      phys.addBoxC(x,8.61,wallZ,.947,17.3,.967,{walk:false});
    }
    frame.box(dark,x,6.48,z,.754,.718,depth);
    frame.box(dark,x,roof-.33,z,.337,.65,depth+.83);
    if(j===bays)continue;
    const mid=x+d/2;
    const bottom=6.63+(j%3)*.32;
    const throat=11.36;
    matrix.makeScale(1,throat-bottom,1).setPosition(mid,(throat+bottom)/2,z);
    funnels.setMatrixAt(j,matrix);
    frame.box(cast,mid,(throat+deck)/2,z,d-.45,deck-throat+.09,depth-.38);
    frame.box(black,mid,bottom,z,2.15,.12,2.84);
    frame.box(iron,mid,bottom-.141,z,2.41,.221,3.08);
    for(const l of [-1,1]){
      frame.box(rust,mid+l*1.02,bottom-.423,z,.19,.53,2.766);
      for(let k=0;k<6;k++)fine.cyl(iron,mid+l*1.137,bottom-.39,z-1.19+k*.47,.058,.091,0,0,Math.PI/2);
    }
    for(const wallZ of [n,s]){
      // Deliberately incomplete glazing, exposing the roof trusses.
      const face=wallZ===n?-1:1;
      if(j===0||j===5||wallZ===s){
        for(let k=0;k<6;k++)frame.box(iron,x+.5+k*.98,19.41,wallZ+face*.175,.045,3.82,.052);
        for(const y of [18.41,19.83])frame.box(iron,mid,y,wallZ+face*.175,d,.062,.061);
      }
      for(let k=0;k<14;k++){
        if((j!==0&&j!==5&&j!==6)||rng()>.66)continue;
        const len=1.02+rng()*2.61;
        fine.box(sheet,x+.32+k*.408,roof-.53-len/2,wallZ+face*.254,.49,len,.071,0,rng()*.06,.015);
      }
      frame.box(dark,mid,throat-.065,wallZ-face*.163,d,.29,.34);
      for(let k=0;k<9;k++){
        const h=.06+rng()*.31;
        fine.box(cap,x+.44+rng()*(d-.88),deck+.26+h*.4,wallZ,h*1.49,h,h*.73,rng()*3.14);
      }
    }
    if(j===0||j===1||j===6||j===3){
      frame.box(dark,mid,roof+.013,z,d-.05,.19,depth+.74);
    }else{
      for(let k=0;k<6;k++){
        const len=1+rng()*4.11;
        const zz=z+(k%2?1:-1)*(depth-len)*.5;
        fine.box(sheet,x+.57+k*.982,roof,zz,.972,.067,len,0,(rng()-.5)*.17);
      }
      for(let k=0;k<12;k++)fine.box(iron,x+.28+k*.478,roof-.062,z,.029,.025,depth+.45);
    }
    // Broken ribs exposed in the gallery.
    fine.link(iron,[x+.19,deck+.15,n+.42],[x+d-.29,roof-.41,n+.42],.086,.084);
    if(j%2===0)fine.link(iron,[x+.25,deck+.15,s-.47],[x+d-.31,roof-.41,s-.47],.078,.096);
  }
  for(const wallZ of [n,s]){
    frame.box(cast,m,deck,wallZ,width+1.04,.62,1.184);
    frame.box(dark,m,roof-.18,wallZ,width+.72,.499,1.09);
    frame.box(cap,m,roof+.134,wallZ,width+1.18,.163,1.18);
    for(let i=0;i<width;i+=1.98)fine.box(iron,a+i,roof+.608,wallZ,.043,1.016,.043);
    for(const y of [roof+.67,roof+1.11])fine.box(rust,m,y,wallZ,width,.038,.039);
  }
  frame.box(dark,m,deck,z,width,.39,depth);
  // Long brick plinth along only part of the yard side. The centre track
  // and two transverse pedestrian passages below the hoppers stay open.
  for(const j of [0,1,4,5]){
    const x=a+(j+.5)*d;
    frame.box(cap,x,2.34,n+.45,d,4.68,.516);
    frame.box(dark,x,4.76,n+.45,d,.205,.84);
    phys.addBoxC(x,2.34,n+.45,d,4.68,.56,{walk:false});
    for(let i=0;i<18;i++)fine.box(dark,x,.175+.25*i,n+.173,d,.028,.048);
  }
  // Boxed discharge chute at the projecting face.
  frame.box(iron,-348.9,4.62,n-.527,2.33,1.88,2.19,0,.286);
  frame.box(black,-348.9,3.58,n-1.53,2.11,.18,1.42,0,.286);
  for(let j=0;j<5;j++)fine.box(rust,-349.88+.5*j,4.32,n-1.55,.08,2.05,.123,0,.39);
  // Ladder and service pipes on the exposed east end.
  for(const l of [-1,1]){
    fine.cyl(iron,b+.597,9.54,n+.3+l*.292,.041,18.9);
    frame.cyl(rust,a+.85,8.6,z+l*4.19,.17,17.18);
  }
  for(let k=0;k<53;k++)fine.cyl(iron,b+.596,.52+k*.343,n+.3,.026,.656,0,Math.PI/2);
  // Gabled steel shed behind the loading end. Missing panels leave a
  // legible truss silhouette and stripes of direct light at ground level.
  const sideA=50.3,sideB=65.2,mz=(sideA+sideB)*.5;
  for(let j=0;j<7;j++){
    const x=a-9+j*4.42;
    for(const l of [-1,1]){
      const edge=mz+l*(sideB-sideA)/2;
      frame.box(rust,x,6.63,edge,.36,13.26,.36);
      frame.box(cast,x,.51,edge,.76,1.02,.74);
      frame.link(iron,[x,13.16,edge],[x,15.43,mz],.251,.28);
      phys.addBoxC(x,6.58,edge,.452,13.2,.47,{walk:false});
      for(let k=0;k<5;k++){
        const zz=mz+(edge-mz)*k/5;
        fine.link(rust,[x,k%2?12.93:15.27-k*.436,zz],[x,k%2?15.27-(k+1)*.436:12.93,zz+(edge-mz)/5],.095,.086);
      }
      if(j<6){
        for(const y of [6.17,12.92])frame.box(iron,x+2.21,y,edge,4.46,.234,.191);
        if(j%2===0)fine.link(rust,[x,6.22,edge],[x+4.42,12.98,edge],.141,.138);
        for(let k=0;k<7;k++){
          if(rng()<.22)continue;
          const width=.631;
          frame.box(sheet,x+.31+k*.634,14.34,mz+l*3.91,width,.094,8.16,0,l*.297);
        }
      }
    }
    frame.box(iron,x,12.95,mz,.16,.17,sideB-sideA);
    if(j<6)frame.box(rust,x+2.21,15.436,mz,4.46,.162,.162);
  }
  frame.flush(g);
  fine.flush(g,{shadow:false});
}
