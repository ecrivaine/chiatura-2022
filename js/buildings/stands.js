// Broken terraces, based on the July 2022 stand photographs. Walking
// heights and the visible front lip are sampled from the same row levels.
import * as THREE from 'three';
import { BoxBatch, CylBatch, MAT } from '../helpers.js';
import { mulberry32 } from '../util.js';
import { passage as cut } from '../passage.js';
import { beam } from './pitchSide.js';

export const aisles=[-56,-28,0,28,56];
export const level=(rise,row)=>.35+(row+.5)*rise;

export function weathered(hex,type='TERRACE'){
  const m=new THREE.MeshStandardMaterial({color:hex,roughness:.98,side:THREE.DoubleSide});
  m.userData.finish=type;
  return m;
}


// The dark rectangles among the debris are the remnants of old seats.
// Split their broken ends along the grain, with a few exposed fibres.
function seatFragments(boards){
  const rand=mulberry32(78342),pos=[],colour=[],indices=[];
  for(const [x,y,z,width,,depth,angle] of boards){
    const c=Math.cos(angle),s=Math.sin(angle);
    const strips=Math.ceil(depth/.011),tint=.67+.54*rand();
    const fray=Math.min(width*.31,.148),left=rand()>.4;
    const top=.034+.018*rand();
    for(let j=0;j<=strips;j++){
      const off=depth*(j/strips-.5),at=pos.length/3;
      const split=fray*(rand()**1.54+.13*Math.sin(j*.66));
      const a=-width*.5+(left?split:rand()*.021);
      const b=width*.5-(left?rand()*.033:split);
      const bleach=(.53+.47*rand())*tint;
      for(const [u,h,f] of [[a,-.039,.27],[b,-.039,.27],[a,top-.01*rand(),left?1.21:.92],[b,top-.01*rand(),left?.92:1.21]]){
        pos.push(x+c*u+s*off,y+h,z-s*u+c*off);
        colour.push(.211*bleach*f,.134*bleach*f,.067*bleach*f);
      }
      if(j===strips)continue;
      for(const [i,k] of [[2,3],[0,2],[3,1]])indices.push(at+i,at+4+i,at+4+k,at+i,at+4+k,at+k);
      for(const d of [0,4])if((!d&&!j)||(d&&j===strips-1)){
        const r=at+d;indices.push(r,r+1,r+2,r+2,r+1,r+3);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const wood=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,roughness:1}));
  wood.receiveShadow=true;
  return wood;
}

