// A few moving pieces within the original batched terrace geometry.
// Fixed chunks stay in the avoidance index. Only loose chips have a
// writable vertex range. No extra mesh, draw call or sprite per impact.
import { StairSurface } from './stairMotion.js';

const {min,max,abs,hypot,cos,sin}=Math;
const clamp=(x,a,b)=>min(b,max(a,x));
const hash=n=>{
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
};

function range(attribute,first,count){
  const ranges=attribute.updateRanges;
  // A hidden tile may not be uploaded for many frames. Merge repeat
  // writes to the same range and bound its outstanding upload list.
  if(ranges.some(q=>q.start<=first&&q.start+q.count>=first+count))return;
  if(ranges.length>=64){
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0,attribute.array.length);
  }else attribute.addUpdateRange(first,count);
}

function extract(field,data,i,id){
  const entry=data.slice(i,i+6),slot=entry[5]>>>8;
  const geo=field.meshes[slot],first=entry[4],end=first+3*(entry[5]&255);
  const {position,normal}=geo.attributes;
  const original=position.array.slice(first,end);
  const normals=normal?.array.slice(first,end);
  let bottom=Infinity;
  for(let j=1;j<original.length;j+=3)bottom=min(bottom,original[j]);
  if(!geo.boundingSphere)geo.computeBoundingSphere();
  return {id,entry,first,original,normals,position,normal,geo,
    source:data,index:i,x:entry[0],z:entry[2],glass:entry[3]<0,
    radius:abs(entry[3]),baseX:entry[0],baseZ:entry[2],bottom,
    rest:clamp(bottom-entry[1],-.009,.002),yaw:0,turn:0,spin:0,age:0};
}

// Rotate around the vertical and the horizontal rolling axis, then set
// the true lowest transformed vertex against the supporting tread.
function write(p,dirty){
  const {position,normal,first,original,normals}=p;
  const c=cos(p.yaw),s=sin(p.yaw),ct=cos(p.tilt),st=sin(p.tilt);
  const ax=p.az,az=-p.ax,k=1-ct;
  const a=ct+ax*ax*k,b=ax*az*k,d=ct+az*az*k;
  const m00=a*c-b*s,m01=-az*st,m02=a*s+b*c;
  const m10=(az*c+ax*s)*st,m11=ct,m12=(az*s-ax*c)*st;
  const m20=b*c-d*s,m21=ax*st,m22=b*s+d*c;
  let bottom=Infinity;
  const out=position.array;
  for(let j=0;j<original.length;j+=3){
    const x=original[j]-p.baseX,y=original[j+1]-p.bottom,z=original[j+2]-p.baseZ;
    const i=first+j;
    out[i]=p.x+m00*x+m01*y+m02*z;
    out[i+1]=m10*x+m11*y+m12*z;
    out[i+2]=p.z+m20*x+m21*y+m22*z;
    bottom=min(bottom,out[i+1]);
    if(normal){
      const u=normals[j],v=normals[j+1],w=normals[j+2],n=normal.array;
      n[i]=clamp(Math.round(m00*u+m01*v+m02*w),-127,127);
      n[i+1]=clamp(Math.round(m10*u+m11*v+m12*w),-127,127);
      n[i+2]=clamp(Math.round(m20*u+m21*v+m22*w),-127,127);
    }
  }
  const h=p.y+p.rest-bottom;
  for(let j=first+1;j<first+original.length;j+=3)out[j]+=h;
  range(position,first,original.length);dirty.add(position);
  if(normal){range(normal,first,original.length);dirty.add(normal);}
  const sphere=p.geo.boundingSphere;
  sphere.radius=max(sphere.radius,hypot(sphere.center.x-p.x,sphere.center.y-p.y,
    sphere.center.z-p.z)+p.radius*2.1);
}

