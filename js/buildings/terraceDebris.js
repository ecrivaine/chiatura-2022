// Cut fragments sit flat on their tread. A broken pane has a thin green
// section, a pale chipped edge and a separate sky reflection on its face.
import * as THREE from 'three';
import { shared, lightingGLSL } from '../daylight.js';
import { mulberry32 } from '../util.js';
import { inPassage, passage, passageHeight } from '../passage.js';
import { StepDebris } from '../stepDebris.js';
import { TerraceFooting } from '../terraceFooting.js';
import { level, aisles } from './stands.js';
import { FragmentBatch, fractureRock, fractureGlass, brokenSheets } from './fractureMeshes.js';

const tau=2*Math.PI;
const concrete=[0x958d7d,0xb5afa4,0x77746e,0x938e82,0xa3a3a0,0x68655f,0xc0b9a8];
const glazing=[0xabccc7,0x86b3b4,0xc3d5ce,0xb1c8c4,0x54897b,0xaccdda,0x81a5a6];

function shardsMaterial(fade){
  return new THREE.ShaderMaterial({
    uniforms:{...shared,uFade:{value:fade}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
    forceSinglePass:true,
    vertexShader:`
      attribute vec4 facet;
      varying vec3 vP;
      varying vec4 vFacet;
      void main(){
        vP=(modelMatrix*vec4(position,1.)).xyz;
        vFacet=facet;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }`,
    fragmentShader:lightingGLSL+`
      uniform vec2 uFade;
      varying vec3 vP;
      varying vec4 vFacet;
      void main(){
        vec3 view=normalize(cameraPosition-vP);
        vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
        if(dot(n,view)<0.)n=-n;
        vec3 ray=reflect(-view,n);
        vec4 grit=texture2D(uNoise,vP.xz*vec2(1.65,1.38));
        float cloud=.43*grit.r+.23*grit.g+.34*texture2D(uNoise,vP.xz*.237).b;
        float edge=smoothstep(.21,.44,vFacet.a)*(1.-smoothstep(.58,.982,vFacet.a));
        float bevel=1.-smoothstep(.05,.37,vFacet.a);
        float grazing=pow(1.-max(.0,dot(n,view)),4.);
        // Mix the open side of the roof, tree line and window strips.
        // A sharp flash moves across a few tilted faces, never every edge.
        float roof=smoothstep(48.,63.,vP.z);
        float sky=smoothstep(.076,.51,ray.y+.22*grit.b);
        float opening=1.-roof*smoothstep(-.89,-.091,ray.z);
        float window=1.-smoothstep(.0,.063,abs(ray.z+.62-.14*ray.x));
        float flash=pow(max(0.,dot(ray,uSun)),367.)*opening;
        float sheen=sky*opening*(.18+.716*grazing)+.27*window*roof;
        vec3 base=vFacet.rgb*(.076+.272*cloud+.418*sheen);
        vec3 light=vec3(.66,.84,.95)*(.293*sheen+.451*edge*(.43+grit.b));
        light+=vec3(.98,.88,.63)*flash*(.48+.65*grit.r);
        float alpha=.341+.39*grazing+.51*edge+.31*bevel+.77*flash+.233*cloud;
        vec3 face=mix(base+light,vec3(.028,.092,.074),bevel*.68);
        face+=vFacet.rgb*lamp(vP,n)*.52;
        float fade=1.-smoothstep(uFade.x,uFade.y,distance(cameraPosition,vP));
        gl_FragColor=vec4(face,fade*clamp(alpha,.0,.954));
      }`
  });
}

// Two channels in a single plan. Red is accumulated powder, green is
// the short contact occlusion just under a stone, shard or iron bracket.
function dustPlan(low){
  const scale=low?12:24,w=150*scale,h=64*scale;
  const bytes=new Uint8Array(w*h*2);
  function mark(x,z,radius,stretch,channel,strength){
    const a=(75+x)*scale,b=(32+(Math.abs(z)-45)*Math.sign(z))*scale;
    const rx=Math.max(.88,radius*scale),rz=Math.max(.83,stretch*scale);
    const top=Math.max(0,Math.floor(b-rz)),bottom=Math.min(h,Math.ceil(b+rz));
    const left=Math.max(0,Math.floor(a-rx)),right=Math.min(w,Math.ceil(a+rx));
    for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
      const d=1-((i+.5-a)/rx)**2-((j+.5-b)/rz)**2;
      if(d<=0)continue;
      const k=2*(j*w+i)+channel;
      bytes[k]=Math.min(255,bytes[k]+strength*d*d);
    }
  }
  const map=new THREE.DataTexture(bytes,w,h,THREE.RGFormat);
  map.generateMipmaps=true;map.minFilter=THREE.LinearMipMapLinearFilter;
  map.magFilter=THREE.LinearFilter;map.anisotropy=2;
  shared.uStepDust={value:map};
  return {mark,map};
}

