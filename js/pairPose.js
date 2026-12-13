// A pair of walkers in the woman's frame. Coordinates are left, up,
// forward, in metres. Solve joints here, before projecting into sunlight.
import { TurnSteps } from './turnSteps.js';
const {sin,cos,hypot,PI,sqrt,min,max}=Math,TAU=2*PI;
const clamp=(x,a=0,b=1)=>max(a,min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export const pair={woman:1.68,man:1.78,eye:1.58};
const spacing=.95;
const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];

// Two fixed links, with a preferred bending direction. Knees travel
// forward over the toes. Elbows fold behind the shoulder-to-palm line.
function hinge(a,b,upper,lower,side,depth){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  const length=hypot(dx,dy,dz),along=(upper*upper-lower*lower+length*length)/(2*length);
  const t=(side*dx+depth*dz)/(length*length);
  const nx=side-t*dx,ny=-t*dy,nz=depth-t*dz;
  const k=sqrt(max(0,upper*upper-along*along))/max(.00001,hypot(nx,ny,nz));
  const q=along/length;
  return [a[0]+q*dx+k*nx,a[1]+q*dy+k*ny,a[2]+q*dz+k*nz];
}

function stride(actor,s){
  const {size,l,inside,woman,a,motion,run,period}=actor;
  // q = 0 at mid-stance. While planted the sole travels back one metre
  // per metre walked. At a run the contact interval shortens instead of
  // stretching the leg to accommodate the game's faster travel speed.
  const u=a/TAU+(s===1?0:.5);
  const q=u-Math.floor(u)-.5;
  const duration=min(.596,(.802-.076*run)*size/period);
  const half=.5*duration,span=period*half;
  const planted=Math.abs(q)<=half;
  let f,angle,lift=0;
  const heel=.174-.067*run,toe=.71+.244*run;
  if(planted){
    const t=(q+half)/duration;
    f=-q*period;
    angle=heel*(1-smooth(0,.21,t))-toe*smooth(.64,1,t);
  }else{
    const t=((q<0?q+1:q)-half)/(1-duration);
    // The heel keeps travelling back briefly after toe-off. The knee
    // drives the next step, then the foot reaches ahead to take weight.
    const carry=min(.074,period*(1-duration)/TAU);
    f=span*(2*smooth(.028,.958,t)-1)-carry*sin(TAU*t);
    angle=-toe*(1-smooth(.085,.74,t))+heel*smooth(.64,.966,t);
    lift=(.065+.131*run)*sin(PI*t)**2*(1+.26*cos(PI*t));
  }
  angle*=motion;
  lift*=motion;
  const track=woman?.073:.098;
  const x=l+s*(track+.014*(1-motion)+.021*lift)-inside*.018*(1-motion);
  const depth=mix((woman?.065:.046)*s*inside,f,smooth(0,.635,motion));
  return {s,x,depth,angle,lift,planted:planted||motion<.001};
}

// Preserve the supporting foot while the other one catches up on a stop.
// Also blend from the actual interrupted pose on a quick change of pace.
function transition(actor,start,moving,elapsed){
  const targets=[stride(actor,-1),stride(actor,1)];
  if(!start)return targets;
  const load=f=>f.lift+Math.abs(f.angle)*.096+Math.abs(f.depth)*.12;
  const support=load(start[0])<load(start[1])?0:1;
  const lead=start[support].depth;
  return targets.map((dest,i)=>{
    const old=start[i],fixed=i===support;
    const delay=!moving&&fixed?.133:0;
    const t=smooth(delay,delay+(moving?.156:fixed?.184:.242),elapsed);
    if(!moving){
      dest.angle=0;
      dest.depth=fixed?clamp(lead,-.145,.145):lead>0?-.067:.067;
      dest.x=fixed?old.x:actor.l+dest.s*(actor.woman?.084:.108);
      dest.lift=0;
    }
    const correction=Math.abs(dest.depth-old.depth);
    const extra=moving?0:min(.045,correction*.13)*sin(PI*t)**2;
    return {s:dest.s,x:mix(old.x,dest.x,t),depth:mix(old.depth,dest.depth,t),
      angle:mix(old.angle,dest.angle,t),lift:mix(old.lift,dest.lift,t)+extra,
      planted:t===1?(!moving||dest.planted):fixed&&old.planted&&extra<.001};
  });
}

