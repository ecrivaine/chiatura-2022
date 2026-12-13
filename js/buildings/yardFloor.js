import * as THREE from 'three';
import { MINE, ROAD_POINTS, RAIL_POINTS } from '../config.js';
import { fbm, mulberry32, sampleSpline, smoothstep } from '../util.js';
import { stockpile, oreFootprints } from './stockpile.js';
import { sidingGrowth } from '../pioneers.js';
import { shared } from '../daylight.js';
import { Fabrication, paint } from './fabrication.js';

// A signed plan of the tracks and compacted haul road. The RGB channels
// locate ballast, the gravel lane and its two worn wheel paths respectively.
function routeMasks(routes,road,beds,low) {
  const canvas=document.createElement('canvas');
  const scale=low?6:10;
  canvas.width=256*scale;canvas.height=Math.round(canvas.width*2/3);
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,canvas.height*3/512);ctx.translate(440,52);
  ctx.fillStyle='#000';ctx.fillRect(-440,-52,256,171);
  ctx.globalCompositeOperation='lighter';
  ctx.lineJoin='round';ctx.lineCap='round';
  function stroke(path,width,color,offset=0){
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;
    path.forEach(([x,z],i)=>{
      const p=path[Math.max(i-1,0)],q=path[Math.min(path.length-1,i+1)];
      const a=Math.atan2(q[1]-p[1],q[0]-p[0]);
      ctx.lineTo(x-Math.sin(a)*offset,z+Math.cos(a)*offset);
    });
    ctx.stroke();
  }
  for(let j=0;j<6;j++){
    for(const line of routes)stroke(line,6.55-j*.8,'#2a0000');
    stroke(road,10.3-j*1.07,'#002a00');
    for(const d of [-1.13,1.13])stroke(road,1.32-.176*j,'#00002a',d);
  }
  // The fourth channel stores contact falloff in the same plan. Keep
  // the rail mask separate from the broad, noisy shoulder of the bed.
  const source=ctx.getImageData(0,0,canvas.width,canvas.height);
  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='#000';ctx.fillRect(-440,-52,256,171);
  for(const bed of beds){
    ctx.save();ctx.translate(bed.x,bed.z);ctx.rotate(Math.atan2(bed.dz,bed.dx));
    const n=Math.round(bed.half*2/bed.step);
    for(const r of [.27,.145,.081,.039,0]){
      ctx.fillStyle='rgba(255,255,255,.21)';
      for(const side of [-1,1])ctx.fillRect(-bed.half,side*bed.off-.068-r,2*bed.half,.136+2*r);
      ctx.fillStyle='rgba(255,255,255,.39)';
      for(let k=0;k<n;k++){
        const along=(k+.5)*bed.step-bed.half;
        ctx.fillRect(along-.112-r*.72,-1.224-r,.224+r*1.44,2.448+2*r);
      }
    }
    ctx.restore();
  }
  const mask=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  for(let j=0;j<mask.length;j+=4)source.data[j+3]=mask[j];
  const map=new THREE.DataTexture(source.data,canvas.width,canvas.height);
  map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipMapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  map.flipY=false;map.anisotropy=4;
  shared.uYardMap={value:map};
}

