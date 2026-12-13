// One alignment for the rail profile, chairs, sleepers, ground contact
// and the dog foot-height sampler. All dimensions are in metres.
import * as THREE from 'three';
import { BoxBatch, CylBatch } from '../helpers.js';
import { sampleSpline, mulberry32 } from '../util.js';
import { RAIL_POINTS, MINE } from '../config.js';
import { paint } from './fabrication.js';

// Rail cross-section from the underside round the running face. The last
// column is the amount of exposed metal. Sweep both edges about the same
// tangent at a bend so that the flange doesn't open up between segments.
const profile=[[-.07,.144,0],[.07,.144,0],[.07,.154,0],[.024,.163,0],[.009,.174,0],
  [.009,.208,0],[.032,.219,0],[.036,.239,.09],[.032,.248,.43],[.023,.252,.83],
  [-.023,.252,.83],[-.032,.248,.43],[-.036,.239,.11],[-.032,.219,0],[-.009,.208,0],
  [-.009,.174,0],[-.024,.163,0],[-.07,.154,0]];
function sweep(path,terrain,vertices,colors){
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),d=new THREE.Vector3();
  for(const side of [-.75,.75]){
    let prev;
    path.forEach(([x,z],i)=>{
      const p=path[Math.max(i-1,0)],q=path[Math.min(i+1,path.length-1)];
      const angle=Math.atan2(q[1]-p[1],q[0]-p[0]);
      const elev=terrain.heightAt(x,z);
      const next=profile.map(([u,y])=>[x-(side+u)*Math.sin(angle),elev+y,z+(side+u)*Math.cos(angle)]);
      if(prev)for(let j=0;j<profile.length;j++){
        const k=(j+1)%profile.length;
        a.fromArray(prev[j]);b.fromArray(prev[k]);c.fromArray(next[k]);d.fromArray(next[j]);
        for(const v of [a,d,c,c,b,a]){
          vertices.push(v.x,v.y,v.z);
          const polish=profile[(v===a||v===d)?j:k][2];
          colors.push(.098+.245*polish,.049+.262*polish,.025+.271*polish);
        }
      }
      prev=next;
    });
  }
}

export function buildTracks(g,world){
  const {terrain,phys,quality}=world;
  const rng=mulberry32(7415), ties=new BoxBatch(),iron=new BoxBatch(),bolts=new CylBatch();
  const positions=[],colors=[],beds=[];
  let count=0;
  for(const pts of [RAIL_POINTS,...MINE.sidings]){
    const samples=sampleSpline(pts,8);
    sweep(samples,terrain,positions,colors);
    for(let i=0;i<samples.length-1;i++){
      const [ax,az]=samples[i],[bx,bz]=samples[i+1];
      const len=Math.hypot(bx-ax,bz-az),ang=Math.atan2(bz-az,bx-ax);
      const dx=Math.cos(ang),dz=Math.sin(ang),off=.75;
      const cx=(ax+bx)/2,cz=(az+bz)/2,y=terrain.heightAt(cx,cz);
      const pitch=Math.atan2(terrain.heightAt(bx,bz)-terrain.heightAt(ax,az),len);
      const n=Math.max(1,Math.round(len/.9));
      if(cx< -217)beds.push({x:cx,z:cz,dx,dz,half:len/2,step:len/n,off,y,pitch:Math.tan(pitch)});
      for(let k=0;k<n;k++,count++){
        const t=(k+.5)/n;
        const x=ax+(bx-ax)*t,z=az+(bz-az)*t,h=terrain.heightAt(x,z);
        // The ballast covers some of the lower face. Keep the top at
        // 126 mm, flush with the underside of the steel bearing plate.
        const drift=(rng()-.5)*.081;
        ties.add(x-dz*drift,h+.048,z+dx*drift,.219+.03*rng(),.156,2.4+.118*rng(),
          -ang+.02*(rng()-.5),0,pitch);
        if(x> -201 || x< -429)continue;
        for(const side of [-1,1]){
          const sx=x-dz*side*off,sz=z+dx*side*off;
          iron.add(sx,h+.135,sz,.198,.02,.313,-ang,0,pitch);
          for(const d of [-1,1]){
            const u=sx-dz*d*.098,v=sz+dx*d*.098;
            iron.add(u,h+.155,v,.067,.023,.082,-ang,-d*.191,pitch);
            if(!quality.lowPower)bolts.add(u,h+.174,v,.022,.025,-ang);
          }
          if(count%13===3){
            iron.add(sx,h+.191,sz,.591,.052,.066,-ang,0,pitch);
            for(const dist of [-.217,-.091,.091,.217]){
              const u=sx+dx*dist,v=sz+dz*dist;
              // CylBatch uses XYZ rotations. Align the pin across the line.
              bolts.add(u,h+.191+Math.sin(pitch)*dist,v,.016,.089,0,Math.PI/2,ang);
            }
          }
        }
      }
    }
  }
  phys.railBed=beds;
  const rail=new THREE.BufferGeometry();
  rail.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  rail.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  rail.computeVertexNormals();
  const skin=paint(0xffffff,'TRACK');
  skin.vertexColors=true;
  const pair=new THREE.Mesh(rail,skin);
  pair.name='rolled rail sections';pair.receiveShadow=true;
  const oak=paint(0xffffff,'TIE');oak.metalness=0;
  const sleeper=ties.build(oak,{shadow:false});
  // Reuse a single chamfered tie for the whole line. Section coordinates
  // stay in its local frame, even where the track changes direction.
  const template=new BoxBatch();
  template.add(0,0,0,.23,.156,2.46);
  const bevel=template.build(oak,{bevel:.012}).geometry;
  bevel.scale(1/.23,1/.156,1/2.46);
  sleeper.geometry.dispose();
  sleeper.geometry=bevel;
  sleeper.name='oak sleepers';
  g.add(pair,sleeper,iron.build(paint(0x60534a,'OXIDE'),{shadow:false}),
    bolts.build(paint(0x807161,'OXIDE'),{shadow:false}));
}