function sole({s,x,depth,angle,lift,planted,yaw=0,ground=0},size){
  // Pivot first around the heel and last around the ball of the foot.
  const pivot=angle>0?-.057:.149,cs=cos(angle),sn=sin(angle);
  const c=cos(yaw),side=sin(yaw);
  const point=(z,h,out)=>{
    const along=pivot+cs*(z-pivot)-sn*h;
    return [x+size*(s*out*c-along*side),ground+size*(lift+cs*h+sn*(z-pivot)),
      depth+size*(s*out*side+along*c)];
  };
  return {s,planted,angle,ground,ankle:point(0,.072,0),point,
    heel:point(-.057,.019,-.003),ball:point(.114,.017,.013),toe:point(.149,.016,.019)};
}

function legs(actor,targets){
  const {a,size,l,motion,run,hip}=actor;
  const thigh=.42*size,shin=.402*size,reach=thigh+shin-.002;
  const feet=targets.map(f=>sole(f,size));
  const standing=(.885+motion*(.016*cos(2*a)-.022-.021*run))*size;
  // Let a loaded knee yield briefly over loose material. Both soles
  // remain anchored. The free leg is still driven by the swing path.
  const give=targets.reduce((sum,f)=>sum+(f.give||0),0);
  let height=standing+actor.base-.018*give;
  for(const f of feet){
    const offset=hip+f.s*.091*size,roll=.039*motion*f.s*sin(a);
    const side=l+offset*actor.c-roll*actor.s;
    const depth=actor.depth+offset*actor.s+roll*actor.c;
    const [x,y,z]=f.ankle;
    // Lower the pelvis slightly on a long landing. Neither foot is
    // pulled off the ground to satisfy the reach of the other leg.
    const limit=y+sqrt(max(0,reach*reach-(x-side)**2-(z-depth)**2));
    const blend=.012+.036*motion;
    const difference=max(0,blend-Math.abs(height-limit));
    height=min(height,limit)-difference*difference/(4*blend);
    f.root=[side,0,depth];
  }
  // Keep the pelvis within reach of the lower shoe until that foot
  // releases. This also lets the leading knee fold on a high step.
  actor.rise=actor.stairs?height-standing:0;
  for(const f of feet){
    f.root[1]=height-(1-motion)*(f.s===actor.inside?0:.009);
    f.knee=hinge(f.root,f.ankle,thigh,shin,.034*f.s*actor.c-actor.s,actor.c+.034*f.s*actor.s);
  }
  return feet;
}

function arms(actor,grip,swing){
  const {l,inside,shoulder,motion,bob,step,size,woman,a,run}=actor;
  const out=[];
  for(const s of [-1,1]){
    const linked=s===inside;
    const drive=linked?swing:-s*(.83*step+.17*motion*sin(a-.42));
    const offset=shoulder+s*(woman?.161:.189),roll=drive*.039+.026*run;
    const top=[l+offset*actor.c-roll*actor.s,actor.rise+size*(1.33+bob+.009*s*step),
      actor.depth+offset*actor.s+roll*actor.c];
    const length=.306*size,fore=.25*size,palm=.092*size;
    let elbow,wrist,fingers;
    if(linked){
      // The interlocked palms are a single target. Solve each arm
      // independently so the taller walker bends by a different amount.
      const pole=-s*(.39+.17*swing);
      elbow=hinge(top,grip,length,fore+palm,pole*actor.c+actor.s,pole*actor.s-actor.c);
      wrist=lerp(elbow,grip,fore/(fore+palm));
      fingers=grip;
    }else{
      const angle=.068-drive*(.387+.191*run);
      const bend=.293+.084*motion+.559*run+.071*motion*sin(a-.83)*s;
      const advance=(p,len,angle,outward)=>{
        const lateral=s*len*sin(outward),ahead=len*sin(angle)*cos(outward);
        return [p[0]+lateral*actor.c-ahead*actor.s,p[1]-len*cos(angle)*cos(outward),
          p[2]+lateral*actor.s+ahead*actor.c];
      };
      elbow=advance(top,length,-angle,.225);
      wrist=advance(elbow,fore,bend-angle,.138);
      fingers=advance(wrist,palm,bend-angle-.144,-.072);
    }
    out.push({top,elbow,wrist,fingers,linked});
  }
  return out;
}

