// A half-metre index built from the fragments actually drawn in each
// quality mode. It is separate from the coarser density used by the dog.
const {abs,max,min,cos,sin,floor,hypot}=Math;
const key=(x,z)=>x*1024+z;
const clamp=t=>min(1,max(0,t));
const diagonal=Math.SQRT1_2;

export class StepDebris {
  constructor(){
    this.cells=new Map();this.meshes=[];
    this.count=0;this.blocks=0;
    this.extent=.18;
  }
  // Capture after the quality filter, before the mesh builder releases
  // the vertices. Store small pieces compactly. Preserve four pairs of
  // support planes for the irregular outlines of raised chunks.
  cell(x,z){
    const k=key(floor(x*2),floor(z*2));
    let bin=this.cells.get(k);
    if(!bin)this.cells.set(k,bin={chips:[],rocks:[]});
    return bin;
  }
  add(x,y,z,r,glass,points,first,batch){
    const bin=this.cell(x,z);
    this.count++;
    let x0=x,x1=x,z0=z,z1=z,high=y;
    for(let i=first;i<points.length;i+=3){
      x0=min(x0,points[i]);x1=max(x1,points[i]);
      high=max(high,points[i+1]);
      z0=min(z0,points[i+2]);z1=max(z1,points[i+2]);
    }
    if(!glass&&r>=.058&&high-y>=.041){
      let a0=x+z,a1=a0,b0=x-z,b1=b0;
      for(let i=first;i<points.length;i+=3){
        const u=points[i]+points[i+2],v=points[i]-points[i+2];
        a0=min(a0,u);a1=max(a1,u);b0=min(b0,v);b1=max(b1,v);
      }
      this.extent=max(this.extent,x-x0,x1-x,z-z0,z1-z);
      bin.rocks.push({x0,x1,z0,z1,a0,a1,b0,b1,y,high});
      this.blocks++;
    }else{
      // The sign encodes the material. A thin sliver does not cover
      // the entire disc used by its parent fractured pane.
      const size=max(.005,.47*Math.sqrt((x1-x0)*(z1-z0)));
      // Link a chip to its range in the existing batched draw. Keep
      // only numbers per chip, never an Object3D or a second mesh.
      if(batch&&batch.slot===undefined)batch.slot=this.meshes.push(null)-1;
      const count=(points.length-first)/3;
      const ref=batch?batch.slot*256+count:0;
      bin.chips.push((x0+x1)*.5,y,(z0+z1)*.5,glass?-size:size,first,ref);
    }
  }
  mesh(batch,material){
    const mesh=batch.mesh(material);
    if(batch.slot!==undefined)this.meshes[batch.slot]=mesh.geometry;
    return mesh;
  }
  pack(){
    for(const bin of this.cells.values())bin.chips=Float32Array.from(bin.chips);
  }
  around(x,z,r){
    const bins=[];
    for(let i=floor((x-r)*2);i<=floor((x+r)*2);i++){
      for(let j=floor((z-r)*2);j<=floor((z+r)*2);j++){
        const bin=this.cells.get(key(i,j));
        if(bin)bins.push(bin);
      }
    }
    return bins;
  }
  // Signed separation of the support planes from an oriented sole.
  // Keep the two diagonal tests so a chipped corner leaves usable room.
  obstacles(p,yaw,size,bins){
    const c=cos(yaw),s=sin(yaw);
    const x=p.x+.046*size*c,z=p.z+.046*size*s;
    const half=.106*size,width=.044*size;
    const rx=half*abs(c)+width*abs(s),rz=half*abs(s)+width*abs(c);
    const ra=half*abs(c+s)+width*abs(s-c),rb=half*abs(c-s)+width*abs(s+c);
    let cost=0,top=0;
    for(const bin of bins)for(const b of bin.rocks){
      if(abs(b.y-p.y)>.042)continue;
      const edge=max(b.x0-x-rx,x-b.x1-rx,b.z0-z-rz,z-b.z1-rz);
      if(edge>.016)continue;
      const gap=max(edge,diagonal*max(b.a0-x-z-ra,x+z-b.a1-ra,b.b0-x+z-rb,x-z-b.b1-rb));
      if(gap>=.016)continue;
      const h=b.high-p.y;
      cost+=(.016-gap)*(.5+min(1.5,h*10));
      if(gap<0)top=max(top,h);
    }
    return {cost,top};
  }
  contact(p,yaw,size,visit=null,paw=false){
    const c=cos(yaw),s=sin(yaw);
    const bins=this.around(p.x,p.z,this.extent+.21);
    let grit=0,glass=0,offset=0;
    const sample=(data,i,piece)=>{
      if(data[i+3]===0||abs(data[i+1]-p.y)>.042)return;
      const dx=data[i]-p.x,dz=data[i+2]-p.z;
      const ahead=(dx*c+dz*s)/size;
      const along=paw?max(0,abs(ahead)-.012):max(-.024-ahead,0,ahead-.116);
      const side=dx*s-dz*c;
      const r=abs(data[i+3]);
      const radius=r+(paw?.048:.039)*size;
      const d2=along*along*size*size+side*side;
      if(d2>=radius*radius)return;
      const overlap=1-d2/(radius*radius);
      const force=overlap*min(1.7,r*24);
      if(data[i+3]<0)glass+=force;else grit+=force;
      offset+=side*force;
      if(visit&&data[i+5])visit(data,i,piece,overlap,side,ahead);
    };
    for(const bin of bins){
      const data=bin.chips;
      for(let i=0;i<data.length;i+=6)sample(data,i,null);
      if(bin.moved)for(const piece of bin.moved)sample(piece.entry,0,piece);
    }
    const {top}=this.obstacles(p,yaw,size,bins);
    const tilt=offset/max(.35,grit+glass);
    return {grit:clamp(grit*.67),glass:clamp(glass*1.23),tilt,top};
  }
  // Move only the upcoming foot. Stay on this tread and on its own side
  // of the body. Prefer a short detour over a large change in stride.
  choose(surface,p,yaw,size,side,base,other){
    const bins=this.around(p.x,p.z,this.extent+.38);
    const initial=this.obstacles(p,yaw,size,bins);
    if(initial.cost<.012)return null;
    const c=cos(yaw),s=sin(yaw);
    let best=initial.cost+initial.top*.36,choice=null;
    for(const lateral of [0,.047,.085,.122,.155,.177,-.043]){
      for(const along of [0,-.052,.055,-.097,.098,-.136,.139,-.164]){
        if((!along&&!lateral)||hypot(lateral,along)>.18)continue;
        const x=p.x+side*s*lateral+c*along,z=p.z-side*c*lateral+s*along;
        const trial=surface.land(x,z,yaw,size);
        if(abs(trial.y-p.y)>.012)continue;
        const dx=trial.x-p.x,dz=trial.z-p.z,dist=hypot(dx,dz);
        if(dist>.181||dist<.016)continue;
        if(side*((trial.x-base.x)*s-(trial.z-base.z)*c)<.05)continue;
        if(other&&hypot(trial.x-other.x,trial.z-other.z)<.137)continue;
        const risk=this.obstacles(trial,yaw,size,bins);
        if(risk.top>initial.top+.005||risk.cost>=initial.cost)continue;
        const score=risk.cost+.147*dist+.051*abs(along)+risk.top*.36;
        if(score<best){
          choice={dx,dz,dist,top:initial.top,before:initial.cost,after:risk.cost};
          best=score;
        }
      }
    }
    return choice;
  }
}
