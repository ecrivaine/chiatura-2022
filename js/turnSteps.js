// The feet work in metres in the yard, independently of camera yaw.
// Convert a contact back to the woman's frame only when solving a pose.
const {sin,cos,hypot,atan2,abs,min,max,exp}=Math;
const clamp=(x,a,b)=>max(a,min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const wrap=a=>atan2(sin(a),cos(a));
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};

// Let the player glance to the side without moving either body. A larger
// look around while stopped initiates a pivot, as does a change of course.
export class BodyTurn {
  reset(heading,look){
    this.heading=this.aim=heading;
    this.look=look;this.pivot=false;this.rate=0;
    return heading;
  }
  update(dt,dx,dz,look){
    const speed=hypot(dx,dz)/max(.0001,dt);
    if(speed>.03){
      this.aim=atan2(dz,dx);
      this.look=look;this.pivot=false;
    }else{
      const glance=wrap(look-this.look);
      if(!this.pivot&&abs(glance)>.43)this.pivot=true;
      if(this.pivot){
        this.aim=look;
        if(abs(wrap(look-this.heading))<.025){this.pivot=false;this.look=look;}
      }
    }
    const diff=wrap(this.aim-this.heading);
    const limit=speed>.03?3.5:2.03;
    // Bound angular speed even for a single-frame mouse reversal.
    const desired=clamp(diff*8.2,-limit,limit);
    this.rate+=(desired-this.rate)*(1-exp(-dt*17));
    const step=this.rate*dt;
    if(abs(diff)<.0006||step*diff>=diff*diff){
      this.heading=this.aim;this.rate=0;
    }else this.heading=wrap(this.heading+step);
    return this.heading;
  }
}

const world=(frame,l,f)=>({
  x:frame.x+frame.s*l+frame.c*f,z:frame.z-frame.c*l+frame.s*f
});
function local(frame,x,z){
  const dx=x-frame.x,dz=z-frame.z;
  return {x:frame.s*dx-frame.c*dz,depth:frame.c*dx+frame.s*dz};
}

