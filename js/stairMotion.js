// Contacts for the two walkers. The visible nosing, not the controller's
// wider step-up collision box, determines which surface receives a shoe.
import {passage as cut,passageHeight} from './passage.js';
const {abs,min,max,sign,sin,cos,floor}=Math;
const clamp=(x,a,b)=>min(b,max(a,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
const run=(cut.start-cut.exit)/cut.count;

export class StairSurface {
  constructor(footing){this.footing=footing;this.contacts=[];}
  locate(p){
    this.contacts.length=0;
    const side=sign(p.z),b=this.footing.banks[side];
    if(!b||abs(p.x)>b.len*.5+.12)return false;
    const t=abs(p.z)-b.z0;
    if(t< -2.44||t>b.rows*b.depth+.01)return false;
    this.side=side;this.bank=b;
    // The top rows share x/z with a separate, covered corridor.
    this.passage=side>0&&abs(p.x-cut.x)<cut.half+.1&&p.z>cut.exit-1.1&&
      p.z<cut.start+.44&&p.y<cut.top+.34;
    if(!this.passage&&side>0&&p.z>=60&&p.y<3.85)return false;
    const gap=p.y-this.height(p.x,p.z);
    if(gap<-.56||gap>1.16)return false;
    this.datum=this.body(p.x,p.z);
    return true;
  }
  strideDepth(){
    return this.passage?run:this.bank.depth*.5;
  }
  aisle(x){
    return this.side<0&&abs(x)<57&&abs(x-28*Math.round(x/28))<.935;
  }
  height(x,z){
    if(this.passage&&z>=cut.exit)return passageHeight(z);
    if(this.side>0&&z>=cut.exit){
      const b=this.bank,j=clamp(floor((z-b.z0)/b.depth),0,b.rows-1);
      return .35+(j+.5)*b.rise;
    }
    return this.footing.level(x,z);
  }
  // A weighted footprint spreads the rise over the time it takes to
  // transfer weight. Lateral samples smooth the edges of the half-steps.
  body(x,z){
    const along=u=>{
      const [lo,hi]=this.band(u,z);
      const width=this.passage?.349:this.aisle(u)?.429:.557;
      let y=this.height(u,z);
      if(z-lo<width)y+=(this.height(u,lo-.015)-this.height(u,lo+.015))*
        (1-smooth(.5+.5*(z-lo)/width));
      if(hi-z<width)y+=(this.height(u,hi+.015)-this.height(u,hi-.015))*
        (1-smooth(.5+.5*(hi-z)/width));
      return y;
    };
    if(this.side>0)return along(x);
    const line=clamp(Math.round(x/28),-2,2)*28;
    const dx=x-line;
    const k=smooth((abs(dx)-.742)/.386);
    if(k===0||k===1)return along(x);
    return mix(along(line+sign(dx)*.83),along(line+sign(dx)*1.09),k);
  }
  // Locate both edges of the tread in world z, including the intermediate
  // risers at the start of each north aisle and the landing above the tunnel.
  band(x,z){
    if(this.passage&&z>=cut.exit){
      if(z>=cut.start)return [cut.start,Infinity];
      const j=clamp(floor((cut.start-z)/run),0,cut.count-1);
      return [cut.start-(j+1)*run,cut.start-j*run];
    }
    const b=this.bank,t=abs(z)-b.z0,aisle=this.aisle(x);
    if(t<.14&&this.footing.ramp(x,z))return [-Infinity,Infinity];
    if(t<0){
      if(aisle){
        if(t>=-.50)return [-b.z0,-b.z0+.50];
        if(t>=-.99)return [-b.z0+.50,-b.z0+.99];
        return [-b.z0+.99,Infinity];
      }
      return this.side<0?[-b.z0,Infinity]:[-Infinity,b.z0];
    }
    const d=aisle&&t<(b.rows-1)*b.depth?b.depth*.5:b.depth;
    const edge=b.z0+floor(t/d)*d;
    return this.side<0?[-edge-d,-edge]:[edge,edge+d];
  }
  // Narrow aisles and the steps between walls have less room to walk
  // abreast. Ease the companion closer before a shoe reaches the side.
  outsidePassage(x,z){
    return z>=cut.exit&&abs(x-cut.x)>cut.half-.046;
  }
  narrow(x,lateral){
    if(abs(lateral)<.62)return 0;
    const axis=this.passage?cut.x:28*Math.round(x/28);
    if(!this.passage&&!this.aisle(x))return 0;
    const limit=this.passage?cut.half-.23:.73;
    return clamp(.95-(limit-sign(lateral)*(x-axis))/abs(lateral),0,.284);
  }
  // Reserve room for the heel and toes. During a turn use the shoe's
  // landing orientation, which need not agree with the current torso.
  land(x,z,yaw,size){
    const f=sin(yaw),u=cos(yaw),cx=x+.046*size*u,cz=z+.046*size*f;
    const width=size*(.107*abs(u)+.044*abs(f))+.023;
    const radius=size*(.107*abs(f)+.044*abs(u))+.027;
    if(this.passage&&z>cut.exit){
      x+=clamp(cx,cut.x-cut.half+width+.042,cut.x+cut.half-width-.042)-cx;
    }else if(this.side<0){
      const line=28*Math.round(cx/28),dx=cx-line;
      if(abs(line)<=56&&abs(abs(dx)-.935)<width){
        x+=sign(dx)*(.935+(abs(dx)<.935?-width:width))-dx;
      }
    }
    const [lo,hi]=this.band(x,cz);
    z+=clamp(cz,lo+radius,hi-radius)-cz;
    return {x,z,y:this.height(x,z)};
  }
  start(f,size){
    const landing=this.land(f.x,f.z,f.yaw,size);
    Object.assign(f,landing);
  }
  // Commit to a tread at lift-off. Reconsider during a reversal or an
  // abrupt stop, before the target can move out of reach.
  swing(f,move,goal,yaw,base,size,t,other){
    const start=move.start;
    const planned=this.land(goal.x,goal.z,yaw,size);
    if(!move.landing)move.landing=planned;
    const initial=move.landing;
    const delta=Math.hypot(initial.x-planned.x,initial.z-planned.z);
    // The final simulation frame can overshoot the scheduled time by
    // several centimetres. Don't chase it back onto the stone.
    const committed=move.plan?.avoid&&t>.56&&delta<.076;
    if(!committed&&(abs(initial.y-planned.y)<.035||t<.196))Object.assign(initial,planned);
    let end=initial;
    const ground=this.footing.debris;
    if(ground){
      // Pick a route at lift-off. Avoid switching sides on successive
      // frames when two pieces of rubble sit beside one another.
      const plan=move.plan;
      if(!plan||abs(initial.y-plan.y)>.04||
         (t<.57&&Math.hypot(initial.x-plan.x,initial.z-plan.z)>.034)){
        const avoid=ground.choose(this,initial,yaw,size,f.s,base,other);
        move.plan={...initial,avoid,yaw};
        // Even if the sole will land clear, a chunk between the steps
        // calls for more knee lift. Only test the immediate swept path.
        let height=0;
        const bins=ground.around((start.x+initial.x)*.5,(start.z+initial.z)*.5,
          ground.extent+.19+Math.hypot(start.x-initial.x,start.z-initial.z)*.5);
        for(const u of [.28,.5,.73]){
          const x=mix(start.x,initial.x,u),z=mix(start.z,initial.z,u);
          const y=this.height(x,z);
          height=max(height,ground.obstacles({x,y,z},yaw,size,bins).top);
        }
        move.clearance=min(.123,max(0,height-.018,(avoid?.top||0)*.48));
      }
      const avoid=move.plan.avoid;
      if(avoid){
        const trial=this.land(initial.x+avoid.dx,initial.z+avoid.dz,yaw,size);
        if(abs(trial.y-initial.y)<.012&&Math.hypot(trial.x-initial.x,trial.z-initial.z)<.181){
          const bins=ground.around(initial.x,initial.z,ground.extent+.39);
          const old=ground.obstacles(initial,yaw,size,bins),next=ground.obstacles(trial,yaw,size,bins);
          if(next.cost<old.cost&&next.top<=old.top+.005)end=trial;
        }
      }
    }

    const rise=end.y-start.y;
    const weight=smooth(abs(rise)/.20);
    const travel=rise>0?smooth((t-.387)/.613):smooth(t/.613);
    const vertical=rise>0?smooth(t/.604):smooth((t-.396)/.604);
    const h=mix(smooth(t),travel,weight);
    f.x=mix(start.x,end.x,h);f.z=mix(start.z,end.z,h);
    f.y=mix(start.y,end.y,mix(smooth(t),vertical,weight));
    f.lift+=(weight*.042+(move.clearance||0))*sin(Math.PI*t)**2;
    const length=Math.hypot(f.x-base.x,f.z-base.z);
    if(length>.64){
      const ratio=.64/length;
      f.x=mix(base.x,f.x,ratio);
      f.z=mix(base.z,f.z,ratio);
    }
    if(t===1){
      Object.assign(f,this.land(f.x,f.z,f.yaw,size));
      f.avoidX=f.x-initial.x;f.avoidZ=f.z-initial.z;
      if(ground){
        const hit=ground.contact(f,f.yaw,size);
        const shift=Math.hypot(f.avoidX,f.avoidZ);
        const travel=Math.hypot(f.x-start.x,f.z-start.z);
        f.pressure=min(1,hit.grit*.54+hit.glass*.31+hit.top*4);
        f.loadTime=0;f.lean=clamp(hit.tilt,-.034,.034);
        if(travel>.049||abs(f.y-start.y)>.04||abs(sin(f.yaw-start.yaw))>.22){
          this.contacts.push({...hit,x:f.x,y:f.y,z:f.z,yaw:f.yaw,size,side:f.s,
            shift,travel,dx:f.x-start.x,dz:f.z-start.z,fall:start.y-f.y,pace:travel/max(.12,move.duration),
            planned:initial,cleared:move.clearance});
        }
      }
    }
    // A late steering correction must still clear the lip. Check both
    // ends and the sides of the shoe, including when walking diagonally.
    if(t<1){
      const dx=cos(f.yaw)*size,dz=sin(f.yaw)*size;
      let high=-Infinity;
      for(const offset of [-.068,.158])for(const side of [-.046,.046]){
        high=max(high,this.height(f.x+dx*offset+dz*side,f.z+dz*offset-dx*side));
      }
      f.y=max(f.y,high-f.lift*size);
    }
  }
}
