import { BoxBatch, CylBatch, MAT } from '../helpers.js';
import { mulberry32 } from '../util.js';
import { passage as a,passageHeight } from '../passage.js';
import { level,weathered } from './stands.js';

// The empty bays are not a bank of modern dressing rooms. Let daylight,
// scars in the render and a handful of remaining fittings distinguish them.
export function undercroft(world,g,render,paving){
  const {phys}=world;
  const rand=mulberry32(170928);
  const steps=new BoxBatch(),edges=new BoxBatch(),plaster=new BoxBatch();
  const pipes=new CylBatch(),wood=new BoxBatch(),brick=new BoxBatch();
  const pale=weathered(0xbbb39f),worn=weathered(0x897e68);
  const run=(a.start-a.exit)/a.count;
  for(let i=0;i<a.count;i++){
    const z=a.start-run*(i+.5),y=passageHeight(z);
    const skew=i===11?-.041:i===13?.033:(rand()-.5)*(i%6===2?.038:.012);
    steps.add(a.x,y-.143,z,2*a.half,.286,run+.004);
    // Broken exposed nosings seen from below. The slab behind each
    // projecting lip still supports a level path through the middle.
    const split=.48*Math.sin(i*2.731),front=z+run*.5-.007;
    for(const sign of [-1,1]){
      const length=a.half-sign*split-.021;
      const u=split+sign*(length*.5+.008);
      edges.add(a.x+u,y-.059+skew*u,front,length,.127,.087,0,0,skew);
    }
    phys.addBoxC(a.x,y-.094,z,2*a.half,.188,run,{solid:false});
  }
  // A low transverse rail at the landing, as in 17:09:28. There
  // is space to turn onto the row at both ends.
  for(const h of [.36,.72,.97])pipes.add(a.x,a.top+h,a.exit-1.175,.024,2.76,0,0,Math.PI/2);
  for(const sign of [-1,1]){
    pipes.add(a.x+sign*1.334,a.top+.476,a.exit-1.175,.031,1.039);
    steps.add(a.x+sign*1.334,a.top+.012,a.exit-1.175,.19,.025,.151);
  }
  phys.addBoxC(a.x,a.top+.476,a.exit-1.175,2.751,1.018,.08,{walk:false});
  // Protected sides and the overhead lintel around the opening. The
  // terracing stops at these cheeks, so the flight is walkable both ways.
  for(const side of [-1,1]){
    const x=a.x+side*(a.half+.082);
    for(let j=8;j<12;j++){
      const z=46+(j+.5)*1.36,top=level(.42,j)+.754;
      plaster.add(x,top/2,z,.217,top,1.369);
      steps.add(x,top+.032,z,.273,.076,1.371);
      phys.addBoxC(x,top/2,z,.22,top,1.36,{walk:false});
    }
    plaster.add(x,1.898,(a.sky+a.start)/2,.213,3.796,a.start-a.sky);
    phys.addBoxC(x,1.9,(a.sky+a.start)/2,.22,3.8,a.start-a.sky,{walk:false});
    // Brick strips in the sheltered part, punctuated by exposed mortar.
    for(let i=0;i<31;i++)for(let k=0;k<13;k++){
      const z=a.sky+.173+k*.27+(i%2)*.134;
      const y=.27+i*.114;
      if(z>a.start-.105||y<passageHeight(z)-.1||y>3.701)continue;
      if(i<22&&k<5&&rand()<.46)continue;
      brick.add(x-side*.119,y,z,.055+rand()*.024,.104,.26,0,(rand()-.5)*.023);
    }
  }
  plaster.add(a.x,4.919,a.sky+.036,a.half*2+.4,1.359,.228);
  steps.add(a.x,5.639,a.sky+.07,3.182,.11,.319);
  // Top protection stays above head clearance from below.
  phys.addBoxC(a.x,4.945,a.sky+.036,2*a.half,1.35,.232,{walk:false});
  for(const y of [5.83,6.357])pipes.add(a.x,y,a.sky+.077,.026,3.071,0,0,Math.PI/2);
  for(const x of [a.x-1.4,a.x,a.x+1.4])pipes.add(x,5.985,a.sky+.077,.028,.83);
  phys.addBoxC(a.x,5.98,a.sky+.077,2.968,.831,.102,{walk:false});
  // Remnants of the blue paint run parallel to the stair nosings.
  const stripe=new BoxBatch();
  for(const sign of [-1,1])for(let j=0;j<20;j++){
    const z=a.start-run*(j+.5),y=passageHeight(z);
    const h=.88+.061*Math.sin(j*2.54);
    stripe.add(a.x+sign*(a.half-.033),y+h*.5,z,.038,h,run+.01);
  }
  g.add(stripe.build(weathered(0x709494,'OLD_BLUE'),{bevel:.006,shadow:false}));
  // Dilapidated rooms. Keep through-routes by the open doors clear.
  for(const i of [0,1,2,3,4]){
    const cx=-75+(4*i+1.5)*150/22;
    if(i===1||i===4){
      const length=i===1?3.42:2.37;
      for(const x of [cx-4.5,cx+2.52]){
        for(const s of [-1,1]){
          wood.add(x,.624,61.286+s*.09,length,.067,.167);
          pipes.add(x+s*(length*.5-.28),.41,61.263,.033,.417);
        }
        wood.add(x,1.673,60.837,length,.132,.083);
        for(let j=0;j<8;j++)if(rand()>.23)pipes.add(x-length*.4+length*.112*j,1.718,60.933,.012,.128,0,1.36);
        phys.addBoxC(x,.399,61.286,length,.52,.413,{walk:false});
      }
    }
    if(i===0||i===2){
      const u=cx+(i===0?1:-1)*3.4;
      for(const h of [.46,1.113])pipes.add(u,h,60.916,.034,6.947,0,0,Math.PI/2);
      for(const k of [-2.62,.21,2.517]){
        pipes.add(u+k,1.69,60.911,.043,3.31);
        for(const y of [.51,1.13,2.62])pipes.add(u+k,y,60.911,.061,.075);
      }
      if(i===2){
        plaster.add(u,.808,61.113,2.578,.181,.654);
        for(const x of [u-.89,u+.89])plaster.add(x,.533,61.142,.184,.653,.486);
        for(const k of [-.721,0,.721])pipes.add(u+k,1.184,61.023,.024,.232,0,Math.PI/2);
        phys.addBoxC(u,.559,61.115,2.58,.892,.67,{walk:false});
      }
    }
    const gravel=i===0?173:i===3?75:36;
    for(let j=0;j<gravel;j++){
      const x=cx+(rand()-.5)*16.76,z=60.85+rand()**2*1.08;
      if(i===3&&Math.abs(x-a.x)<1.53)continue;
      const r=.029+.128*rand()**2;
      brick.add(x,.213+r*.153,z,r,.42*r,r*(.41+rand()),6.28*rand(),rand()*.3,rand()*.21);
    }
  }
  g.add(steps.build(paving,{bevel:.009,shadow:false}),edges.build(pale,{bevel:.012,shadow:false}),
    plaster.build(render,{bevel:.012,shadow:false}),brick.build(worn,{shadow:false}),
    pipes.build(MAT.rustDark,{shadow:false}),wood.build(MAT.wood,{bevel:.006,shadow:false}));
}