// Support and swing are independent. A planted foot keeps the same
// position AND bearing as the hips turn past it.
class Steps {
  constructor(woman){
    this.woman=woman;this.track=woman?.093:.119;
  }
  remember(frame,targets){
    this.feet=targets.map(t=>({
      ...world(frame,t.x,t.depth),yaw:frame.yaw+(t.yaw||0),
      lift:t.lift,angle:t.angle,s:t.s
    }));
  }
  update(dt,frame,base,turning,targets){
    const {x,z,yaw}=base;
    const surface=frame.surface,size=this.woman?1:frame.maleScale;
    if(surface&&!this.last)this.remember(frame,targets);
    const vx=this.last?(x-this.last.x)/dt:0,vz=this.last?(z-this.last.z)/dt:0;
    const spin=this.last?wrap(yaw-this.last.yaw)/dt:0;
    const speed=hypot(vx,vz);
    if(!this.active&&turning&&(this.last||surface)){
      this.active=true;
      this.clock=0;this.next=-1;this.straight=0;
      this.vx=vx;this.vz=vz;
      // A turn may interrupt an existing stride. Finish the raised
      // foot first instead of pinning it above the ground.
      for(const f of this.feet)if(f.lift>.003||abs(f.angle)>.09)f.resume=true;
    }
    if(surface&&!this.onSteps){
      for(const f of this.feet){
        surface.start(f,size);
        if(f.flight)f.flight=null;
        f.resume=f.lift>.003||abs(f.angle)>.09;
      }
    }
    this.onSteps=!!surface;
    if(this.active){
      this.straight=turning?0:this.straight+dt;
      // An interrupted recovery starts from the pose actually displayed.
      if(turning)for(const f of this.feet)if(f.joined||f.flight?.sync){
        f.joined=false;f.flight=null;f.resume=f.lift>.001||abs(f.angle)>.08;
      }
    }
    if(!this.active){
      this.remember(frame,targets);
      this.last={x,z,yaw};
      return targets;
    }
    this.last={x,z,yaw};
    const response=surface?1:1-exp(-dt*18);
    this.vx+=(vx-this.vx)*response;this.vz+=(vz-this.vz)*response;
    const v=hypot(this.vx,this.vz),turn=abs(spin);
    let cadence=clamp(1/(1.94+.72*v+.433*turn),.155,.39);
    if(surface&&abs(this.vz)>.36){
      const depth=surface.strideDepth();
      cadence=clamp(depth/abs(this.vz),.127,.43);
    }
    const stance=min(cadence*1.11,.64/max(.1,v));
    const swing=surface?min((this.woman?.94:1.012)*cadence,.704/max(.001,v)):2*cadence-stance;
    this.clock-=dt;
    const marks=this.feet.map((f,i)=>{
      const stagger=1-clamp(v/.92,0,1);
      const home=world(base,this.track*f.s,stagger*f.s*(this.woman?.044:-.043));
      if(surface&&v<.18&&turn<.28)Object.assign(home,surface.land(home.x,home.z,yaw,size));
      // A deliberate small detour is an acceptable resting position.
      // Don't keep lifting that foot to undo it after the player stops.
      const dx=f.x-home.x,dz=f.z-home.z;
      const error=surface&&frame.stationary?
        min(hypot(dx,dz),hypot(dx-(f.avoidX||0),dz-(f.avoidZ||0))):hypot(dx,dz);
      const twist=abs(wrap(f.yaw-yaw));
      const moving=v>.18||turn>.28;
      const travel=surface&&!this.woman?.117:.077;
      const needs=error>(moving?travel:.118)||twist>(moving?.25:.19);
      const narrow=local(base,f.x,f.z).x*f.s<.048&&(!surface||v>.1);
      const overdue=error>(surface?.305:.368)||twist>.81||narrow;
      return {home,needs,overdue,error,score:error+.13*twist+(f.resume?1:0)+
        (this.next===i?.271:0)+f.lift*2};
    });
    const first=marks[0].score>marks[1].score?0:1;
    for(const i of [first,1-first]){
      const f=this.feet[i],m=marks[i];
      if(f.joined||f.flight)continue;
      if(!f.resume&&!m.overdue&&(!m.needs||this.clock>0))continue;
      const supporting=marks[1-i];
      if(this.next===1-i&&!f.resume&&!this.feet[1-i].joined&&
        !this.feet[1-i].flight&&supporting.error>.135&&m.error<.37)continue;
      const other=this.feet[1-i].flight;
      const pivot=frame.stationary;
      if(other&&!f.resume&&other.duration-other.time>dt-.000001&&
        (pivot||(v<2.15&&m.error<.431))){
        if(!surface&&m.error>.344)other.duration=min(other.duration,other.time+.046);
        continue;
      }
      // Rejoin the shared cadence by landing a step into it. Never
      // replace an already planted foot by the other gait's foot.
      const sync=this.straight>.17&&speed>.16;
      const duration=f.resume?min(.19,swing):swing;
      f.flight={start:{...f},time:0,duration,sync};
      f.resume=false;
      this.next=1-i;this.clock=cadence;
    }
    const out=this.feet.map((f,i)=>{
      const dest=targets[i];
      if(f.joined){
        Object.assign(f,world(frame,dest.x,dest.depth),{yaw:frame.yaw,lift:dest.lift,angle:dest.angle});
        return dest;
      }
      // On a sudden stop shorten the next reach from the current pose,
      // rather than changing the tread underneath a nearly landed foot.
      if(surface&&frame.stationary&&f.flight?.landing&&!f.flight.recover&&
         hypot(f.flight.landing.x-base.x,f.flight.landing.z-base.z)>.36){
        f.flight={start:{...f,flight:null},time:0,duration:.22,recover:true};
      }
      const move=f.flight;
      if(move){
        move.time+=dt;
        const left=max(0,move.duration-move.time);
        const t=min(1,move.time/move.duration);
        const lift=sin(Math.PI*t)**2;
        const from=move.start;
        // Aim at the next support point, including the extra distance
        // covered by the outside foot. Follow the destination as the
        // player changes direction in the middle of the step.
        const advance=left+stance*(surface?.402:.46);
        const goal=marks[i].home;
        const ahead=min(advance,(.296+left*v)/max(.001,v));
        const blend=ease(t);
        const destPoint=move.sync?world(frame,dest.x,dest.depth):
          {x:goal.x+this.vx*ahead,z:goal.z+this.vz*ahead};
        f.x=mix(from.x,destPoint.x,blend);
        f.z=mix(from.z,destPoint.z,blend);
        f.yaw=from.yaw+wrap((move.sync?frame.yaw:yaw+spin*min(.11,left+.036))-from.yaw)*blend;
        f.lift=mix(from.lift,move.sync?dest.lift:0,blend)+(.062+.014*min(v,5))*lift;
        f.angle=mix(from.angle,move.sync?dest.angle:0,blend)-(.245+.05*min(3,v))*sin(2*Math.PI*t)*lift;
        // Limit extension on a sudden reversal or during a sprint.
        const dx=f.x-goal.x,dz=f.z-goal.z,r=hypot(dx,dz);
        if(r>.416){f.x=goal.x+dx*.416/r;f.z=goal.z+dz*.416/r;}
        const side=local(base,f.x,f.z).x*f.s;
        if(side<.071){
          const outward=(.071-side)*f.s;
          f.x+=base.s*outward;f.z-=base.c*outward;
        }
        if(surface)surface.swing(f,move,destPoint,t===1?f.yaw:yaw,base,size,t,this.feet[1-i]);
        if(t===1){
          f.flight=null;
          if(move.sync){
            f.joined=true;
            Object.assign(f,world(frame,dest.x,dest.depth),{yaw:frame.yaw,lift:dest.lift,angle:dest.angle});
            return dest;
          }
          f.lift=f.angle=0;
        }
      }
      let give=0;
      if(surface&&!f.flight&&f.pressure&&f.loadTime<.182){
        f.loadTime+=dt;
        give=f.pressure*sin(Math.PI*min(1,f.loadTime/.182))**2;
      }
      return {...local(frame,f.x,f.z),s:f.s,yaw:wrap(f.yaw-frame.yaw),give,lean:f.lean||0,
        lift:f.lift,angle:f.angle,planted:!f.flight,ground:surface?f.y-surface.datum:0};
    });
    if(this.feet.every(f=>f.joined)){
      this.active=false;this.remember(frame,out);this.last={x,z,yaw};
    }
    return out;
  }
}