// Use angular, snapped chips instead of the same round boulder at every
// scale. Split the instances into 24 m lengths to cull the unseen fans.
function scatter(group,world){
  const list=[],rng=mulberry32(73109);
  function add(x,y,z,s,ore=false){
    list.push([x,y,z,s,ore]);
  }
  function finish(){
    const shapes=[];
    for(let k=0;k<3;k++){
      const geo=new THREE.IcosahedronGeometry(1,0),pos=geo.attributes.position;
      const colors=[];
      for(let j=0;j<pos.count;j++){
        const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
        const q=.94+.213*Math.sin(11*x+21*y+9*z+k*21.613);
        pos.setXYZ(j,(x+.137*y)*q,Math.min(.726-.159*x,(y+.17*x)*q),z*q);
        const base=.65+.37*y;
        colors.push(base,base,base);
      }
      geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      geo.computeVertexNormals();shapes.push(geo);
    }
    const mat=new THREE.MeshStandardMaterial({roughness:.962,vertexColors:true});
    mat.userData.finish='CRUSH';
    const buckets=new Map();
    const {data,width,height}=shared.uYardMap.value.image;
    const px=width/256;
    const tint=new THREE.Color(),o=new THREE.Object3D();
    const beds=[0x685e57,0x8e7f70,0x726861,0xa09180,0x5e5956,0x504d49];
    const fines=[0x81746d,0x726761,0x5d534d,0x97867a,0x4e4643,0xa19485];
    for(const item of list){
      const [x,y,z,r]=item;
      const key=Math.floor(x/24)*10+Math.floor(z/29);
      if(!buckets.has(key))buckets.set(key,[]);
      buckets.get(key).push(item);
      if(y>.063||r<.032)continue;
      const a=(x+440)*px,b=(z+52)*height*3/512,d=Math.max(.93,px*r*1.93);
      for(let j=Math.floor(b-d);j<b+d;j++)for(let i=Math.floor(a-d);i<a+d;i++){
        if(i<0||j<0||i>=width||j>=height)continue;
        const m=Math.max(0,1-((a-i-.5)**2+(b-j-.5)**2)/(d*d));
        const idx=(j*width+i)*4+3;
        data[idx]=Math.min(255,data[idx]+149*m*m);
      }
    }
    shared.uYardMap.value.needsUpdate=true;
    group.userData.chips=list.length;
    const tiles=[];
    for(const [key,items] of buckets){
      const batch=new THREE.InstancedMesh(shapes[Math.abs(key)%3],mat,items.length);
      items.forEach(([x,y,z,s,ore],i)=>{
        o.position.set(x,y,z);
        o.scale.set(s*(.71+.74*rng()),s*(.43+.43*rng()),s*(.37+.58*rng()));
        o.rotation.set(.61*(rng()-.5),6.28*rng(),.67*(rng()-.5));o.updateMatrix();
        batch.setMatrixAt(i,o.matrix);
        const palette=ore?fines:beds;
        tint.set(palette[Math.floor(rng()*palette.length)]);
        batch.setColorAt(i,tint.multiplyScalar(.62+.64*rng()));
      });
      batch.name='crushed stone';batch.receiveShadow=true;
      batch.computeBoundingSphere();
      group.add(batch);tiles.push(batch);
    }
    world.updaters.push(()=>{
      for(const mesh of tiles){
        const bound=mesh.boundingSphere;
        mesh.visible=bound.center.distanceTo(world.camera.position)<bound.radius+(world.quality.lowPower?43:72);
      }
    });
  }
  return {add,finish};
}

// Spill from the gap between the retaining walls, along the joints
// and in dark ribbons at the outer edges of the gravel road.
function looseLoads({terrain,phys,quality},add,road){
  const rng=mulberry32(57934),low=quality.lowPower;
  function drop(x,z,r,ore){
    let y=terrain.heightAt(x,z);
    if(z<61)for(const s of phys.surfaces){
      if(x>=s.x0&&x<s.x1&&z>=s.z0&&z<s.z1)y=Math.max(y,s.heightAt(x,z));
    }
    add(x,y-r*.058,z,r,ore);
  }
  function pocket(x,z,w,d,n,ore=true){
    const size=.047+.061*rng();
    for(let k=0;k<n*(low?.42:1);k++){
      const phi=rng()*6.283,a=rng()**.63;
      const s=k===0?size:(.012+size*.73*rng()**1.47)*(1.-.57*a);
      drop(x+w*a*Math.cos(phi),z+d*a*Math.sin(phi),s,ore);
    }
  }
  for(const [a,b,v] of MINE.oreWall){
    for(let j=0;j<(b-a)*1.44;j++){
      const x=a+(b-a)*rng();
      pocket(x,v+.461+rng()**1.77*.523,.26+.68*rng(),.119+.46*rng(),18+rng()*37);
    }
  }
  for(let j=0;j<103;j++){
    const reach=rng()**1.37;
    pocket(-289.81+(rng()-.5)*(4.67+reach*3.8),57.527+reach*4.371,.54,.66,15+rng()*38);
  }
  for(let j=0;j<235;j++){
    const x=-382+129*rng(),z=65.5+4.5*rng();
    pocket(x,z,.42+1.063*rng(),.19+.31*rng(),6+rng()*21,rng()>.27);
  }
  for(let j=1;j<road.length;j++){
    const [ax,az]=road[j-1],[bx,bz]=road[j];
    if(bx> -222||bx< -412)continue;
    for(const side of [-1,1])for(let k=0;k<(ax-bx)*2.55;k++){
      const t=rng(),x=ax+(bx-ax)*t;
      const offset=3.74+.436*Math.sin(x*.418)+.67*(rng()-.5);
      const z=az+(bz-az)*t+side*offset;
      const s=rng();
      pocket(x,z,.29+.72*s,.17+.34*s,9+31*s,false);
    }
  }
}