export class LoosePieces {
  constructor(footing,low=false){
    this.footing=footing;this.field=footing.debris;
    this.limit=low?29:60;
    this.changed=new Map();this.active=new Set();this.dirty=new Set();
    this.time=this.serial=0;this.lastSound=-1;
  }
  reset(){
    for(const p of this.changed.values()){
      p.bin?.moved.delete(p);
      p.source[p.index+3]=p.entry[3];
      for(const [attribute,saved] of [[p.position,p.original],[p.normal,p.normals]]){
        if(!attribute)continue;
        attribute.array.set(saved,p.first);
        range(attribute,p.first,saved.length);this.dirty.add(attribute);
      }
    }
    this.flush();this.changed.clear();this.active.clear();
    this.time=this.serial=0;this.lastSound=-1;
  }
  flush(){
    for(const a of this.dirty)a.needsUpdate=true;
    this.dirty.clear();
  }
  strike(hit,source){
    if(!this.field||this.active.size>=this.limit)return;
    const paw=source==='paw';
    const {yaw,size}=hit;
    const candidates=[];
    const seed=++this.serial;
    // Select the actual fragments under the toe, heel or paw pad.
    this.field.contact(hit,yaw,size,(data,i,old,overlap,side,ahead)=>{
      const r=abs(data[i+3]),glass=data[i+3]<0;
      if(r<.009||r>(glass?.078:.063)||overlap<.08)return;
      const id=(data[i+5]>>>8)*16777216+data[i+4];
      if(this.active.has(old)||(!old&&this.changed.has(id)))return;
      if(old&&this.time-old.stillAt<.19)return;
      const rnd=hash(id+seed*271);
      const score=overlap*(.48+.52*rnd)*min(1,r/.021);
      candidates.push({data,i,old,id,rnd,score,side,ahead,overlap});
    },paw);
    if(!candidates.length)return;
    candidates.sort((a,b)=>b.score-a.score);
    const count=min(candidates.length,paw?3:4,this.limit-this.active.size);
    for(let j=0;j<count;j++){
      const {data,i,old,id,rnd,side,ahead,overlap,score}=candidates[j];
      if(score<.086||j>0&&score<.15+.045*j)continue;
      const p=old||extract(this.field,data,i,id);
      const plane=new StairSurface(this.footing);
      if(!plane.locate({x:p.x,z:p.z,y:p.entry[1]}))continue;
      if(!old)this.changed.set(id,p);
      // The arriving foot carries the chip forward. A glancing blow
      // pushes sideways and a lighter piece travels a little farther.
      const dx=hit.dx??0,dz=hit.dz??0,length=max(.04,hypot(dx,dz));
      const c=cos(yaw),s=sin(yaw);
      const sideways=clamp(side/.06,-1,1)*.86+(rnd-.5)*.84;
      // A pad catching a piece on the trailing edge, or the hind
      // foot driving uphill, pushes loose material back down the stair.
      const pushOff=paw&&(ahead<-.014||hit.hind&&hit.fall<.04&&ahead<.055);
      const forward=pushOff?-1:1;
      const u=(c*.58+dx/length*.42)*forward+s*sideways;
      const v=(s*.58+dz/length*.42)*forward-c*sideways;
      const norm=max(.01,hypot(u,v));
      p.ax=u/norm;p.az=v/norm;
      const push=clamp(.76+.17*hit.pace+.25*(hit.fall||0),.77,1.55);
      const pace=(.53+.68*rnd)*push*(.5+.58*overlap)*(paw?1.1:1)*
        clamp(1.24-p.radius*6.7,.76,1.15);
      const speed=min(1.64,pace*(pushOff?1.46:1))*(p.glass?.83:1);
      p.vx=p.ax*speed;p.vz=p.az*speed;
      p.vy=(p.glass?.081:.271)*speed;
      p.spin=(hash(id+seed*331)-.5)*(p.glass?25:17)*speed;
      p.drag=(p.glass?3.67:2.43)*(.79+.47*hash(id+271));
      p.y=p.floor=plane.height(p.x,p.z);
      p.from={x:p.x,y:p.y,z:p.z};
      p.surface=plane;p.sourceKind=source;
      p.age=p.turn=p.tilt=p.impacts=0;p.drops=0;
      p.delay=(pushOff?.074:.008)+hash(id+seed*71)*.036;
      p.pending=true;this.active.add(p);
    }
  }
  move(p,dt,impact){
    const surface=p.surface;
    const x=p.x+dt*p.vx,z=p.z+dt*p.vz;
    const floor=surface.height(x,z),delta=floor-p.floor;
    // A lip or a passage wall arrests the chip. A falling piece keeps
    // its horizontal velocity until it hits the actual lower surface.
    let wall=floor>p.y+.028||abs(delta)>.51||abs(x)>surface.bank.len*.5-.02;
    if(surface.passage)wall||=surface.outsidePassage(x,z);
    if(!wall&&p.y-floor<.135){
      // Deflecting a chip against a large slab must not move the slab.
      const margin=p.radius*.48;
      for(const bin of this.field.around(x,z,this.field.extent+margin)){
        for(const b of bin.rocks){
          if(abs(b.y-floor)>.04||p.y>b.high||x<b.x0-margin||x>b.x1+margin||
             z<b.z0-margin||z>b.z1+margin||x+z<b.a0-margin||x+z>b.a1+margin||
             x-z<b.b0-margin||x-z>b.b1+margin)continue;
          const nx=p.x-(b.x0+b.x1)*.5,nz=p.z-(b.z0+b.z1)*.5;
          const approach=nx*p.vx+nz*p.vz;
          if(approach>=0)continue;
          const impulse=1.41*approach/max(.00001,nx*nx+nz*nz);
          p.vx=(p.vx-nx*impulse)*.7;p.vz=(p.vz-nz*impulse)*.7;
          p.spin*=-.62;
        }
      }
    }
    if(wall){
      if(abs(delta)>.025)p.vz*=-.24;else p.vx*=-.24;
      p.vx*=.74;p.vz*=.74;
    }else{
      if(delta<-.095)p.drops++;
      p.x=x;p.z=z;p.floor=floor;
    }
    const speed=hypot(p.vx,p.vz);
    p.y+=p.vy*dt-4.905*dt*dt;p.vy-=9.81*dt;
    p.yaw+=dt*p.spin;
    p.turn+=dt*speed/max(.015,p.radius);
    if(p.y<=p.floor){
      const force=-p.vy;
      p.y=p.floor;
      if(force>.72){
        p.impacts++;
        if(impact&&this.time-this.lastSound>.055){
          this.lastSound=this.time;impact(p,force);
        }
        p.vy=force*(p.glass?.095:.255);
        p.vx*=p.glass?.59:.71;p.vz*=p.glass?.59:.71;
        p.spin*=.55;
      }else p.vy=0;
      const damp=max(0,1-p.drag*dt/max(.001,speed));
      p.vx*=damp;p.vz*=damp;p.spin*=max(0,1-dt*(p.glass?8:5));
    }
    const lift=clamp((p.y-p.floor)*8,0,1);
    const wobble=p.glass?.065+.39*lift:.66+.41*lift;
    p.tilt=sin(p.turn)*wobble*min(1,speed*3.6+lift);
    return p.y===p.floor&&p.vy===0&&(speed<.028||p.age>1.72);
  }
  update(dt,impact){
    this.time+=dt;
    if(!this.active.size)return;
    for(const p of this.active){
      let remaining=dt;
      if(p.pending){
        p.delay-=dt;
        if(p.delay>0)continue;
        remaining=-p.delay;p.pending=false;
        // Remove exactly one old contact, once it actually starts moving.
        p.source[p.index+3]=0;p.bin?.moved.delete(p);p.bin=null;
      }
      let stopped=false;
      while(remaining>1e-7&&!stopped){
        const h=min(remaining,1/120);remaining-=h;p.age+=h;
        stopped=this.move(p,h,impact);
      }
      if(stopped){
        p.tilt=0;p.stillAt=this.time;
        p.entry[0]=p.x;p.entry[1]=p.floor;p.entry[2]=p.z;
        p.bin=this.field.cell(p.x,p.z);
        (p.bin.moved??=new Set()).add(p);
        this.active.delete(p);
      }
      write(p,this.dirty);
    }
    this.flush();
  }
}
