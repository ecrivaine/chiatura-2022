// Horizontal sections of the left or right leg in the same bind pose
// as the chest. Each row is [height, forward centre, lateral centre,
// half width, front depth, rear depth]. +Z is the animal's forward axis.
import * as THREE from 'three';
import { smoothstep as ease, clamp } from './util.js';

const frontSkin=[
  [.842,.259,.078,.009,.012,.013],
  [.802,.271,.098,.043,.08,.089],
  [.743,.301,.118,.062,.103,.118],
  [.674,.328,.126,.072,.126,.126],
  [.603,.359,.131,.073,.122,.143],
  [.555,.351,.132,.072,.103,.135],
  [.494,.317,.13,.064,.101,.105],
  [.441,.291,.129,.054,.088,.079],
  [.398,.282,.126,.05,.075,.064],
  [.362,.289,.126,.047,.061,.054],
  [.321,.305,.124,.041,.047,.048],
  [.253,.322,.121,.035,.038,.038],
  [.186,.333,.12,.032,.034,.036],
  [.148,.336,.12,.032,.034,.039],
  [.131,.337,.12,.033,.033,.044],
  [.114,.339,.12,.031,.032,.035],
  [.086,.346,.12,.032,.033,.032],
  [.061,.355,.12,.039,.05,.039],
  [.046,.368,.12,.048,.057,.049],
  [.031,.377,.12,.05,.059,.052],
  [.015,.377,.12,.045,.054,.049],
  [.003,.377,.12,.034,.046,.036],
  [.003,.379,.12,.002,.003,.003]
];
const rearSkin=[
  [.821,-.457,.051,.009,.006,.006],
  [.788,-.461,.086,.048,.093,.106],
  [.743,-.46,.108,.073,.128,.145],
  [.677,-.45,.118,.083,.148,.163],
  [.61,-.438,.121,.085,.153,.173],
  [.551,-.412,.123,.082,.141,.174],
  [.49,-.382,.123,.075,.128,.158],
  [.447,-.364,.123,.066,.103,.14],
  [.41,-.354,.121,.057,.081,.122],
  [.379,-.371,.12,.051,.073,.108],
  [.343,-.404,.119,.047,.072,.11],
  [.312,-.443,.118,.041,.064,.095],
  [.275,-.491,.117,.034,.061,.085],
  [.232,-.542,.116,.03,.055,.069],
  [.207,-.568,.116,.03,.049,.06],
  [.186,-.574,.116,.032,.041,.051],
  [.166,-.578,.116,.029,.036,.038],
  [.134,-.577,.116,.026,.028,.03],
  [.093,-.565,.116,.026,.029,.028],
  [.063,-.554,.116,.033,.045,.033],
  [.046,-.54,.116,.043,.057,.043],
  [.029,-.533,.116,.046,.061,.05],
  [.014,-.532,.116,.042,.053,.045],
  [.005,-.531,.116,.034,.044,.036],
  [.003,-.53,.116,.002,.003,.003]
];

