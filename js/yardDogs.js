import * as THREE from 'three';
import { clamp, smoothstep } from './util.js';
import { MINE, WALK } from './config.js';
import { Shepherd } from './shepherd.js';

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const ground=(phys,x,z)=>{
  let y=phys.terrain.heightAt(x,z);
  for(const s of phys.surfaces){
    if(x>=s.x0&&x<=s.x1&&z>=s.z0&&z<=s.z1)y=Math.max(y,s.heightAt(x,z));
  }
  return y;
};

// Fixed-size shared yard navigation. Rasterize only the solid objects at
// dog height. Searches run when a goal changes, never once per frame.
class YardPaths {
  constructor(phys){
    this.railBed=phys.railBed||[];
    this.x=-404; this.z=-10; this.w=285; this.h=193; this.scale=.64;
    this.ground=(x,z)=>ground(phys,x,z);
    this.blocks=phys.boxes.filter(b=>b.solid&&b.maxY>.32&&b.minY<1.44&&b.minX< -213&&b.maxX> -405);
    const n=this.w*this.h;
    this.closed=new Uint8Array(n);
    this.queue=new Int32Array(n);
    this.prev=new Int32Array(n);
    this.height=new Float32Array(n).fill(NaN);
    for(const b of this.blocks){
      const x0=Math.max(0,Math.ceil((b.minX-.51-this.x)/this.scale));
      const x1=Math.min(this.w-1,Math.floor((b.maxX+.51-this.x)/this.scale));
      const z0=Math.max(0,Math.ceil((b.minZ-.51-this.z)/this.scale));
      const z1=Math.min(this.h-1,Math.floor((b.maxZ+.51-this.z)/this.scale));
      for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++)this.closed[j*this.w+i]=1;
    }
  }
  // Sample the rendered rails and sleepers for paw IK only. Keeping this
  // separate from navigation lets the animals step across either rail.
  trackTop(x,z){
    if(x> -222)return -Infinity;
    let h=-Infinity;
    for(const r of this.railBed){
      const u=(x-r.x)*r.dx+(z-r.z)*r.dz;
      if(Math.abs(u)>r.half+.2)continue;
      const v=Math.abs((z-r.z)*r.dx-(x-r.x)*r.dz);
      if(v>1.34)continue;
      const rail=.254*smoothstep(.206,.087,Math.abs(v-r.off));
      const centre=(u+r.half)/r.step-.5;
      const tie=.126*smoothstep(.254,.143,Math.abs(centre-Math.round(centre))*r.step)
        *smoothstep(1.32,1.16,v);
      h=Math.max(h,r.y+r.pitch*u+Math.max(rail,tie));
    }
    return h;
  }
  index(p){
    return this.w*clamp(Math.round((p.z-this.z)/this.scale),1,this.h-2)+
      clamp(Math.round((p.x-this.x)/this.scale),1,this.w-2);
  }
  pos(k){return {x:this.x+(k%this.w)*this.scale,z:this.z+Math.floor(k/this.w)*this.scale};}
  elev(k){
    if(Number.isNaN(this.height[k])){
      const a=this.pos(k);this.height[k]=this.ground(a.x,a.z);
    }
    return this.height[k];
  }
  clear(a,b){
    const count=Math.ceil(dist(a,b)/.25);
    let h=this.ground(a.x,a.z);
    for(let j=1;j<=count;j++){
      const x=a.x+(b.x-a.x)*j/count,z=a.z+(b.z-a.z)*j/count;
      if(this.closed[this.index({x,z})])return false;
      const h1=this.ground(x,z);
      if(Math.abs(h1-h)>.46)return false;
      h=h1;
    }
    return true;
  }
  path(a,b){
    if(this.clear(a,b))return [b];
    const w=this.w,n=this.w*this.h,goal=this.index(b),start=this.index(a);
    let best=start,score=Infinity,read=0,write=1;
    this.queue[0]=start;this.prev.fill(-1);this.prev[start]=start;
    while(read<write){
      const k=this.queue[read++];
      const d=(k%w-goal%w)**2+(Math.floor(k/w)-Math.floor(goal/w))**2;
      if(d<score){best=k;score=d;}
      if(!d||score<=2&&this.closed[goal])break;
      const row=k%w;
      if(k<w||k>=n-w||!row||row===w-1)continue;
      for(const step of [1,-1,w,-w,1+w,-1-w,1-w,-1+w]){
        const v=k+step;
        if(this.closed[v]||this.prev[v]>=0||Math.abs(this.elev(v)-this.elev(k))>this.scale*1.17)continue;
        if(Math.abs(step)!==w&&Math.abs(step)!==1){
          const x=(v%w)-row;
          if(this.closed[k+x]||this.closed[v-x])continue;
        }
        this.queue[write++]=v;this.prev[v]=k;
      }
    }
    const path=[];
    while(best!==start){path.push(this.pos(best));best=this.prev[best];}
    path.reverse();
    const points=[];
    let last=a;
    for(let j=0;j<path.length;j++){
      while(j+1<path.length&&this.clear(last,path[j+1]))j++;
      points.push(path[j]);last=path[j];
    }
    return points;
  }
}