// The inside legs move almost together. The shared hand follows both
// shoulders with a slight delay, carrying through the end of each step.
export class PairPose {
  constructor(){this.turn=new TurnSteps();this.reset();}
  reset(){
    this.turn.reset();
    this.swing=this.velocity=this.previous=this.elapsed=0;
    this.moving=false;this.start=null;this.targets=null;this.shoulderFloors=[];
  }
  update(dt,cloth,distance,position,surface){
    const partner=position?this.turn.update(dt,cloth.heading,position,surface,pair.man/pair.woman):{x:spacing,depth:0,yaw:0};
    const moving=distance>.0001;
    if(moving!==this.moving){
      this.start=this.targets;
      this.elapsed=0;this.moving=moving;
    }
    this.elapsed+=dt;
    const {phase,motion,time}=cloth;
    this.lag=.226+.092*sin(.87*time);
    const target=-.5*motion*(sin(phase+.17)+sin(phase+.17-this.lag));
    const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
    for(let j=1;j<=n;j++){
      const drive=mix(this.previous,target,j/n);
      this.velocity+=h*(348*(drive-this.swing)-28*this.velocity);
      this.swing+=h*this.velocity;
    }
    this.previous=target;
    const {speed,turn}=cloth;
    const run=smooth(1.72,6.31,speed),swing=this.swing;
    const period=TAU/min(4.42,5.52/max(.001,speed)+.715);
    const grip=[partner.x*.497+.014*swing+.006*motion*sin(2*phase+.31)+.0027*turn,
      .819+.027*swing*swing+.012*swing+.025*run+.002*sin(1.81*time),
      .076+(.129+.046*run)*swing+partner.depth*.53];
    const actors=[true,false].map((woman,index)=>{
      const inside=woman?1:-1,size=woman?1:pair.man/pair.woman;
      const a=woman?phase:phase+PI-this.lag;
      const hip=-.029*motion*cos(a-.12)+inside*.008*(1-motion);
      const shoulder=.54*hip+inside*.012*(1-motion);
      const bob=-.011*motion*cos(2*a)*(run*2-1);
      const yaw=woman?0:partner.yaw;
      const actor={woman,inside,l:woman?0:partner.x,depth:woman?0:partner.depth,
        c:cos(yaw),s:sin(yaw),size,a,hip,shoulder,bob,motion,run,period,step:motion*sin(a)};
      const base=woman?position:this.turn.partner;
      actor.stairs=!!surface;
      actor.base=surface?surface.body(base.x,base.z)-surface.datum:0;
      actor.walk=transition(actor,this.start?.[index],moving,this.elapsed);
      actor.targets=position?this.turn.solve(dt,index,actor.walk):actor.walk;
      if(position&&this.turn.legs[index].active){
        const feet=actor.targets;
        const weight=clamp((feet[0].lift-feet[1].lift)*11,-1,1);
        const transfer=feet.reduce((sum,f)=>f.give?sum+f.give*(.013*f.s+.39*f.lean):sum,0);
        actor.hip=mix(hip,.036*weight,.79)-transfer;
        actor.shoulder=mix(shoulder,.023*weight,.57);
        actor.bob+=.012*Math.abs(weight);
        actor.step=clamp((feet[1].depth-feet[0].depth)*1.35,-1,1);
      }
      actor.legs=legs(actor,actor.targets);
      actor.pelvis=actor.rise;
      if(surface){
        // A small amount of flex at the waist keeps the head and clasp
        // from snapping when the trailing foot leaves a high riser.
        const floor=surface.datum+actor.pelvis,prior=this.shoulderFloors[index]??floor;
        const flex=clamp((prior-floor)*Math.exp(-dt*12),-.135,.136);
        actor.rise+=flex;
        this.shoulderFloors[index]=floor+flex;
      }else this.shoulderFloors[index]=undefined;
      return actor;
    });
    // A little take-up at the clasp follows the partner's weight shift.
    // Use his feet here even when the player is standing in place.
    if(position&&this.turn.legs[1].active){
      const [right,left]=actors[1].targets;
      const follow=clamp((left.depth-right.depth)*.09,-.045,.045);
      grip[2]+=follow*(1-motion);
      grip[1]+=.148*(left.lift+right.lift);
    }
    grip[1]+=(actors[0].rise+actors[1].rise)*.5;
    // Lift both hands together when the companion is trailing through
    // a corner. Intersect the reachable ranges before solving either elbow.
    for(const a of actors){
      const u=a.shoulder+a.inside*(a.woman?.161:.189),v=swing*.039+.026*run;
      const dx=grip[0]-a.l-u*a.c+v*a.s,dz=grip[2]-a.depth-u*a.s-v*a.c;
      const rise=sqrt(max(0,(.645*a.size)**2-dx*dx-dz*dz));
      grip[1]=max(grip[1],a.rise+a.size*(1.33+a.bob+.009*a.inside*a.step)-rise);
    }
    for(const actor of actors)actor.arms=arms(actor,grip,swing);
    this.targets=actors.map(a=>a.walk);
    this.actors=actors;this.grip=grip;
  }
}