const vec=(...args)=>new THREE.Vector3(...args);
const down=vec(0,-1,0);
const tau=2*Math.PI;
function outline(rows,n,shape){
  const p=[],ix=[];
  for(let i=0;i<rows.length;i++){
    for(let j=0;j<n;j++){
      const a=tau*j/n;
      const v=shape(rows[i],Math.cos(a),Math.sin(a));
      p.push(...v);
      if(i===rows.length-1)continue;
      const k=i*n+j,l=i*n+(j+1)%n;
      ix.push(k,l,k+n,l,l+n,k+n);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geometry.setIndex(ix);geometry.computeVertexNormals();
  return geometry;
}

// Fractional indices blend adjacent joints. The last slot of a leg is
// the shoulder blade / pelvic anchor, which blends into the first slot.
function skinWeight(b,fore,p){
  const y=p.y, wrist=fore?.135:.184;
  const shoulder=ease(fore?.66:.737,fore?.458:.496,y);
  if(shoulder<1)return b+4+.999*shoulder;
  const elbow=ease(fore?.458:.496,fore?.334:.298,y);
  if(elbow<1)return b+elbow;
  const carpus=ease(wrist+.05,wrist-.04,y);
  if(carpus<1)return b+1+carpus;
  return b+2+ease(.093,.043,y);
}

export function buildLegs({append,coat,sides,top,tan,deep,small}){
  const claw=new THREE.Color(0x211e1a);
  for(let i=0;i<4;i++){
    const b=6+5*i,fore=i<2,sign=i%2?1:-1;
    const rows=fore?frontSkin:rearSkin;
    const geo=outline(rows,small?14:22,([h,z,x,w,f,r],c,s)=>{
      // A slight ridge along the shin and fuller feathering at the back.
      const ridge=Math.max(0,s)**5*ease(.402,.24,h)*ease(.13,.22,h);
      return [sign*x+w*c*(1-.089*ridge),h,z+s*(s>0?f:r)+.003*ridge];
    });
    const tint=(p,n)=>{
      const y=p.y+.017*Math.sin(p.z*87+p.x*48)+.01*Math.sin(p.z*127);
      const inside=ease(.19,.075,Math.abs(p.x));
      const outer=fore?.4:.48;
      const colour=coat(p,n).lerp(sides,.56*ease(.62,outer,y));
      const fade=ease(outer,.22,y-.055*n.z);
      colour.lerp(tan,.77*fade).lerp(top,.4*inside);
      // Lighter crest along the radius, darker tendons behind the hock.
      const shin=ease(.42,.295,p.y)*ease(.081,.196,p.y);
      colour.multiplyScalar(1+.16*shin*(n.z-.19));
      colour.lerp(deep,.57*ease(.13,.013,y));
      return colour;
    };
    append(p=>skinWeight(b,fore,p),geo,tint,p=>{
      const feather=ease(.42,.234,p.y);
      return (.034-.02*feather)*ease(.031,.105,p.y);
    },-.29);

    const x=sign*(fore?.12:.116),z=fore?.355:-.554;
    // Staggered digital knuckles and short, swept nails. The toes
    // grow out of the pad, with the two middle toes taking the load.
    for(const toe of [-1.5,-.5,.5,1.5]){
      const wide=fore?1:.94,inner=Math.abs(toe)<1;
      const dx=toe*.023*wide, forward=inner?.074:.059;
      const length=inner?.041:.035;
      const digit=outline([[.052,.04,-.016],[.044,.66,-.012],[.032,1,-.005],
        [.02,1.035,0],[.01,.99,.001],[.004,.73,0],[.002,.05,-.008]],
        small?8:12,([h,r,d],c,s)=>[x+dx*(1+.14*s)+.0153*wide*c*r,h*(inner?1:.89),z+forward+d+s*length*r]);
      append(b+3,digit,(p,n)=>sides.clone().lerp(tan,.32*ease(.014,.044,p.y)).lerp(deep,.61*ease(.022,.006,p.y)),.003,-.34);
      const nail=outline([[.024,.003,-.005],[.02,.007,0],[.014,.006,.009],[.008,.0037,.015],[.005,.0004,.018]],8,
        ([h,r,d],c,s)=>[x+dx*1.1+c*r,h,z+forward+length-.007+d+1.41*r*s]);
      append(b+3,nail,claw,-1);
    }
  }
}

// Neutral joint centres for the sections above. The CPU exposes the
// articulated bones for contacts. Only the shader receives inverse binds.
function neutral(i){
  const sign=i%2?1:-1,front=i<2;
  const at=(x,y,z)=>vec(sign*x,y,z);
  return front ? [
    at(.131,.59,.398),at(.126,.4,.284),at(.12,.135,.337),
    at(.12,0,.355),at(.097,.757,.271)
  ]:[
    at(.115,.666,-.446),at(.121,.414,-.348),at(.116,.186,-.58),
    at(.116,0,-.554),at(.082,.745,-.462)
  ];
}

const rotation=new THREE.Quaternion(),scale=vec(),axis=vec();
function span(out,a,b,length){
  axis.subVectors(b,a);
  const len=axis.length();
  rotation.setFromUnitVectors(down,axis.normalize());
  out.compose(a,rotation,scale.set(1,len/length,1));
}

function limb(i,palette){
  const b=6+i*5,j=neutral(i),fore=i<2;
  const lengths=[j[0].distanceTo(j[1]),j[1].distanceTo(j[2]),j[2].distanceTo(j[3])];
  const bind=j.map((p,k)=>{
    palette[b+k]=new THREE.Matrix4();
    const m=new THREE.Matrix4();
    if(k<3)span(m,p,j[k+1],lengths[k]);
    else m.setPosition(p);
    return m.invert();
  });
  return {fore,b,sign:i%2?1:-1,bind,lengths,start:vec(),foot:vec(),air:0,ready:false};
}

// Run the stair swing in world space. Lock one landing before lifting
// the paw. On ascent it clears the edge before moving forward, on
// descent it leaves the upper tread before dropping. Each foot keeps
// its own support point even when the torso pitches and changes speed.
function climb(leg,mate,restPos,cycle,stance,forward,dt,velocity,surface){
  const {foot}=leg;
  if(!leg.stairs){
    if(!leg.ready)foot.copy(restPos);
    foot.y=surface.level(foot.x,foot.z);
    leg.stairs=true;leg.flight=null;leg.cache=null;leg.adjust=null;
    leg.delay=0;
  }
  const dx=restPos.x-foot.x,dz=restPos.z-foot.z;
  const lag=dx*forward.x+dz*forward.z;
  const lateral=Math.abs(dx*forward.z-dz*forward.x);
  const stationary=velocity<.085;
  const length=Math.hypot(dx,dz);
  leg.delay=Math.max(0,leg.delay-dt);
  if(!leg.flight&&leg.delay<=0){
    const push=lag>.226||lateral>.199||length>.344;
    const beat=cycle>=stance&&cycle<stance+.22;
    const collect=stationary&&length>.185;
    // Stagger the pair as load passes from the planted limb to the
    // reaching one, even during a hesitation or a short change of pace.
    const loaded=mate.flight&&mate.flight.t<mate.flight.duration*.882;
    if((!loaded||length>.398||velocity>2.38)&&(push||(beat&&lag>.006)||collect)){
      const speed=Math.min(3.85,velocity);
      let duration=clamp(.325-.058*speed,.128,.299);
      const landing=restPos.clone().addScaledVector(forward,Math.min(.765,speed*(duration+.118)));
      surface.seat(landing,forward.z);
      const rise=landing.y-foot.y;
      const over=Math.abs(rise)>.085;
      if(over)duration=clamp(.352-.034*speed,.25,.332);
      const reach=landing.distanceTo(foot);
      if(reach>.086){
        leg.start.copy(foot);
        leg.flight={landing,rise,duration,over,t:0};
      }else leg.delay=.091;
    }
  }
  let phase=0;
  if(leg.flight){
    const f=leg.flight;
    f.t+=dt;
    phase=clamp(f.t/f.duration,0,1);
    const u=f.over?(f.rise>0?ease(.242,1,phase):ease(0,.726,phase)):ease(0,1,phase);
    const v=f.over?(f.rise>0?ease(0,.767,phase):ease(.29,1,phase)):u;
    foot.lerpVectors(leg.start,f.landing,u);
    foot.y=leg.start.y+f.rise*v;
    if(phase>=1){
      foot.copy(f.landing);phase=0;leg.landed=true;
      leg.flight=null;
      leg.delay=stationary?.133:.046;
    }
  }
  return phase;
}

export class Legs{
  constructor(bones){
    this.palette=bones.slice();
    this.legs=Array.from({length:4},(_,i)=>limb(i,this.palette));
    this.reset();
  }
  reset(){
    this.previous=null;this.crossing=0;
    for(const leg of this.legs){
      leg.ready=false;leg.stairs=false;leg.flight=null;leg.landed=false;
    }
  }
  // Count steps by distance actually travelled. During a pivot, outer
  // paws travel even if the animal's centre is stationary.
  advance(origin,yaw,speed,dt,caution=0){
    const prev=this.previous;
    const distance=prev?Math.hypot(origin.x-prev.x,origin.z-prev.z):0;
    const angle=prev?Math.atan2(Math.sin(yaw-this.yaw),Math.cos(yaw-this.yaw)):0;
    if(distance>.7||Math.abs(angle)>.72)this.reset();
    const motion=this.previous?Math.max(distance,Math.abs(angle)*.54):0;
    this.dt=dt;
    const pace=motion/Math.max(.001,dt);
    this.bound=ease(4.8,8.2,speed);
    this.walk=1-ease(1.33,2.65,speed);
    const stride=(.49+.78*ease(0,1.53,pace)+.65*ease(1.55,4.8,pace)+1.08*this.bound)*(1-.241*caution);
    this.step=pace<.06?0:Math.max(.91*dt,motion/stride);
    this.stride=this.step?Math.min(stride,distance/this.step):0;
    this.rotate=this.step?clamp(angle/this.step,-.57,.57):0;
    this.previous=origin.clone();this.yaw=yaw;
    return this.step;
  }
  pose(rig,{phase,caution=0,local,ground,support,standing,alarm,move,brace,slope,lean,stairs,speed}){
    const {bones,root,size}=rig,origin=root.position;
    const sin=Math.sin(root.rotation.y),cos=Math.cos(root.rotation.y);
    const {bound,walk,stride,step,dt}=this,rest=1-standing;
    const stance=.51+.104*walk-.228*bound;
    const worldAt=(x,z)=>vec(origin.x+size*(x*cos+z*sin),0,origin.z+size*(z*cos-x*sin));
    const h=(x,z)=>Math.max(ground(x,z),support(x,z));
    const localAt=p=>{
      const dx=(p.x-origin.x)/size,dz=(p.z-origin.z)/size;
      return vec(cos*dx-sin*dz,0,sin*dx+cos*dz);
    };
    for(let i=0;i<4;i++){
      const leg=this.legs[i];leg.landed=false;
      const {b,fore,sign,bind,lengths}=leg;
      const diagonal=[0,.5,.5-.26*walk,1-.26*walk][i];
      const gallop=[0,.115,.48,.618][i];
      const offset=diagonal+(gallop-diagonal)*bound;
      // Advance the four phase offsets gradually at a change of gait.
      if(!leg.ready)leg.offset=offset;
      leg.offset+=clamp(offset-leg.offset,-step*.52,step*.86);
      const cycle=(phase+.269+leg.offset)%1;
      const spread=(fore?.118:.115)+(fore?.021:.011)*alarm;
      const home=(fore?.351:-.544)+brace*(fore?.017+sign*.047:-.018-sign*.049);
      const x0=sign*(spread+rest*.05),z0=home+rest*(fore?.299:.187);
      const restPos=worldAt(x0,z0);
      const stepping=standing>.97;
      let liftPhase=0,gather=0;
      if(stairs&&stepping){
        liftPhase=climb(leg,this.legs[i^1],restPos,cycle,stance,vec(sin,0,cos),dt,speed,stairs);
      }else if(!leg.ready||!stepping||leg.stairs){
        leg.stairs=false;leg.flight=null;
        leg.foot.copy(restPos);leg.start.copy(restPos);
        leg.air=0;leg.cache=null;leg.adjust=null;
      }else if(!step){
        // After a stop, finish an airborne step, then collect an overextended
        // stance in diagonal pairs. No translation of a weight-bearing paw.
        if(!leg.adjust&&(leg.air>0||leg.foot.distanceTo(restPos)>.105)){
          const delay=leg.air>0?0:((i===0||i===3)?.018:.15);
          leg.adjust={t:-delay,from:leg.foot.clone(),air:leg.air,duration:leg.air>0?.14:.176};
        }
        if(leg.adjust){
          const a=leg.adjust;
          a.t+=dt;
          const u=clamp(a.t/a.duration,0,1);
          leg.foot.lerpVectors(a.from,restPos,ease(0,1,u));
          if(a.air)liftPhase=a.air+(1-a.air)*u;
          else gather=.038*Math.sin(Math.PI*u);
          if(u===1){leg.adjust=null;liftPhase=0;}
        }
        leg.cache=null;
      }else{
        leg.adjust=null;
        // Keep the planted point fixed until toe-off. Shorten a supporting
        // phase on sharp turns, before left/right feet could cross.
        const rel=localAt(leg.foot);
        // A supporting leg on the lower tread must break stance a
        // little sooner as the shoulders climb onto the next one.
        const outside=Math.abs(rel.x-x0)>.098||Math.abs(rel.z-home)>.305-.128*caution;
        if(leg.cache===null&&(cycle>stance||outside)){
          leg.start.copy(leg.foot);
          leg.cache=cycle>stance?stance:cycle-step*.48;
        }
        if(leg.cache!==null){
          const landing=cycle<leg.last&&leg.air>0;
          liftPhase=landing?0:clamp((cycle-leg.cache)/(1-leg.cache),0,1);
          // Predict the next landing in world space. Without the remaining
          // swing distance the runner outruns the hind feet at takeoff.
          const eta=landing?0:1-cycle;
          const untilMid=stance*.5+eta-(landing?cycle:0);
          const x=x0+clamp(z0*this.rotate*untilMid,-.096,.096);
          const z=z0+(stride/size-x0*this.rotate)*untilMid;
          const goal=worldAt(x,z);
          if(landing){
            leg.foot.copy(goal);
            leg.cache=null;
          }else{
            leg.foot.lerpVectors(leg.start,goal,ease(0,1,liftPhase));
          }
        }
      }
      leg.ready=stepping;
      leg.air=liftPhase;leg.last=cycle;
      const rel=localAt(leg.foot);
      if(stairs&&(liftPhase>0||leg.landed)){
        // During a pivot allow a swinging paw to revise its lateral
        // placement. Never pull a planted paw across the supporting face.
        const side=x0+clamp(rel.x-x0,-.101,.106);
        if(side!==rel.x){
          const newSite=worldAt(side,rel.z);
          rel.x=side;leg.foot.x=newSite.x;leg.foot.z=newSite.z;
          if(leg.landed)leg.foot.y=stairs.level(newSite.x,newSite.z);
        }
      }
      if(liftPhase>0&&!stairs){
        // A fast change of heading can invalidate a planned footfall.
        // Limit reach only in flight, so loaded paws stay stationary.
        const low=fore?.302:.309;
        const width=low+.079*bound;
        rel.z=home+clamp(rel.z-home,-width,width);
        rel.x=x0+clamp(rel.x-x0,-.099,.108);
        leg.foot.copy(worldAt(rel.x,rel.z));
      }
      const x=rel.x,z=rel.z;
      const arc=Math.sin(Math.PI*liftPhase);
      const swingArc=arc*Math.max(move,.58);
      const base=stairs&&stepping?(leg.foot.y-origin.y)/size:h(x,z);
      const roll=swingArc*(fore?.61:.45)*(1-.9*liftPhase);
      let lift=gather+Math.max(swingArc*(.092-.021*walk*alarm+.065*bound+.046*caution),.132*Math.sin(roll)+.005*arc);
      if(stairs&&leg.flight?.over)lift+=arc*.023;
      if(!stairs&&arc>0&&(origin.x< -222||caution>.1)){
        // Lift before the toes meet a rail or a riser. Clear the rear
        // edge as well, without moving a supporting foot along the track.
        const rim=Math.max(h(x,z+.11),h(x,z-.11));
        lift+=Math.max(0,rim-base)*ease(0,.46,arc);
      }
      const paw=vec(x,base+lift,z);
      const reach=z-home;
      const ankleZ=(fore?-.018:-.026)-clamp(.216*reach,-.066,.06)+swingArc*(fore?.042:.053);
      const ankleY=(fore?.135:.186)-.136*Math.abs(ankleZ)-.011*swingArc;
      const ankle=paw.clone().add(vec(0,ankleY,ankleZ));
      // Front elbow faces back. The hind stifle faces forward and
      // the hock folds back. The scapula slides with the reaching leg.
      const hip=local(sign*(fore?.131:.115),fore?.59:.666,
        fore?.398+.392*reach:-.446+.153*reach);
      hip.y+=swingArc*(fore?.018:.009)-.009*move*(1-arc);
      const blade=local(sign*(fore?.097:.082),fore?.757:.745,
        fore?.271+.156*reach:-.462+.034*reach);
      // Let the shoulder and hip take up some of the height difference
      // at a sleeper, the lip of the bank, and the stadium stairs.
      const gap=hip.distanceTo(ankle);
      const over=Math.max(0,gap-(lengths[0]+lengths[1])*1.025);
      const under=standing*Math.max(0,(fore?.33:.344)-gap);
      if(over>0){
        // Allow the pelvis to settle over a rear paw that still bears
        // weight one step below the other. Never slide the planted foot.
        const takeUp=Math.min(.129+.139*caution+(stairs?.103:0),over);
        blade.y-=Math.max(0,takeUp-.129)*.68;
        hip.lerp(ankle,takeUp/gap);
      }
      hip.y+=Math.min(.065,under*.48);
      const dy=ankle.y-hip.y,dzLeg=ankle.z-hip.z,d=Math.max(.001,Math.hypot(dy,dzLeg));
      const along=clamp((lengths[0]**2-lengths[1]**2+d*d)/(2*d),d*.33,d*.62);
      const flex=Math.sqrt(Math.max(.00028,lengths[0]**2-along**2));
      const bend=(fore?-1:1)*Math.min(fore?.153:.194,flex);
      const knee=hip.clone().lerp(ankle,along/d);
      knee.y+=dzLeg/d*bend;knee.z-=dy/d*bend;
      knee.x+=sign*(.005+.035*rest);
      span(bones[b],hip,knee,lengths[0]);
      span(bones[b+1],knee,ankle,lengths[1]);
      span(bones[b+2],ankle,paw,lengths[2]);
      bones[b+3].makeRotationFromEuler(new THREE.Euler(roll,sign*.045,0,'YXZ')).setPosition(paw);
      bones[b+4].makeRotationFromEuler(new THREE.Euler(-slope-(fore?.21:.04)*reach,0,lean)).setPosition(blade);
      for(let k=0;k<5;k++)this.palette[b+k].multiplyMatrices(bones[b+k],bind[k]);
      const shadow=rig.shadows[i+1];
      const shade=stairs?h(x,z):base;
      shadow.position.set(size*x,size*shade+.01,size*z+.046);
      shadow.scale.set(.251-lift*.78,.337-lift*.76,1);
    }
  }
}