export function scatterOnSteps(world,group,tiers){
  const low=world.quality.lowPower;
  const footing=world.terraceFooting=new TerraceFooting(tiers);
  const ground=footing.debris=new StepDebris();
  function rock(batch,x,y,z,r,colour,rng){
    const first=batch.xyz.length;
    fractureRock(batch,x,y,z,r,colour,rng);
    ground.add(x,y,z,r,false,batch.xyz,first,batch);
  }
  function paneChip(batch,x,y,z,r,shape,colour,rng){
    const first=batch.xyz.length;
    fractureGlass(batch,x,y,z,r,shape,colour,rng);
    ground.add(x,y,z,r,true,batch.xyz,first,batch);
  }
  const {mark,map}=dustPlan(low);
  const materials=[low?28:42,low?8:14].map((reach,index)=>{
    // Submerge tiny stones gradually and fade the glints before the
    // whole tile is culled so there is no visible row of popping debris.
    const fade=new THREE.Vector2(reach*(index?.62:.71),reach-.26);
    const stone=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.988});
    stone.userData.finish='SPALL';stone.userData.fade=fade;
    return {stone,panes:shardsMaterial(fade),reach};
  });
  const sheets=brokenSheets(),tint=new THREE.Color();
  const bounds=[],counts={rock:0,glass:0,blocks:0,slivers:0};
  const swathe=12.5;
  for(const [side,spec,details] of tiers){
    const {len,z0,depth,rise,rows}=spec;
    const slabs=details.slabs;
    const boards=Array.from({length:rows},()=>[]);
    const south=side>0;
    for(const [x,y,z,w,,d,angle] of details.boards){
      const row=Math.floor((z-z0)/depth);
      if(boards[row])boards[row].push({x,z,w:w/2,d:d/2,c:Math.cos(angle),s:Math.sin(angle)});
      mark(x,z,w*.782,d*.946,1,169);
    }
    for(const [x,y,z,w,,d] of details.anchors)mark(x,z,w*.99+.04,d+.04,1,164);
    const occupied=Array.from({length:rows},()=>new Map());
    const sections=new Map();
    for(const slab of slabs){
      const key=Math.floor((slab.start+slab.end)*.5/swathe);
      if(!sections.has(key))sections.set(key,[]);
      sections.get(key).push(slab);
    }
    // Seed each stretch independently. The low profile thins tiny
    // fragments with a separate random stream, preserving all landmarks.
    for(const [key,section] of sections){
      const seed=side*19893+key*51113;
      const rnd=mulberry32(seed),detail=mulberry32(seed+137),budget=mulberry32(seed+51);
      const R=(a,b)=>a+(b-a)*rnd();
      const banks=Array.from({length:3},()=>[
        [new FragmentBatch(),new FragmentBatch(true)],
        [new FragmentBatch(),new FragmentBatch(true)]
      ]);
      function place(row,x,t,r,part=null){
        const pane=part!==null;
        // Reject overhanging pieces and keep the raised stair flights clear.
        if(Math.abs(x)>len*.5-r*1.31||t<.151+r*.49||t>depth-.004-r*.79)return;
        if(!south&&aisles.some(a=>Math.abs(x-a)<1.21+r))return;
        const z=side*(z0+row*depth+t);
        if(south&&row<12&&inPassage(x,z,.08))return;
        for(const b of boards[row]){
          const dx=x-b.x,dz=z-b.z;
          if(Math.abs(dx*b.c-dz*b.s)<b.w+r*.53&&Math.abs(dx*b.s+dz*b.c)<b.d+r*.54)return;
        }
        if(pane)r*=r>.075?.799:.957;
        // Reserve a little space around heavy chunks. A chip falling
        // into an occupied pocket lodges there as a much smaller piece.
        if(r>.031){
          const bin=Math.floor(x*2),field=occupied[row];
          for(let b=bin-1;b<=bin+1;b++){
            const neighbours=field.get(b);
            if(!neighbours)continue;
            for(const other of neighbours){
              const gap=Math.hypot(x-other.x,t-other.t)-other.radius;
              if(gap<r*.62)r=Math.max(.012,gap*1.12);
            }
          }
          if(!pane&&r>.067){
            if(!field.has(bin))field.set(bin,[]);
            field.get(bin).push({x,t,radius:r*.782});
          }
        }
        // Record the loose surface before removing low-detail geometry.
        footing.deposit(side,row,x,t,r,pane);
        const fine=r<(pane?.036:.039);
        const [rockBatch,glassBatch]=banks[Math.floor(3*row/rows)][fine?1:0];
        if(low&&r<.093&&budget()<(fine?.728:r<.057?.404:.212))return;
        const y=level(rise,row)-.002-.001*(t-.191)/(depth-.348)-.001*Math.max(0,t-depth+.157)/.157;
        if(pane){
          tint.set(glazing[Math.floor(detail()*glazing.length)]).multiplyScalar(.741+.56*detail());
          paneChip(glassBatch,x,y+.00061,z,r,part.outline,tint,detail);
          mark(x,z,r*1.21+.018,r*.93+.014,1,75);
          counts.glass++;
          if(fine)counts.slivers++;
        }else{
          tint.set(concrete[Math.floor(detail()*concrete.length)]).multiplyScalar(.69+.58*detail());
          rock(rockBatch,x,y,z,r,tint,detail);
          mark(x,z,r*1.54+.022,r*1.14+.014,1,fine?101:182);
          if(r>.056){
            counts.blocks++;
            mark(x,z,r*2.47,r*1.708,0,138);
          }
          counts.rock++;
        }
      }
      function shower(row,x,t,mass,worn){
        const apron=R(.201,.561)*mass,depthBias=R(.119,.302);
        const number=Math.round(R(13,23)*mass);
        mark(x,side*(z0+row*depth+t),apron*1.55,depthBias*1.47,0,189);
        const size=(worn?.129:.091)*mass;
        if(rnd()<.674)place(row,x,Math.min(depth-.146,t),size*R(.77,1.32));
        for(let i=0;i<number;i++){
          const a=rnd()*tau,d=rnd()**.68;
          const lateral=Math.cos(a)*apron*d;
          const r=(.016+R(.04,.09)*rnd()**1.82)*(1.09-.45*d);
          place(row,x+lateral,t+Math.sin(a)*depthBias*d-.153*d*d,r);
        }
      }
      for(const {row,start,end,worn,breaks} of section){
        const span=end-start;
        // A piece broken off a tread ends up one level down. Keep
        // most material close to its origin, with a tail across the step.
        if(row>0)for(const [u,loss] of breaks){
          if(loss>.102||rnd()<.44)shower(row-1,u,depth-R(.13,.26),Math.min(1.67,.56+loss*6.34),worn);
        }
        for(let i=0,n=Math.ceil(span*R(.58,1.35));i<n;i++){
          const rear=rnd()<.74;
          shower(row,i?R(start,end):start+.086,rear?depth-R(.071,.29):R(.262,.688),R(.61,1.223),worn);
        }
        const loose=Math.floor(span*R(7.8,14.5));
        for(let j=0;j<loose;j++)place(row,R(start,end),R(.152,depth),.014+.064*rnd()**1.98);
        // Each patch has the related cells of one fractured pane.
        // A trail of splinters and dust runs outside its main footprint.
        const n=south?Math.ceil(span*R(.52,row>=14?1.79:1.44)):Math.floor(span*R(.154,.677));
        for(let i=0;i<n;i++){
          const x=start+(i+R(.05,.97))*span/n,t=R(.332,depth-.209),turn=R(-.59,.59);
          const c=Math.cos(turn),s=Math.sin(turn);
          const parts=sheets[Math.floor(rnd()*sheets.length)];
          const scale=R(.162,.284),spread=R(1.16,2.29);
          mark(x,side*(z0+row*depth+t),scale*1.72,scale*1.21,0,88);
          for(const part of parts){
            const u=scale*(part.x*spread+R(-.22,.22)),v=scale*(part.z+R(-.24,.24))*.884;
            place(row,x+u*c-v*s,t+u*s+v*c,Math.max(.021,Math.min(.153,scale*part.r*R(.519,1.031))),part);
          }
          for(let j=0;j<12;j++){
            const u=R(-.68,.68),v=R(-.369,.369);
            if(j%3===0)place(row,x+u,t+v,R(.011,.036));
            else place(row,x+u,t+v,.012+.042*rnd()**1.19,parts[Math.floor(rnd()*parts.length)]);
          }
        }
        const outliers=Math.floor(span*R(1.83,south?6.93:3.15));
        for(let j=0;j<outliers;j++){
          const parts=sheets[Math.floor(rnd()*sheets.length)];
          place(row,R(start,end),R(.165,depth),.016+.059*rnd()**1.37,parts[Math.floor(rnd()*parts.length)]);
        }
      }
      for(let b=0;b<banks.length;b++)for(let q=0;q<2;q++){
        const [rocks,panesHere]=banks[b][q];
        const {stone,panes,reach}=materials[q];
        const tile=new THREE.Group();tile.name=q?'tread fines':'tread debris';
        if(rocks.indices.length)tile.add(ground.mesh(rocks,stone));
        if(panesHere.indices.length)tile.add(ground.mesh(panesHere,panes));
        group.add(tile);
        const span=depth*rows/3;
        bounds.push({tile,x:(key+.5)*swathe,z:side*(z0+(b+.5)*span),span,reach});
      }
    }
  }
  // Loose chips collect in the recesses by the cheek walls, particularly
  // where the upper flight emerges into the open. Leave a worn footpath.
  {
    const rand=mulberry32(3107712),detail=mulberry32(80146);
    const rocks=new FragmentBatch(),panes=new FragmentBatch(true);
    const a=passage,b=footing.banks[1],run=(a.start-a.exit)/a.count;
    for(let i=0;i<a.count;i++){
      const middle=a.start-(i+.5)*run,open=middle<a.sky;
      const y=passageHeight(middle)-.001;
      const N=open?16+Math.floor(rand()*35):6+Math.floor(rand()*10);
      const parts=sheets[(i*13)%sheets.length];
      const bank=rand()<.51?-1:1;
      for(let j=0;j<N;j++){
        const pane=open&&rand()<.286,side=rand()<.77?bank:-bank;
        const edge=rand()**2.28;
        const x=a.x+side*(1.194-1.178*edge),z=middle+.288*(rand()-.5);
        const r=.011+(open?.064:.032)*(1-.58*edge)*rand()**1.83;
        if(open){
          const row=Math.floor((z-b.z0)/b.depth);
          footing.deposit(1,row,x,z-b.z0-row*b.depth,r,pane);
        }
        if(low&&r<.018&&j%2)continue;
        if(pane){
          tint.set(glazing[j%glazing.length]).multiplyScalar(.6+detail()*.59);
          paneChip(panes,x,y+.002,z,r,parts[j%parts.length].outline,tint,detail);
          counts.glass++;if(r<.036)counts.slivers++;
        }else{
          tint.set(concrete[j%concrete.length]).multiplyScalar(.59+detail()*.54);
          rock(rocks,x,y,z,r,tint,detail);counts.rock++;if(r>.056)counts.blocks++;
        }
        mark(x,z,r*1.44+.016,r*.893+.013,1,111);
      }
    }
    const tile=new THREE.Group();tile.name='passage spall';
    tile.add(ground.mesh(rocks,materials[0].stone),ground.mesh(panes,materials[0].panes));group.add(tile);
    bounds.push({tile,x:a.x,z:(a.start+a.exit)/2,span:a.start-a.exit,reach:materials[0].reach});
  }
  map.needsUpdate=true;
  ground.pack();
  group.userData.fragments=counts;
  world.updaters.push(()=>{
    const eye=world.camera.position;
    for(const {tile,x,z,span,reach} of bounds){
      const dx=Math.max(0,Math.abs(x-eye.x)-swathe*.5-3);
      const dz=Math.max(0,Math.abs(z-eye.z)-span*.5-1.44);
      tile.visible=dx*dx+dz*dz<reach*reach;
    }
  });
}
