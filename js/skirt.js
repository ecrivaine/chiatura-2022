// A short, flared skirt. Each sector has a pinned hip and a suspended
// lower fold. Angles are in radians, rest lengths and positions in metres.
const {PI,cos,sin,min,max,exp}=Math;
const limit=(x,a,b)=>max(a,min(x,b));
const wrap=t=>Math.atan2(sin(t),cos(t));

export class Skirt {
  constructor(n=44){
    this.folds=Array.from({length:n},(_,i)=>{
      const a=i*2*PI/n;
      return {a,c:cos(a),s:sin(a),
        pleat:.134*cos(8*a+.47*sin(3*a))+.055*sin(5*a+.317),
        length:.294+.008*sin(3*a+.81)+.007*sin(6*a+.17),
        bend:0,rate:0,load:0,slip:0,slipRate:0};
    });
    this.reset();
  }
  reset(){
    this.speed=this.phase=this.time=this.breeze=this.turn=this.twist=this.hair=0;
    this.motion=0;this.heading=null;
    for(const f of this.folds)f.bend=f.rate=f.slip=f.slipRate=0;
  }
  update(dt,heading,distance){
    if(!(dt>0))return;
    const speed=min(8.2,distance/dt),yaw=wrap(heading-(this.heading??heading));
    this.heading=heading;
    const n=Math.ceil(dt*120),h=dt/n;
    // Integrate in the walker's frame. The first two slow wind components
    // and the prevailing direction follow the trees around the entrance.
    const side=sin(heading)-.61*cos(heading),along=cos(heading)+.61*sin(heading);
    const folds=this.folds,count=folds.length;
    for(let j=0;j<n;j++){
      const t=this.time+=h;
      const before=this.speed;
      this.speed+=(speed-before)*(1-exp(-h*12));
      const accel=(this.speed-before)/h;
      const stride=min(1,this.speed*.67),run=limit((this.speed-4)/4,0,1);
      this.motion=stride;
      this.phase+=h*min(4.42*this.speed,5.52+.715*this.speed);
      const step=stride*sin(this.phase);
      this.turn+=(limit(yaw/dt,-6,6)-this.turn)*(1-exp(-h*9));
      this.twist+=h*(.73*this.turn-7.3*this.twist);
      const gust=.97+.27*cos(.753*t+.36);
      const air=gust*(.141*sin(t*1.13+.66)+.074*sin(t*1.87+.92)+.033*sin(3.71*t-.16));
      this.breeze=air*side;
      const lateral=this.breeze+.09*step+.064*this.turn*stride;
      const drag=along*air-.042*this.speed-limit(accel*.014,-.335,.34);
      this.hair+=((lateral*.39-.009*step)-this.hair)*(1-exp(-h*6));
      for(let i=0;i<count;i++){
        const f=folds[i],a=f.a;
        // Each thigh pushes out only the part of the cloth it reaches.
        const thigh=max(0,2*step*f.c*f.s);
        const lift=(.14+.12*run)*thigh*thigh+.047*run;
        const ripple=(.055+Math.abs(air)*.223+.037*stride)*
          (sin(3*a-3.12*t+.52*step)+.53*sin(5*a+4.44*t));
        const force=f.c*lateral+f.s*drag+lift+ripple;
        const neighbours=folds[(i+count-1)%count].bend+folds[(i+1)%count].bend-2*f.bend;
        // Gravity returns the hem to its hanging shape. Neighbouring
        // panels pull together while preserving the stitched-in pleats.
        f.load=118*(force-sin(f.bend))+129*neighbours-7.9*f.rate;
        // Tangential yield carries the free edge with a gust instead of
        // simply inflating the windward side of the skirt.
        const shear=drag*f.c-lateral*f.s;
        f.slipRate+=h*(84*(shear-f.slip)-8.2*f.slipRate);
        f.slip=limit(f.slip+h*f.slipRate,-.593,.593);
      }
      for(const f of folds){
        f.rate+=h*f.load;
        f.bend=limit(f.bend+h*f.rate,-.34,.69);
      }
    }
  }
  // Rebuild the rings from fixed-length links. Deflection lifts the
  // cloth as it swings. The upper seam moves much less than the hem.
  project(write){
    const {folds,phase,motion,twist}=this;
    const hip=.022*motion*cos(phase-.23);
    const rise=.021*motion*(sin(phase)**2-.5);
    for(let i=0;i<folds.length;i++){
      const f=folds[i];
      let x=.183*f.c+hip,z=.131*f.s+.027*motion*sin(phase)*f.c,y=.903+rise;
      write(0,i,.144*f.c+hip,.995+rise,.101*f.s);
      write(1,i,x,y,z);
      for(let j=1;j<=5;j++){
        const u=j/5;
        const tilt=.192+.332*u+f.pleat*(.29+u*.985)+f.bend*(.24+1.24*u);
        const angle=f.a+twist*u*u;
        const lateral=f.slip*(.158+u*1.14);
        const angleFromPlumb=Math.hypot(tilt,lateral);
        const arc=f.length*.2*sin(angleFromPlumb)/max(.0001,angleFromPlumb);
        x+=(cos(angle)*tilt-sin(angle)*lateral)*arc;
        z+=(sin(angle)*tilt+cos(angle)*lateral)*arc;
        y-=f.length*.2*cos(angleFromPlumb);
        write(j+1,i,x,y,z);
      }
    }
  }
}