export class YardDogs {
  constructor(world){
    this.paths=new YardPaths(world.phys);
    this.pawSupport=(x,z)=>this.paths.trackTop(x,z);
    this.group=new THREE.Group();
    this.group.name='yard shepherds';world.scene.add(this.group);
    this.time=0;this.engaged=false;this.delay=0;
    this.previous=new THREE.Vector3();this.contact=new THREE.Vector3();
    this.world=world;
    this.pair=[[-289.26,55.94],[-291.35,56.26]].map(([x,z],i)=>{
      const rig=new Shepherd(i,world.quality.lowPower);
      this.group.add(rig.root);
      return {rig,home:{x,z},pos:rig.root.position};
    });
    this.reset();
  }
  reset(){
    this.engaged=false;this.delay=0;this.escaped=false;
    this.trail=[];this.tracing=false;this.playerSpeed=0;this.lastPaws=0;
    this.walked=0;this.rubble=0;this.onSteps=false;this.clearFooting();
    this.pair.forEach((dog,i)=>{
      dog.pos.set(dog.home.x,this.paths.ground(dog.home.x,dog.home.z),dog.home.z);
      Object.assign(dog,{status:'rest',heading:1.013+i*.16,speed:0,route:[],goal:null,wait:0,standing:0});
      dog.rig.legs.reset();dog.rig.phase=i*Math.PI;
      dog.rig.activity=0;dog.rig.tension=0;dog.rig.warningAt=-Infinity;dog.rig.headDirection=0;
      dog.rig.mesh.material.uniforms.uTension.value=0;
    });
  }
  atPile(p){
    return (p.x> -332&&p.x< -282.94&&p.z>50&&p.z<70.86)
      ||MINE.stockpiles.slice(0,2).some(([x,z,w,d])=>((p.x-x)/(.5*w+1))**2+((p.z-z)/(.5*d+1))**2<1);
  }
  steps(p){return this.world.terraceFooting.tread(p)!==0;}
  update(dt,player,eye){
    if(player.paused)return;
    const p=player.pos,lead=this.pair[0],other=this.pair[1];
    const moved=dist(this.previous,p);
    this.time+=dt;
    this.walked=moved>1?0:moved;
    this.playerSpeed+=(this.walked/Math.max(dt,.001)-this.playerSpeed)*Math.min(dt*6,1);
    if(player.fly||moved>14)this.reset();
    this.previous.copy(p);
    if(!player.relaxed&&!this.engaged&&!this.escaped&&player.enabled&&!player.fly&&this.atPile(p)&&p.y-this.paths.ground(p.x,p.z)<2.2){
      this.engaged=true;this.delay=0;
      this.world.journey?.wake();
    }
    this.group.visible=this.engaged||this.escaped||dist(eye,lead.home)<81;
    if(!this.group.visible)return;
    if(this.engaged)this.delay+=dt;
    const dog0=lead.pos.clone();
    // A scrape precedes either silhouette. The second animal comes into the
    // open, gives one short look, then goes back behind the retaining wall.
    const elapsed=this.delay;
    for(let i=0;i<2;i++){
      const dog=this.pair[i];
      dog.standing=this.engaged?smoothstep(.34+i*.294,1.46+i*.37,elapsed):0;
      if(i===1)dog.standing*=1.-smoothstep(10.27,11.43,elapsed);
    }
    if(this.engaged){
      if(elapsed<1.47)other.status='rise';
      else if(elapsed<5.08)other.status='glance';
      else if(dist(other.pos,other.home)>.249)other.status='retreat';
      else other.status='rest';
      if(other.status==='retreat')other.standing=1;
      const peek={x:-291.05,z:61.33};
      this.navigate(other,other.status==='glance'?peek:other.home,dt,other.status==='retreat'?2.06:1.88,p);
      if(!this.tracing){
        const glance={x:-288.72,z:61.19};
        const gap=dist(lead.pos,p);
        // If the walker immediately runs, don't wait on an empty bank.
        // The first animal still emerges through the gap in the wall.
        if(elapsed<1.7)lead.status='rise';
        else if(elapsed>=5.08||lead.status==='stalk'||
          (gap>9&&this.playerSpeed>1.8&&dist(lead.pos,glance)<1.04))lead.status='stalk';
        else lead.status='emerge';
        let goal=lead.status==='rise'?lead.home:glance;
        let pace=1.89+3.96*smoothstep(9,15,gap)*smoothstep(1.4,4.9,this.playerSpeed);
        if(lead.status==='stalk'){
          goal=gap<2.34?lead.pos:p;
          pace=this.pace(gap);
          if(p.x> -228)goal={x:-227.2,z:clamp(p.z,26,88)};
        }
        this.navigate(lead,goal,dt,pace,p);
        if(p.x> -239&&lead.pos.x> -248&&p.x-lead.pos.x>1.33&&Math.abs(p.z-lead.pos.z)<12){
          this.tracing=true;this.trail=[lead.pos.clone(),p.clone()];
        }
      }else this.trace(dt,p);
      this.separation(p,lead,dt,player.grounded);
    }
    this.lastPaws=dist(dog0,lead.pos);
    for(const dog of this.pair){
      const {rig,pos}=dog;
      rig.root.visible=dist(pos,eye)<56;
      if(!rig.root.visible)continue;
      const focus=this.engaged&&!this.escaped&&dog.status!=='retreat'&&dog.status!=='rest';
      const heading=Math.atan2(p.x-pos.x,p.z-pos.z);
      if(focus&&dog.speed<.05){
        // The second dog checks over its shoulder, already preparing
        // to turn. The leader stops with one shoulder slightly forward.
        const angle=dog===other?.78:dog.status==='stalk'?.158:.25;
        const turn=dog.status==='hesitate'?.48:1.72;
        dog.heading+=clamp(wrap(heading-angle-dog.heading),-dt*turn,dt*turn);
      }
      rig.root.rotation.y=dog.heading;
      const profile=this.world.terraceFooting;
      const stairs=dog===lead&&this.tracing&&profile.active(pos)?profile:null;
      const surface=stairs?(x,z)=>stairs.level(x,z):pos.x< -222?this.paths.ground:(x,z)=>this.world.phys.groundAt(x,z,pos.y,.48);
      // Distance drives lip retraction continuously. The other dog loses
      // interest as it turns away. Only the gate can induce a full rush.
      const gate=this.world.journey;
      const rushing=dog.status==='rush'||gate?.gateState==='broken'&&gate.timer<.61;
      const drive=dog!==lead?0:gate?.closed?smoothstep(0,.32,gate.timer):
        gate?.gateState==='broken'?1-smoothstep(0,.226,gate.timer):0;
      const hit=dog===lead&&gate?.gateState==='broken'?Math.sin(Math.min(1,gate.timer/.311)*Math.PI):0;
      let threat=0;
      if(focus){
        const near=smoothstep(7.9,2.85,dist(pos,p));
        if(dog===other)threat=.37*smoothstep(1.18,3.6,elapsed);
        else if(rushing)threat=1;
        else if(dog.status==='hesitate')threat=.26;
        else threat=(.57+.396*near)*smoothstep(.78,3.86,elapsed);
      }
      rig.pose(this.time,dt,dog.speed,focus?1:0,wrap(heading-dog.heading),surface,dog.standing,threat,this.pawSupport,
        dog===lead?this.caution:0,dog===lead?this.balk:0,stairs,drive,hit);
    }
    // Bone 2 carries the nose tip at z=.42 (canineFace.js). Test the
    // swept tip against the actual leaf segment and resolve penetration
    // before releasing the latch. Elapsed time alone cannot open it.
    if(this.tracing&&!this.escaped){
      const gate=this.world.journey;
      if(gate?.gateState==='shut'&&lead.status==='rush'){
        const nose=this.contact.set(0,-.02,.417).applyMatrix4(lead.rig.bones[2])
          .multiplyScalar(lead.rig.size).applyQuaternion(lead.rig.root.quaternion).add(lead.pos);
        const leaf=gate.way.leaves[nose.z<=WALK.gate[1]?0:1].barrier;
        const contactX=leaf.x0-leaf.radius;
        const along=(nose.z-leaf.z0)/leaf.dz;
        if(nose.x>=contactX&&along>=0&&along<=1.04&&nose.y>leaf.minY&&nose.y<leaf.maxY){
          const excess=nose.x-contactX;
          lead.pos.x-=excess;
          nose.x=contactX;
          gate.impact(lead.speed,nose);
          this.lastPaws=dist(dog0,lead.pos);
        }
      }
    }
  }
  // Follow the length of the walked route, not the straight line through
  // a wall. The gap is measured to the torso; the muzzle is closer.
  pace(gap,gateApproach=0){
    const speed=clamp(this.playerSpeed,0,5.65);
    const moving=smoothstep(.12,1.55,speed);
    const near=2.31+moving*.318+.077*speed;
    const aim=near+(5.32-near)*gateApproach;
    const recover=this.tracing?2.31*smoothstep(4.1,8.7,gap):0;
    const max=1.41+recover*(1-moving)+moving*(4.96+2.09*smoothstep(4.3,11.1,gap));
    return clamp(speed+1.39*(gap-aim),0,max);
  }
  clearFooting(){
    this.dogSlowed=false;this.tread=0;
    this.checkTime=0;this.treadTime=0;this.openTime=0;
    this.caution=0;this.balk=0;
  }
  // It checks the footing at a new riser, then keeps trying to close.
  // The local mix of glass and chips modulates the length of each check.
  terracePace(dog,row,dt,normal){
    const pos=dog.pos,ground=this.world.terraceFooting;
    const loose=ground.sample(pos.x+.46*Math.sin(dog.heading),pos.z+.46*Math.cos(dog.heading));
    if(this.tread!==row){
      this.checkTime=(this.tread ? .106 : .365)+.193*loose;
      this.tread=row;
    }
    this.dogSlowed=true;this.treadTime+=dt;
    this.checkTime=Math.max(0,this.checkTime-dt);
    const check=smoothstep(0,.211,this.checkTime);
    this.balk+=(check-this.balk)*(1-Math.exp(-dt*13));
    this.caution+=(.56+.44*loose-this.caution)*(1-Math.exp(-dt*7));
    // If the walker has come straight back off the stand there is no
    // reason to pick a new path up it. Descend on the known treads.
    const returning=!this.onSteps&&this.rubble<.01;
    const careful=returning?(3.53-.55*loose)*(1-.32*check):(1.957-.682*loose)*(1-.88*check);
    // Match a stopped walker without barging past. Come to a natural
    // halt only after there is sustained separation on the broken treads.
    const v=Math.min(normal,careful)*(1.-smoothstep(0,.52,this.openTime));
    return dog.speed+clamp(v-dog.speed,-dt*10.7,dt*4.6);
  }
  separation(p,lead,dt,grounded){
    this.onSteps=this.steps(p);
    if(this.escaped)return;
    if(this.onSteps&&grounded)this.rubble+=Math.min(.35,this.walked);
    if(!this.onSteps&&!this.openTime)this.rubble=0;
    const clear=this.dogSlowed&&this.treadTime>2.13&&this.rubble>13.45&&dist(lead.pos,p)>10.45;
    this.openTime=clear?this.openTime+dt:0;
    if(this.openTime>=.63&&lead.speed<.15){
      this.escaped=true;lead.status='lost';lead.speed=0;
      this.world.journey?.lose();
    }
  }
  navigate(dog,goal,dt,pace,p){
    const pos=dog.pos;
    dog.wait-=dt;
    if(dist(goal,pos)<.22){
      dog.speed=0;dog.route=[];dog.goal=null;return;
    }
    if(!dog.goal||dog.wait<0&&(dist(goal,dog.goal)>.56||!dog.route.length)){
      dog.route=this.paths.path(pos,goal);dog.goal={x:goal.x,z:goal.z};dog.wait=.243;
    }
    while(dog.route.length&&dist(pos,dog.route[0])<.116)dog.route.shift();
    const to=dog.route[0];
    if(!to){dog.speed=0;return;}
    const len=dist(pos,to),want=Math.atan2(to.x-pos.x,to.z-pos.z);
    dog.heading+=clamp(wrap(want-dog.heading),-dt*4.4,dt*4.4);
    const v=dog.route.length>1?pace:Math.min(pace,len*3.26);
    dog.speed+=clamp(v-dog.speed,-dt*8,dt*5.81);
    const step=Math.min(len,dog.speed*dt)*Math.max(.12,Math.cos(wrap(want-dog.heading)));
    const x=pos.x+(to.x-pos.x)*step/len,z=pos.z+(to.z-pos.z)*step/len;
    if(this.paths.clear(pos,{x,z}))pos.set(x,this.paths.ground(x,z),z);
    else {dog.goal=null;dog.speed=0;}
  }
  trace(dt,p){
    const dog=this.pair[0],pos=dog.pos,route=this.trail;
    if(this.escaped){
      dog.speed=0;this.caution*=Math.exp(-dt*4.3);this.balk*=Math.exp(-dt*6.7);return;
    }
    const last=route.at(-1);
    if(dist(p,last)>.158){
      // When the player doubles back along the very same stretch, remove
      // only the part just retraced. A doorway or a right angle stays in
      // the queue; the follower may not shortcut through a wall.
      while(route.length>1){
        const b=route.at(-1),a=route.length===2?pos:route.at(-2);
        const dx=b.x-a.x,dz=b.z-a.z;
        const ex=p.x-b.x,ez=p.z-b.z;
        const length=Math.hypot(dx,dz);
        if(length>.001){
          if(dx*ex+dz*ez>-.88*length*Math.hypot(ex,ez))break;
          if(Math.abs(dx*ez-dz*ex)>.068*length)break;
        }
        route.pop();
      }
      const y=this.world.phys.groundAt(p.x,p.z,p.y,.11);
      if(route.length===1||dist(p,route.at(-1))>.021){
        // Approach a bar off the centre seam, visible through the
        // pickets. Stay clear of both posts and converge after crossing.
        const through=1-smoothstep(1.97,7.38,Math.abs(p.x-WALK.gate[0]));
        const offset=p.z-WALK.gate[1];
        const z=Math.abs(offset)<2.5?p.z+.67*through*(1-smoothstep(.12,1.12,Math.abs(offset))):p.z;
        route.push(new THREE.Vector3(p.x,y,z));
      }
    }
    let gap=dist(route.at(-1),p);
    for(let i=1;i<route.length;i++)gap+=dist(i===1?pos:route[i-1],route[i]);
    const gate=this.world.journey;
    const gx=p.x-WALK.gate[0];
    const approach=gate?.gateState==='open'&&gx<4.9&&Math.abs(p.z-WALK.gate[1])<4.2&&pos.x<WALK.gate[0]
      ?smoothstep(-7.73,.36,gx):0;
    const stair=this.world.terraceFooting;
    let row=stair.tread(pos);
    if(!row&&this.onSteps&&stair.active(pos)&&Math.abs(pos.z)<46.85){
      // Brake at the leading paws, before the chest reaches the riser.
      const reach=this.dogSlowed?2.36:Math.min(2.19,.892+dog.speed**2/18.6);
      if(stair.level(pos.x,pos.z+reach*Math.cos(dog.heading))>.421)row=Math.sign(pos.z);
    }
    let pace=this.pace(gap,approach);
    if(row){
      dog.status='hesitate';
      pace=this.terracePace(dog,row,dt,pace);
    }else{
      if(this.dogSlowed)this.clearFooting();
      dog.status='stalk';
    }
    // While the walker is taking the gate, leave a short run-up.
    // Skipping the interaction releases the hold and keeps the trail.
    if(approach>.2&&pos.x<WALK.gate[0])pace=Math.min(pace,Math.max(0,(WALK.gate[0]-3.68-pos.x)*4.8));
    if(gate?.closed){
      const spring=smoothstep(.288,.649,gate.timer);
      pace=.13+9.04*spring;
      dog.status='rush';
    }else if(gate?.gateState==='broken'&&gate.timer<2.14){
      const t=gate.timer;
      const coast=gate.strikeSpeed*.79*Math.exp(-t*4.6);
      const settle=t<.025?.414:1.17+coast;
      pace=settle+(pace-settle)*smoothstep(.56,2.14,t);
    }
    let left=gate?.closed?dt*pace:Math.min(dt*pace,Math.max(0,gap-2.24));
    const start=pos.clone();
    while(left>0&&route.length>1){
      const target=route[1],len=dist(pos,target);
      if(len<=left){pos.copy(target);route.shift();left-=len;}
      else {pos.lerp(target,left/len);left=0;}
    }
    // The path samples describe the player's step collision. Use a
    // continuous support curve for the dog's centre and exact tread
    // elevations for the four independent contacts.
    if(stair.active(pos))pos.y=stair.back(pos.x,pos.z);
    const travel=dist(pos,start);
    // At most one turn allowance per frame, even when sprinting across
    // multiple recorded samples in one tick.
    if(travel>.0001){
      const want=Math.atan2(pos.x-start.x,pos.z-start.z);
      dog.heading+=clamp(wrap(want-dog.heading),-dt*6.9,dt*6.9);
    }
    dog.speed=travel/Math.max(.0001,dt);
  }
}
