import * as THREE from 'three';
import { MINE } from '../config.js';
import { Fabrication,paint } from './fabrication.js';

// Short, paired side-tipping cars. The bevelled upper coaming, reinforcing
// channels and different end panels are visible in the 17:32:25 photo.
export function buildWagons(world,g) {
  const body=new Fabrication(), gear=new Fabrication(),trim=new Fabrication();
  const grey=paint(0x84878a,'ENAMEL'),edges=paint(0x98958f),shadow=paint(0x333236);
  const steel=paint(0x514b47),steelRim=paint(0x766f67),rust=paint(0x754630,'OXIDE'),ink=paint(0x202224);
  for(const [x,z] of MINE.wagons){
    const base=world.terrain.heightAt(x,z);
    function panel(m,u,h,v,...sizes){ body.box(m,x+u,h+base,z+v,...sizes); }
    function axle(m,u,h,v,...sizes){ gear.cyl(m,x+u,h+base,z+v,...sizes); }
    panel(steel,0,1.168,0,8.81,.28,2.294);
    panel(shadow,0,1.437,0,8.324,.217,2.23);
    panel(steel,0,1.62,0,7.894,.193,2.239);
    for(const side of [-1,1]){
      panel(grey,0,2.27,side*1.229,7.87,1.51,.111,0,side*.154);
      panel(edges,0,3.012,side*1.366,8.24,.126,.154);
      panel(steel,0,1.147,side*1.169,8.882,.255,.166);
      for(const h of [1.75,2.17,2.62]){
        panel(edges,0,h,side*(1.263+(h-1.658)*.154),7.94,.067,.153);
      }
      for(let k=-3;k<=3;k++){
        const u=k*1.292;
        panel(grey,u,2.312,side*1.357,.13,1.421,.134,0,side*.154);
        for(let j=0;j<3;j++)gear.cyl(steel,x+u,base+1.826+.478*j,z+side*(1.348+.073*j),.039,.075,0,Math.PI*.5);
      }
      panel(grey,side*3.985,2.253,0,.132,1.58,2.63,0,0,-side*.081);
      for(const k of [-1,1]){
        panel(edges,side*4.074,2.284,k*1.138,.128,1.472,.182,0,.079*k,-side*.068);
        panel(ink,side*4.114,2.572,k*.445,.04,.21,.245);
        panel(steel,side*4.249,1.948,k*1.016,.298,.321,.142);
        trim.link(steel,[x+side*4.018,base+1.658,z+k*.73],[x+side*4.144,base+2.486,z+k*1.266],.112,.142);
      }
      for(const h of [1.527,1.989,2.362,2.846,3.063]){
        panel(edges,side*(4.064+(h-2.29)*.084),h,0,.124,.08,2.662);
      }
      panel(shadow,side*4.357,1.009,0,.794,.246,.315);
      panel(steel,side*4.773,1.038,0,.237,.312,.454);
      panel(steel,side*4.458,.8,0,.226,.11,1.014);
      for(const k of [-1,1]){
        axle(steelRim,side*4.362,1.203,k*.805,.15,.533,0,0,Math.PI*.5);
        axle(ink,side*4.628,1.203,k*.805,.2,.081,0,0,Math.PI*.5);
        panel(shadow,side*2.824,.819,k*1.03,2.24,.31,.226);
        for(let j=0;j<6;j++)panel(steelRim,side*2.824,.663+j*.044,k*1.19,.735-.058*j,.026,.121);
      }
      for(const j of [-1,1]){
        const u=side*2.825+j*.797;
        axle(shadow,u,.681,0,.119,2.19,0,Math.PI/2);
        for(const k of [-1,1]){
          axle(steel,u,.681,k*.747,.438,.153,0,Math.PI/2);
          axle(ink,u,.681,k*.646,.473,.05,0,Math.PI/2);
          axle(steelRim,u,.681,k*.797,.411,.052,0,Math.PI/2);
          axle(shadow,u,.681,k*.86,.314,.086,0,Math.PI/2);
          axle(rust,u,.681,k*1.07,.166,.326,0,Math.PI/2);
          axle(steelRim,u,.681,k*1.246,.096,.067,0,Math.PI/2);
        }
      }
    }
    world.phys.addBoxC(x,base+1.6,z,9.15,3.2,2.75,{walk:false});
  }
  body.flush(g,{bevel:.009}); gear.flush(g,{shadow:false});trim.flush(g,{shadow:false});
}

export function permanentWay(world,g) {
  const joinery=new Fabrication(), hardware=new Fabrication();
  const iron=paint(0x625954),oxidised=paint(0x463933,'OXIDE');
  for(const [x,z] of [[-303.47,58.86],[-301.4,58.91]]){
    joinery.cyl(iron,x,1.847,z,.49,1.54,0,Math.PI/2);
    for (const y of [-.78,0,.78])joinery.cyl(oxidised,x,1.847,z+y,.537,.065,0,Math.PI/2);
    joinery.cyl(iron,x,1.847,z,.132,2.13,0,Math.PI/2);
    joinery.box(iron,x,1.304,z,1.28,.165,1.82);
    for(const dx of [-.4,.4])for(const dz of [-.56,.56])
      joinery.box(oxidised,x+dx,.59,z+dz,.12,1.27,.14);
  }
  for(let k=0;k<8;k++){
    const x=-285-k*16,z=85.9;
    joinery.cyl(oxidised,x,4.84,z,.086,9.68);
    joinery.link(iron,[x,9.19,z],[x,9.86,z-1.69],.049);
    joinery.box(iron,x,9.789,z-1.82,.429,.181,.69);
    if(!k)continue;
    for(let j=0;j<10;j++){
      const at=t=>[x+16*t,9.252-1.97*t*(1-t),z];
      hardware.link(iron,at(j*.1),at((j+1)*.1),.014);
    }
  }
  joinery.flush(g);hardware.flush(g,{shadow:false});
}