// A turn changes the path length of the companion. He falls a little
// behind on an outside turn and shortens the gap on an inside one.
export class TurnSteps {
  constructor(){this.reset();}
  reset(){
    this.squeeze=null;this.previous=this.frame=null;this.lag=0;this.inset=0;this.rate=0;
    this.legs=[new Steps(true),new Steps(false)];
  }
  update(dt,heading,p,surface,maleScale){
    const delta=this.previous===null?0:wrap(heading-this.previous);
    this.previous=heading;
    this.rate+=(delta/dt-this.rate)*(1-exp(-dt*11));
    this.lag=clamp((this.lag-delta)*exp(-dt*6.6),-.46,.46);
    const tuck=.053*min(1,abs(this.rate))+.113*clamp(-this.rate,0,1);
    this.inset=mix(this.inset,tuck,1-exp(-dt*8));
    const stationary=!this.frame||hypot(p.x-this.frame.x,p.z-this.frame.z)<.05*dt;
    this.frame={x:p.x,z:p.z,yaw:heading,c:cos(heading),s:sin(heading),stationary,surface,maleScale};
    const clearance=surface?surface.narrow(p.x,this.frame.s):0;
    this.squeeze=mix(this.squeeze??clearance,clearance,1-exp(-dt*12));
    const radius=.95-max(this.inset,this.squeeze);
    const x=radius*cos(this.lag),depth=radius*sin(this.lag);
    const yaw=this.lag*.68;
    const direction=heading+yaw;
    this.partner={...world(this.frame,x,depth),yaw:direction,s:sin(direction),c:cos(direction)};
    this.active=abs(delta/dt)>.12||abs(this.lag)>.016||this.inset>.009;
    return {x,depth,yaw};
  }
  solve(dt,index,targets){
    const base=index===0?this.frame:this.partner;
    return this.legs[index].update(dt,this.frame,base,this.active||!!this.frame.surface,targets);
  }
}