function yardWeeds(group,terrain,low,rng) {
  const positions=[], colors=[];
  function point(x,y,z,c,k){
    positions.push(x,y,z);colors.push(c.r*k,c.g*k,c.b*k);
  }
  const col=new THREE.Color();
  // Rail verge, retaining wall foot, and the tall, sun-bleached stalks
  // which frame the shunter in 17:33:48.
  for(const [left,right,axis,spread,num,h] of [
    [-369,-269,59.9,1.16,950,.84],[-336,-269,75.64,1.1,1210,.89],
    [-364,-273,87.54,1.58,1800,.49],[-346,-287,93.66,1.64,1260,.57],
    [-347,-269,99.35,1.91,1120,.62],[-330,-282,69.83,.78,790,.62],
    [-371,-289,90.57,1.06,960,.25],[-342,-294,96.7,1.14,892,.259],
    [-364,-300,51.33,1.56,401,.62],[-406,-377,70.6,2.4,490,.8]
  ]){
    for(let i=0;i<num*(low?.48:1);i++){
      const x=left+rng()*(right-left),z=axis+(rng()-.5)*2*spread;
      if(Math.abs(x+296)<1.62 && z>73.5&&z<76.5)continue;
      const density=2*fbm(x*.29,z*.53,3);
      if(density<.443)continue;
      const y=terrain.heightAt(x,z)-.024, size=(.23+.94*rng())*h*(.29+density*.73);
      const pale=rng()>.78;
      col.set(pale?0x9c865e:rng()>.5?0x48582f:0x657531);
      for(let j=0;j<9;j++){
        const a=j*2.39+rng(),b=size*(.45+rng()*.55),dx=Math.cos(a)*b*.43,dz=Math.sin(a)*b*.43;
        const w=.004+rng()*.009;
        const qx=x+.13*Math.sin(a)*rng(),qz=z+.13*Math.cos(a)*rng();
        const wx=w*Math.sin(a),wz=-w*Math.cos(a);
        const mx=qx+dx*.29,mz=qz+dz*.29,my=y+.63*b;
        point(qx-wx,y,qz-wz,col,.18);point(qx+wx,y,qz+wz,col,.23);point(mx-wx*.63,my,mz-wz*.63,col,.72);
        point(qx+wx,y,qz+wz,col,.23);point(mx+wx*.63,my,mz+wz*.63,col,.69);point(mx-wx*.63,my,mz-wz*.63,col,.72);
        point(mx-wx*.63,my,mz-wz*.63,col,.72);point(mx+wx*.63,my,mz+wz*.63,col,.69);point(qx+dx,y+b,qz+dz,col,1.04);
      }
      if(size>.31 && i%4===0){
        const px=x+size*.14,py=y+size*1.24;
        point(x-.008,y,z,col,.43);point(x+.008,y,z+.016,col,.49);point(px,py,z+.097,col,1.);
        const bloom=new THREE.Color(i%11?0xcac596:0xaf7798);
        for(let j=0;j<5;j++){
          const dx=px+Math.cos(2.4*j)*.036,dz=z+.097+Math.sin(2.4*j)*.036;
          point(px,py-.016,z+.097,bloom,.58);point(dx,py+.018,dz,bloom,1.12);point(dx+.017,py,dz-.013,bloom,1.12);
        }
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const meadow=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  meadow.name='railway herbs';group.add(meadow);
}

export function buildYardFloor(world,group){
  const {terrain,phys,quality}=world;
  const low=quality.lowPower,rng=mulberry32(80801);
  const routes=[RAIL_POINTS,...MINE.sidings].map(path=>sampleSpline(path,8));
  const road=sampleSpline(ROAD_POINTS,10);
  routeMasks(routes,road,phys.railBed,low);
  const scatterer=scatter(group,world);
  const ore=new THREE.MeshStandardMaterial({roughness:1,vertexColors:true});
  ore.userData.finish='SPOIL';
  const first=phys.surfaces.length;
  for(const data of MINE.stockpiles)stockpile(group,phys,terrain,data,scatterer.add,ore,low);
  shared.uOreFoot={value:oreFootprints(phys.surfaces.slice(first),terrain)};
  const works=new Fabrication(),wall=paint(0x484446,'SILO'),edge=paint(0x393637,'SILO');
  for(const [x0,x1,z] of MINE.oreWall){
    const num=Math.ceil((x1-x0)/4.5),w=(x1-x0)/num;
    for(let i=0;i<num;i++){
      const px=x0+(i+.5)*w,h=1.23+rng()*.13;
      works.box(wall,px,h*.5-.03,z,w-.027,h+.06,.574);
      works.box(edge,px,h-.01,z,w-.013,.117,.635);
      for(const k of [-1,1])works.box(edge,px,h*.52+k*h*.204,z+.288,w-.016,.019,.019);
      // Fine spillage catches on the broken lip of the retaining wall.
      const capGrains=mulberry32(317+i*11-Math.floor(x0));
      for(let j=0;j<(low?37:117);j++){
        const dx=(capGrains()-.5)*(w-.053);
        const zc=z-.28+capGrains()**1.37*.53;
        const size=.018+.071*capGrains()**2.4;
        scatterer.add(px+dx,h+.047,zc,size,true);
      }
    }
    phys.addBoxC((x0+x1)/2,.657,z,x1-x0,1.37,.64,{walk:false});
    for(let j=0;j<260;j++){
      const x=x0+rng()*(x1-x0);
      scatterer.add(x,0,z+.36+rng()**2*1.16,.022+.14*rng()**3,true);
    }
  }
  works.flush(group,{bevel:.014});
  // Road shoulder grades from loose fist-sized fragments to fines on the
  // compact wheel paths. Tie the distribution to the actual road spline.
  for(let i=0;i<(low?1730:4080);i++){
    const x=-398+rng()*194;
    const a=road.findIndex(p=>p[0]<x);
    if(a<1)continue;
    const [u,v]=road[a-1],[xx,zz]=road[a];
    const off=(rng()<.5?-1:1)*(rng()<.72?3.61+(rng()-.5)*2.37:rng()*4.8);
    const z=v+(zz-v)*(x-u)/(xx-u)+off;
    const s=(.017+.117*rng()**2.5)*(.18+.84*smoothstep(1.5,3.9,Math.abs(off)));
    scatterer.add(x,terrain.heightAt(x,z)-s*.053,z,s);
  }
  for(let i=0;i<(low?850:1940);i++){
    const x=-376+104*rng(),z=[63.2,72,90.6,96.7][i%4]+(rng()-.5)*4.49;
    scatterer.add(x,terrain.heightAt(x,z),z,.022+.097*rng()**2,.6>rng());
  }
  // Small groups of broken ballast sit against the sleepers. Put more
  // fragments on the shoulders, fewer in the centre and none on rails.
  for(const bed of phys.railBed){
    if(bed.x< -408||bed.x> -242)continue;
    const n=Math.round(2*bed.half/bed.step);
    for(let k=0;k<n;k++){
      const u=(k+.5)*bed.step-bed.half;
      const count=(low?6:16)*(.32+1.38*rng());
      for(let j=0;j<count;j++){
        const v=(rng()<.5?1:-1)*(rng()<.77?1.018+.957*rng()**1.48:rng()*.596);
        const s=.017+.068*rng()**1.96;
        const along=u+(rng()-.5)*bed.step;
        if(Math.abs(along-u)<.128+s&&Math.abs(v)<1.214)continue;
        const x=bed.x+bed.dx*along-bed.dz*v,z=bed.z+bed.dz*along+bed.dx*v;
        scatterer.add(x,terrain.heightAt(x,z)-s*.068,z,s,rng()<.61);
      }
    }
  }
  looseLoads(world,scatterer.add,road);
  scatterer.finish();
  yardWeeds(group,terrain,low,rng);
  sidingGrowth(group,world);
}
