// The disused building at the NW corner of the apron. The positions of
// the two doors and the climb to the broken landing are part of the route.
import * as THREE from 'three';
import {BoxBatch,MAT} from '../helpers.js';
import {lime,paving} from '../masonry.js';
import {mulberry32} from '../util.js';

export function buildEmptyBuilding(world){
  const {scene,phys}=world;
  const g=new THREE.Group();g.name='emptyBuilding';
  const wall=lime(),floor=paving(),foundation=new THREE.MeshStandardMaterial({color:0x999388,roughness:.99});
  foundation.userData.finish='TERRACE';
  const plaster=new BoxBatch(),frames=new BoxBatch(),sills=new BoxBatch(),spalls=new BoxBatch();
  const glass=new BoxBatch(),timber=new BoxBatch(),rust=new BoxBatch();
  const rng=mulberry32(130052);
  const lintel=new THREE.MeshStandardMaterial({color:0x8d8170,roughness:.968});
  lintel.userData.finish='TERRACE';
  // Build a pier and a sill on each side of the actual window opening.
  // The short and long faces share the same dimensions in metres.
  function face(axis,fixed,from,to,count,out,doors=[]){
    const add=(batch,u,y,w,h,depth,offset=0)=>{
      const normal=fixed+out*offset;
      if(axis==='x')batch.add(u,y,normal,w,h,depth);
      else batch.add(normal,y,u,depth,h,w);
    };
    const solid=(a,b,lo,hi)=>{
      if(axis==='x')phys.addBox(a,b,lo,hi,fixed-.2,fixed+.2,{walk:false});
      else phys.addBox(fixed-.2,fixed+.2,lo,hi,a,b,{walk:false});
    };
    function bay(u,y,w,h,abandoned){
      add(sills,u,y-h*.5-.053,w+.21,.107,.55,.021);
      add(sills,u,y+h*.5+.082,w+.19,.166,.461);
      for(const s of [-1,1]){
        add(frames,u+s*(w*.5-.036),y,.072,h,.12);
        add(frames,u,y+s*(h*.5-.032),w,.065,.118);
      }
      const vertical=rng()<.13;
      if(vertical)add(rust,u+.047,y+.17,.043,h-.34,.05);
      else add(frames,u,y,.049,h,.078);
      add(frames,u,y+.249,w,.043,.087);
      for(const side of [-1,1]){
        if(rng()<(abandoned?.16:.34))add(glass,u+side*w*.25,y+.392+.25*(h-1.13),w*.5-.073,h*.5-.306,.014);
        if(!vertical&&rng()<.17)add(glass,u+side*w*.25,y-.25*h+.14,w*.5-.072,h*.5+.186,.012);
      }
    }
    const end=to-from,centre=.5*(from+to);
    const edges=[from];
    for(const d of doors)edges.push(d-1.2,d+1.2);
    edges.push(to);
    for(let i=0;i<edges.length-1;i++){
      const a=edges[i],b=edges[i+1],width=b-a;
      if(i%2){
        const u=(a+b)*.5;
        add(plaster,u,2.867,width,.334,.4);
        add(sills,u,2.78,width+.29,.159,.518);
        for(const k of [-1,1]){
          add(rust,u+1.16*k,1.374,.075,2.715,.16,.108);
          for(const y of [.51,2.162])add(frames,u+1.128*k,y,.17,.13,.087,.204);
        }
        add(sills,u,.131,width,.035,.623,.022);
        solid(a,b,2.7,9.5);
        continue;
      }
      solid(a,b,0,9.5);
      const m=Math.max(1,Math.round(width/3.16)),s=width/m;
      for(let j=0;j<m;j++){
        const u=a+s*(j+.5),w=Math.min(2.02,s-.786);
        add(plaster,u,.552,s,1.104,.4);
        add(plaster,u,2.824,s,.422,.4);
        for(const k of [-1,1])add(plaster,u+k*(s+w)*.25,1.859,(s-w)*.5,1.51,.4);
        bay(u,1.859,w,1.51,true);
      }
    }
    const step=end/count;
    for(const lo of [3.035,6.035]){
      add(plaster,centre,lo+.401,end,.802,.4);
      add(plaster,centre,lo+2.875,end,.25,.4);
      for(let i=0;i<count;i++){
        const u=from+(i+.5)*step,w=Math.min(2.09,step-.682);
        for(const k of [-1,1])add(plaster,u+k*(step+w)*.25,lo+1.776,(step-w)*.5,1.948,.4);
        bay(u,lo+1.776,w,1.948,false);
      }
      // Scars in the wall where the removed floors met the structure.
      add(sills,centre,lo+.057,end,.205,.49,-.067);
      for(let i=0;i<count;i++){
        const u=from+(i+.5)*step;
        if(rng()>.34)add(timber,u,lo+.097,.201,.207,.34+.61*rng(),-.398);
        if(rng()>.36)add(spalls,u-.41,lo+.18,.213,.072,.384,-.262);
      }
    }
    add(plaster,centre,9.225,end,.38,.4);
    for(let i=0;i<count;i++)add(sills,from+(i+.5)*step,9.442,step-.026,.148,.548);
  }
  face('x',-36.8,-102,-78,8,-1);
  face('z',-101.8,-36.59,-25.41,4,-1);
  face('z',-78.2,-36.59,-25.41,4,1);
  face('x',-25.2,-102,-78,8,1,[-96,-83]);
  const panes=new THREE.MeshPhongMaterial({color:0x659091,transparent:true,opacity:.52,side:THREE.DoubleSide,depthWrite:false});
  g.add(plaster.build(wall,{bevel:.015}),frames.build(MAT.rustDark,{shadow:false}),
    rust.build(MAT.rust,{shadow:false}),sills.build(lintel,{bevel:.014}),
    spalls.build(lintel,{shadow:false}),glass.build(panes,{shadow:false}));
  const slab=(x,y,z,w,h,d,angle=0)=>{
    const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),h>1.7||angle!==0?foundation:floor);
    b.position.set(x,y,z);b.rotation.x=angle;b.castShadow=b.receiveShadow=true;g.add(b);
  };
  slab(-90,.062,-31,24,.116,12);
  phys.addBox(-102,-78,0,.12,-37,-25,{solid:false});
  // Leave the collapsed roof open to sunlight.
  for(let x=-100;x< -80;x+=2.1){
    if(rng()<.55)timber.add(x,8.94,-31,.18,.308,11.66,0,0,(rng()-.5)*.326);
    else{
      const extent=1.05+3.48*rng();
      timber.add(x,8.967,-36.63+extent*.5,.19,.289,extent,0,.156*rng());
    }
  }
  g.add(timber.build(MAT.wood,{bevel:.012}));
  slab(-98,9.2,-31,8,.3,12);
  phys.addBoxC(-98,9.2,-31,8,.3,12);
  const run=6.26,rise=3.33,angle=Math.atan2(rise,run);
  const low=-27.002,high=low-run;
  slab(-97,1.785-.14/Math.cos(angle),(low+high)*.5,3.2,.28,Math.hypot(run,rise)+.19,angle);
  phys.addRamp(-97,low,-97,high,1.6,.12,3.45);
  slab(-97.5,3.3,-35,9,.3,3.6);
  phys.addBoxC(-97.5,3.3,-35,9,.3,3.6);
  // Buttress the two ends instead of leaving the landing suspended.
  for(const x of [-101.02,-93.37])slab(x,1.627,-33.61,.419,3.099,.48);

  // Chips, short brick fragments and collapsed wall strips, with the
  // clear line between the two doors and the ramp left undisturbed.
  const broken=new THREE.IcosahedronGeometry(1,0);
  const pieces=new THREE.InstancedMesh(broken,new THREE.MeshStandardMaterial({roughness:.97}),world.quality.lowPower?285:577);
  const footprints=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 markUV;
      void main(){
        markUV=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 markUV;
      void main(){
        float f=max(0.,1.-dot(markUV,markUV));
        gl_FragColor=vec4(.018,.014,.009,.66*f*f);
      }`
  }),pieces.count);
  let n=0;
  const o=new THREE.Object3D(),tone=new THREE.Color();
  for(let i=0;i<pieces.count;i++){
    const x=-101.3+22.48*rng();
    const z=-36.29+10.5*rng();
    const safe=(Math.abs(x+97)<1.9||Math.abs(x+83)<1.41||z> -28.3);
    const s=(.017+.43*rng()**4)*(safe?.143:1);
    o.rotation.set(rng()*.35,rng()*Math.PI,rng()*.553);
    o.scale.set(s*1.43,s*.45,s*.83);o.position.set(x,.121+s*.34,z);
    o.updateMatrix();pieces.setMatrixAt(i,o.matrix);
    tone.set(rng()<.31?0x945a43:0xb7b09e).multiplyScalar(.46+.56*rng());
    pieces.setColorAt(i,tone);
    if(s>.039){
      const rotation=o.rotation.y;
      o.rotation.set(-Math.PI*.5,rotation,0,'YXZ');o.position.y=.125;
      o.scale.set(s*4.21,s*3.11,1);o.updateMatrix();
      footprints.setMatrixAt(n++,o.matrix);
      o.rotation.order='XYZ';
    }
  }
  footprints.count=n;
  pieces.receiveShadow=pieces.castShadow=true;g.add(pieces,footprints);
  scene.add(g);
  return g;
}