export function rows(group,phys,side,spec){
  const {depth,rise,rows:count,len,z0}=spec;
  const rng=mulberry32(side>0?1725:1143),R=(a,b)=>a+(b-a)*rng();
  const positions=[],colours=[],triangles=[];
  const slabs=[],bolts=new CylBatch(.83,1,7);
  const timber=new BoxBatch(),seats=new BoxBatch(),metal=new BoxBatch();
  for(let j=0;j<count;j++){
    const z=z0+j*depth,y=level(rise,j);
    const open=side===1&&z>=cut.exit-.005&&z<cut.sky-.005;
    const sections=open?[[-len/2,cut.x-cut.half],[cut.x+cut.half,len/2]]:[[-len/2,len/2]];
    for(const [lo,hi] of sections){
    phys.addBox(lo,hi,0,y,Math.min(z*side,(z+depth)*side),Math.max(z*side,(z+depth)*side),{solid:false});
    let x=lo;
    while(x<hi-.001){
      const end=Math.min(hi,x+R(1.59,4.42));
      const pieces=Math.max(2,Math.ceil((end-x)/.23));
      const tone=R(.74,1.11);
      const worn=rng()<.31;
      const breaks=[];
      slabs.push({row:j,start:x,end,worn,breaks});
      const at=positions.length/3;
      for(let i=0;i<=pieces;i++){
        const t=i/pieces,u=x+(end-x)*t;
        const joint=i===0||i===pieces;
        const chip=.009+.026*rng()+.129*rng()**3*(worn?1:.38)+(joint?.032:0);
        if(chip>.057||i===0)breaks.push([u,chip]);
        const lip=.007*rng()+(joint?.026:0)+(worn?.167*chip:0);
        const cross=[
          [.002,j===0?-.495:-rise-.007,.32],
          [.002,-.131-chip*.61,.72],
          [chip*.213,-.012-chip,worn?.79:.95],
          [chip,-lip,1.11],
          [.191,-.002,.99],
          [depth-.157,-.003,.83],
          [depth+.003,-.004,.34]
        ];
        for(let k=0;k<cross.length;k++){
          const [dz,dy,c]=cross[k];
          positions.push(u,y+dy,side*(z+dz));
          const value=tone*c*(joint?.78:1)*R(.903,1.071);
          colours.push(value,value,value);
          if(i===pieces||k===cross.length-1)continue;
          const a=at+i*cross.length+k,b=a+cross.length;
          if(side>0)triangles.push(a,a+1,b,b,a+1,b+1);
          else triangles.push(a,b,a+1,b,b+1,a+1);
        }
      }
      // Dark pockets where the old timber seats were bolted down.
      if(side>0&&end-x>1.62){
        for(const point of [x+.281,end-.274]){
          if(rng()<.32)continue;
          const bend=R(-.134,.134);
          metal.add(point,y+.004,z+.411,.17,.013,.057,bend);
          if(rng()<.41){
            bolts.add(point-.034,y+.012,z+.411,.021,.009);
            bolts.add(point-.034,y+.027,z+.411,.01,.036,0,bend,-.246);
          }else bolts.add(point+.036,y+.011,z+.411,.012,.006);
        }
        if(j<4&&x>-56&&end<55&&rng()>.185){
          seats.add((x+end)*.5,y+.043,z+.449,end-x-.025,.083,.317);
        }else if(rng()<.26){
          const w=R(.254,1.17);
          timber.add(x+.36+w*.5,y+.034,z+R(.32,.912),w,.067,R(.108,.18),R(-.31,.33),R(-.073,.07),R(-.054,.047));
        }
      }
      x=end;
    }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  geo.setIndex(triangles);geo.computeVertexNormals();
  const mat=weathered(side>0?0xc3beb0:0x998f79);mat.vertexColors=true;
  const rows=new THREE.Mesh(geo,mat);
  rows.name=side>0?'south terraces':'north terraces';
  rows.receiveShadow=rows.castShadow=true;group.add(rows);
  if(side>0){
    group.add(metal.build(MAT.rustDark,{shadow:false,bevel:.003}),bolts.build(MAT.rustDark,{shadow:false}),seatFragments(timber.items),
      seats.build(MAT.wood,{bevel:.009}));
  }
  return {slabs,boards:seats.items.concat(timber.items),anchors:metal.items};
}

// Five stair aisles interrupt the open stand. The lower cheek walls rise
// with the stairs and taper down where they meet the seating.
export function openStand(g,phys,N){
  const rails=new CylBatch(),walls=new BoxBatch(),caps=new BoxBatch(),steps=new BoxBatch();
  const edges=[-68.5,...aisles,68.5],slope=N.rise/N.depth;
  for(let i=0;i<edges.length-1;i++){
    const a=edges[i]+(i===0?0:1.29),b=edges[i+1]-(i===edges.length-2?0:1.29);
    const cx=.5*(a+b);
    walls.add(cx,.882,-45.601,b-a,1.765,.56);
    caps.add(cx,1.774,-45.601,b-a+.067,.104,.63);
    phys.addBoxC(cx,.89,-45.601,b-a,1.78,.57);
    for(let x=a+.051;x<b;x+=2.71)rails.add(x,2.205,-45.584,.026,.9);
    for(const h of [2.09,2.53])beam(rails,[a,h,-45.584],[b,h,-45.584],.031);
    rails.add(b-.05,2.205,-45.584,.027,.9);
  }
  for(const x of aisles){
    // Two intermediate treads leading onto the otherwise high first riser.
    for(const [z,y] of [[45.26,.25],[45.753,.408]]){
      steps.add(x,y-.103,-z,2.16,.206,.5);
      phys.addBoxC(x,y-.103,-z,2.16,.206,.5,{solid:false});
    }
    for(let r=0;r<N.rows-1;r++){
      const z=-(N.z0+(r+.75)*N.depth),y=level(N.rise,r)+N.rise*.5;
      steps.add(x,y-.108,z,1.87,.216,N.depth*.5);
      phys.addBoxC(x,y-.108,z,1.87,.216,N.depth*.5,{solid:false});
    }
    for(const k of [-1,1]){
      const u=x+k*1.117;
      for(let j=0;j<5;j++){
        const z=N.z0+(j+.5)*N.depth,h=level(N.rise,j);
        const dh=1.356-.207*j;
        walls.add(u,h+.5*dh-.076,-z,.283,dh+.13,N.depth+.012);
        phys.addBoxC(u,h+dh*.5,-z,.283,dh,N.depth,{walk:false});
      }
      caps.add(u,2.301,-49.3,.325,.123,6.79,0,.164);
      beam(rails,[u,2.43,-45.73],[u,3.25,-52.58],.029);
      for(const j of [0,.5,1])rails.add(u,2.105+j*.9,-45.73-j*6.85,.021,.714);
      // A lighter strip of worn concrete follows each flight to the top.
      for(let j=5;j<N.rows;j++){
        caps.add(u,level(N.rise,j)+.023,-N.z0-(j+.5)*N.depth,.145,.059,N.depth-.023);
      }
    }
  }
  g.add(walls.build(weathered(0x716c60),{bevel:.031}),
    caps.build(weathered(0xb4a993),{bevel:.017}),rails.build(MAT.rustDark,{shadow:false}),
    steps.build(weathered(0xbcb3a1),{bevel:.014}));
}

export function crest(g,top,back){
  const braces=new CylBatch(),panels=new BoxBatch();
  for(let j=0;j<34;j++){
    const x=-70.8+4.19*j;
    beam(braces,[x,top+.04,back+.49],[x+1.98,top+1.7,back+.94],.021);
    if(j%2===0)beam(braces,[x,top+1.7,back+.94],[x+2.11,top+2.95,back+.91],.022);
    for(const d of [0,1.4,2.8])braces.add(x+d,top+2.418,back+.91,.022,1.71+((j+Math.round(d))%4)*.154);
    panels.add(x,top+.163,back+.9,.35,.33,.467);
  }
  g.add(braces.build(MAT.rustDark,{shadow:false}),panels.build(weathered(0x716958)));
}

// The grid at the high side looks directly through to trees beyond.
// A deep rib runs across the roof at every column, with shallower
// secondary ribs following the length of the stand.
export function highWindows(g,wallZ,profile){
  const posts=new BoxBatch(),lintels=new BoxBatch(),steel=new BoxBatch();
  const glazing=new BoxBatch(),rng=mulberry32(170949);
  const z=wallZ+.251,lo=9.86,hi=12.01;
  lintels.add(0,8.81,z,150,2.04,.74);
  lintels.add(0,9.822,z-.03,150,.121,.91);
  lintels.add(0,12.218,z,150,.338,.692);
  for(let j=0;j<=18;j++){
    const x=-72+8*j;
    posts.add(x,10.27,z,.647,4.61,.87);
    posts.add(x,12.16,z-.27,.787,.58,1.12);
    const dz=1.86;
    const tip=profile(dz/27)-.35;
    posts.add(x,(tip+11.99)*.5,z-.53-dz*.5,.52,.478,Math.hypot(tip-11.99,dz),0,Math.atan2(tip-11.99,dz));
    if(j===18)continue;
    for(let r=0;r<=3;r++)steel.add(x+4,lo+(hi-lo)*r/3,z,7.51,.047,.074);
    for(let col=0;col<=10;col++){
      const u=x+.316+col*.737;
      steel.add(u,(lo+hi)/2,z,.043,hi-lo,.068);
      if(col===10)break;
      // Small fragments of tinted glass remain in the upper rows.
      for(let row=0;row<3;row++)if(rng()<.34+row*.081)
        glazing.add(u+.368,lo+(hi-lo)*(row+.5)/3,z+.042,.716,(hi-lo)/3-.026,.012);
    }
  }
  for(let j=0;j<=14;j++){
    const t=j/14;
    lintels.add(0,profile(t)-.115,wallZ+.8-t*27,149.97,j===14?.345:.195,j===14?.33:.149);
  }
  const panes=new THREE.MeshLambertMaterial({color:0x6e897d,transparent:true,opacity:.46,depthWrite:false});
  g.add(posts.build(weathered(0xa69c88),{bevel:.038}),lintels.build(weathered(0x948872),{bevel:.023}),
    steel.build(MAT.rustDark,{shadow:false}),glazing.build(panes,{shadow:false}));
}

// Recessed interior, concrete sill, open bays, peeling blue fascia. Left
// empty so light and the structure behind the booth remain visible.
export function commentaryBox(g,phys,profile,back){
  const concrete=new BoxBatch(),panels=new BoxBatch(),jambs=new BoxBatch(),dark=new BoxBatch();
  const glass=new BoxBatch(),cables=new CylBatch(),rng=mulberry32(171025);
  const x0=-6.27,x1=10.27,front=65.28,rear=70.92,bottom=8.231,top=11.42;
  const x=(x0+x1)/2,z=(front+rear)/2,w=x1-x0,d=rear-front;
  concrete.add(x,bottom,z,w+.31,.338,d+.295);
  concrete.add(x,top,z,w+.367,.194,d+.317);
  concrete.add(x,bottom+.595,front,w,1.097,.238);
  concrete.add(x,bottom+1.18,front-.045,w+.15,.135,.39);
  concrete.add(x,top-.211,front,w,.223,.25);
  dark.add(x,bottom+1.625,rear,w,2.9,.281);
  dark.add(x,bottom+.181,z,w,.033,d);
  for(const side of [x0,x1]){
    concrete.add(side,bottom+.65,z,.218,1.192,d);
    concrete.add(side,bottom+1.72,rear-.17,.267,2.98,.262);
    concrete.add(side,bottom+1.18,z,.312,.126,d);
    for(let j=1;j<5;j++)jambs.add(side,bottom+2.114,front+d*j/5,.109,1.755,.097);
  }
  for(let i=0;i<=10;i++){
    const cx=x0+w*i/10;
    jambs.add(cx,bottom+2.1,front,.108,1.915,.128);
    if(i===10)continue;
    panels.add(cx+.814,bottom+.609,front-.132,w/10-.042,.864,.041);
    if(i%3===0)jambs.add(cx+.827,bottom+2.64,front,1.64,.045,.054,0,0,i===6?.108:0);
    if(i===1||i===4||i===8)glass.add(cx+.827,bottom+2.138,front+.026,1.551,1.727,.025);
    if(i%2)continue;
    concrete.add(cx,bottom+2.057,front+.119,.185,2.014,.298);
    for(const u of [front+.191,rear-.297]){
      const y=profile((back+.8-u)/27)-.19;
      concrete.add(cx,(top+y)/2,u,.237,y-top,.29);
    }
    const sit=level(.42,Math.floor((rear-.334-46)/1.36));
    concrete.add(cx,.5*(bottom+sit),rear-.334,.262,bottom-sit,.38);
    beam(cables,[cx,top+.105,front+.2],[cx,top+1.7,rear-.21],.023);
    if(rng()>.51)beam(cables,[cx,bottom+1.213,front-.11],[cx+.49,bottom+2.92,front-.117],.019);
  }
  // Keep the route below the projecting floor clear.
  phys.addBoxC(x,(bottom+top)/2,z,w,top-bottom+.33,d,{walk:false});
  const blue=weathered(0x547887,'OLD_BLUE');
  g.add(concrete.build(weathered(0xb2a994),{bevel:.027}),panels.build(blue,{bevel:.012}),
    jambs.build(MAT.rustDark,{bevel:.009}),dark.build(weathered(0x3a3831)),cables.build(MAT.rustDark,{shadow:false}),
    glass.build(new THREE.MeshLambertMaterial({color:0x415b61,transparent:true,opacity:.61,depthWrite:false}),{shadow:false}));
}

export function touchline(g,frontZ){
  // Slim posts bend over the service strip. The wire is cut away at
  // both ends for the two existing approach ramps.
  const uprights=new CylBatch(),footings=new BoxBatch();
  for(let i=0;i<=47;i++){
    const x=-70.5+i*3;
    footings.add(x,1.744,frontZ,.135,.1,.138);
    beam(uprights,[x,1.74,frontZ],[x,3.543,frontZ],.023);
    beam(uprights,[x,3.54,frontZ],[x,3.921,frontZ-.143],.025);
  }
  for(const y of [1.82,2.941,3.54])beam(uprights,[-70.5,y,frontZ],[70.5,y,frontZ],.015);
  const net=new THREE.Mesh(new THREE.PlaneGeometry(141,1.708),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec2 wire;
      void main(){
        wire=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 wire;
      void main(){
        vec2 a=vec2(wire.x*1.3+wire.y,wire.x*1.3-wire.y)*11.;
        vec2 t=abs(fract(a)-.5),d=max(vec2(.001),fwidth(a));
        float line=max(1.-smoothstep(.008,.024+d.x*.51,t.x),1.-smoothstep(.008,.024+d.y*.51,t.y));
        float opacity=mix(.39*line,.048,smoothstep(.16,1.23,max(d.x,d.y)));
        gl_FragColor=vec4(.065,.043,.03,opacity);
      }`
  }));
  net.position.set(0,2.676,frontZ);
  g.add(net,uprights.build(MAT.rustDark,{shadow:false}),footings.build(MAT.rustDark,{shadow:false}));
}
// Transverse arches seen beyond the first bay in 17:09:16.
// Their lowest springing points clear the room door lintels.
export function crossingArches(g,material,spacing){
  const cap=new THREE.Shape();
  cap.moveTo(68.08,4.602);cap.lineTo(74.996,4.602);cap.lineTo(74.996,2.54);
  cap.lineTo(74.62,2.54);
  for(let k=0;k<=36;k++){
    const t=k*Math.PI/36;
    cap.lineTo(71.55+3.07*Math.cos(t),2.54+1.592*Math.sin(t));
  }
  cap.lineTo(68.08,2.54);cap.closePath();
  const arch=new THREE.ExtrudeGeometry(cap,{depth:.418,bevelEnabled:true,bevelThickness:.017,
    bevelSize:.018,bevelSegments:2,curveSegments:20});
  arch.rotateY(-Math.PI/2);
  const vaults=new THREE.InstancedMesh(arch,material,6);
  const trim=new BoxBatch(),section=new THREE.Matrix4();
  for(let i=0;i<6;i++){
    const x=-75+(1+4*i)*spacing;
    vaults.setMatrixAt(i,section.makeTranslation(x+.209,0,0));
    for(const z of [68.273,74.82]){
      trim.add(x,2.514,z,.61,.133,.538);
      trim.add(x,2.617,z,.677,.089,.613);
    }
  }
  vaults.name='gallery cross arches';vaults.receiveShadow=vaults.castShadow=true;
  g.add(vaults,trim.build(material,{bevel:.021}));
}

// Close the exposed ends beneath the bleachers. The arcade remains open
// at both ends, including the interior path through each of the side bays.
export function terraceEnds(g,spec,side){
  const section=new THREE.Shape();
  const {len,rows:count,z0,depth,rise}=spec;
  section.moveTo(z0,.061);
  for(let j=0;j<count;j++){
    section.lineTo(z0+j*depth,level(rise,j)-.017);
    section.lineTo(z0+(j+1)*depth,level(rise,j)-.017);
  }
  if(side>0){
    section.lineTo(z0+count*depth,4.66);
    section.lineTo(67.298,4.66);
    section.lineTo(67.298,.061);
  }else section.lineTo(z0+count*depth,.061);
  section.closePath();
  const flank=new THREE.ExtrudeGeometry(section,{depth:.288,bevelEnabled:false});
  flank.rotateY(-side*Math.PI/2);
  const mat=weathered(0x8b8173);
  for(const sign of [-1,1]){
    const wall=new THREE.Mesh(flank,mat);
    wall.position.x=sign*(len*.5-.14)+side*.144;
    wall.receiveShadow=wall.castShadow=true;g.add(wall);
  }
}
