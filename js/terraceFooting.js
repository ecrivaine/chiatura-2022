// Link the follower to the same rows and debris positions as the
// visible stands. Keep this independent of camera and rendering LOD.
import { passage,passageHeight,inPassage } from './passage.js';
import { clamp } from './util.js';

export class TerraceFooting {
  constructor(tiers){
    this.banks={};this.ramps=[];
    for(const [side,spec] of tiers){
      const width=Math.ceil(spec.len*2);
      this.banks[side]={...spec,width,load:new Float32Array(width*spec.rows*3)};
    }
  }
  // Half-metre strips, split into lip, middle and back of each tread.
  deposit(side,row,x,t,r,glass){
    const b=this.banks[side];
    const col=Math.floor(2*(x+b.len*.5)),lane=Math.floor(3*t/b.depth);
    b.load[(row*3+lane)*b.width+col]+=glass?.34+r*7:.12+r*9;
  }
  // The arcade and changing rooms occupy the same plan as the upper
  // rows. Require actual tread height, not just the footprint in x/z.
  tread(p){
    if(inPassage(p.x,p.z)&&p.y<passage.top+.17)return p.z<passage.sky?8:0;
    const side=p.z>=0?1:-1,b=this.banks[side];
    const depth=Math.abs(p.z)-b.z0;
    if(depth<-.28||depth>b.depth*b.rows+.01||Math.abs(p.x)>b.len*.5+.28)return 0;
    const j=clamp(Math.floor((depth+.28)/b.depth),0,b.rows-1);
    const floor=.35+(j+.5)*b.rise;
    // The follower interpolates between two recorded footfalls. During
    // an ascent its centre can still be on the preceding riser.
    if(p.y<.43||p.y<floor-b.rise-.057||p.y>floor+.54)return 0;
    return side*(j+1);
  }
  // A walker has a generous collision margin. Paw contacts need the
  // visible front edge of the actual step, including the half treads
  // on the open north side. Never activate this above the arcade floor.
  active(p){
    const b=this.banks[Math.sign(p.z)];
    if(!b||Math.abs(p.x)>b.len*.5+.25)return false;
    const t=Math.abs(p.z)-b.z0;
    // Complete the turn from the end of the arcade before selecting
    // a forward landing. North has two short approach steps.
    if(t<(p.z<0?-2.45:-1.51)||t>b.depth*b.rows+.12)return false;
    return Math.abs(p.y-this.level(p.x,p.z))<.784;
  }
  ramp(x,z){
    return this.ramps.find(r=>Math.abs(x-r.x0)<=r.halfW&&Math.sign(r.z0)===Math.sign(z));
  }
  rampHeight(r,z){
    return r.y0+(r.y1-r.y0)*clamp((z-r.z0)/(r.z1-r.z0),0,1);
  }
  level(x,z){
    if(inPassage(x,z))return passageHeight(z);
    const b=this.banks[z<0?-1:1],t=Math.abs(z)-b.z0;
    if(t<.14){
      const ramp=this.ramp(x,z);
      if(ramp)return this.rampHeight(ramp,z);
    }
    const aisle=z<0&&Math.abs(x)<57&&Math.abs(x-28*Math.round(x/28))<.934;
    if(t<0)return aisle&&t>=-.99?(t<-.5?.25:.408):.1;
    const row=Math.min(b.rows-1,Math.floor(t/b.depth));
    const half=aisle&&row<b.rows-1&&t/b.depth-row>=.5?.5:0;
    return .35+(row+.5+half)*b.rise;
  }
  // A shoulder rises over a finite interval, not at the exact instant
  // the paw crosses the edge. Filter over a paw-to-paw support span.
  back(x,z){
    if(inPassage(x,z))return passageHeight(z,true);
    const b=this.banks[z<0?-1:1],lookup=Math.abs(z)-b.z0;
    if(lookup<.679){
      const ramp=this.ramp(x,z);
      if(ramp)return Math.min(.35+.5*b.rise,this.rampHeight(ramp,z));
    }
    const half=z<0&&Math.abs(x)<57&&Math.abs(x-28*Math.round(x/28))<.934;
    const step=b.depth*(half?.5:1);
    if(half&&lookup<.33){
      // Two shorter lead-in steps on the northern stair flights.
      const blend=(edge,span)=>{const u=clamp(.5+(lookup-edge)/span,0,1);return u*u*(3-2*u);};
      return .1+.15*blend(-.99,.49)+.158*blend(-.5,.49)+.142*blend(0,.6);
    }
    const line=b.z0+Math.round(lookup/step)*step;
    const front=Math.sign(z)*line;
    const start=this.level(x,front-Math.sign(z)*step*.41);
    const end=this.level(x,front+Math.sign(z)*step*.41);
    const d=clamp(.5+(Math.abs(z)-line)/(step*.91),0,1);
    return start+(end-start)*d*d*(3-2*d);
  }
  // Prefer a flat landing with room for the toes. A foot approaching
  // from below seats on the next tread or stays short of the lip.
  seat(foot,dir){
    if(inPassage(foot.x,foot.z)){foot.y=passageHeight(foot.z);return;}
    const b=this.banks[foot.z<0?-1:1];
    const half=foot.z<0&&Math.abs(foot.x)<57&&Math.abs(foot.x-28*Math.round(foot.x/28))<.934;
    const step=b.depth*(half?.5:1),t=Math.abs(foot.z)-b.z0;
    const edge=Math.round(t/step)*step;
    if(!edge&&this.ramp(foot.x,foot.z)){foot.y=this.level(foot.x,foot.z);return;}
    if(edge>=0&&edge<b.depth*b.rows&&Math.abs(dir)>.37){
      const margin=t-edge;
      if(margin<.135&&margin>-.164){
        const side=margin>-.038?.147:-.173;
        foot.z=Math.sign(foot.z)*(b.z0+edge+side);
      }
    }
    foot.y=this.level(foot.x,foot.z);
  }
  sample(x,z){
    const b=this.banks[z>=0?1:-1];
    const k=clamp(Math.floor((Math.abs(z)-b.z0)*3/b.depth),0,3*b.rows-1);
    const col=clamp(Math.floor((x+b.len*.5)*2),0,b.width-1);
    const i=k*b.width+col;
    const total=b.load[i]+.3*(b.load[col>0?i-1:i]+b.load[col+1<b.width?i+1:i]);
    return 1-Math.exp(-total*.113);
  }
}
