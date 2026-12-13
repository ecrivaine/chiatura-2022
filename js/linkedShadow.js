// Ground projection of the couple in metres, viewed from the woman.
// The long axis of the mask follows the light. A wider square would waste
// most of its pixels on empty ground, particularly around the hands.
import * as THREE from 'three';
import { sun } from './daylight.js';
import { Skirt } from './skirt.js';

import { PairPose,pair } from './pairPose.js';
export { pair };
const {cos,sin}=Math;
const horizontal=Math.hypot(sun.x,sun.z),reach=horizontal/sun.y;
const sx=-sun.x/horizontal,sz=-sun.z/horizontal;

export function linkedShadow(lowPower=false){
  const px=lowPower?64:96,cloth=new Skirt(lowPower?32:44),pose=new PairPose();
  const image=document.createElement('canvas');
  image.width=4*px;image.height=10*px;
  const c=image.getContext('2d'),map=new THREE.CanvasTexture(image);
  map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;
  c.setTransform(px,0,0,-px,2*px,8.25*px);
  c.strokeStyle=c.fillStyle='#fff';c.lineJoin='round';
  const n=cloth.folds.length,points=new Float32Array(7*n*2);
  let across,forward,waistShift,waistRise,dirty=false,stairs=false;
  // In stair mode red stores the caster's horizontal offset along the
  // ray. The compositor can then reject a stair face in front of a shoe.
  const offsets=Array.from({length:256},(_,i)=>'rgb('+i+',0,0)');
  const ink=offset=>{if(stairs)c.fillStyle=offsets[Math.max(0,Math.min(255,Math.round(127.5+63.75*offset)))];};
  // Left, height and depth in the walker's local frame.
  const project=(l,h,f=0)=>[across*l+forward*f,forward*l-across*f+reach*h,forward*l-across*f];
  function write(row,i,x,y,z){
    x+=waistShift;y+=waistRise;
    const j=(row*n+i)*2;
    points[j]=across*x+forward*z;
    points[j+1]=forward*x-across*z+reach*y;
  }
  function triangle(a,b,d){
    const x=points[a],y=points[a+1];
    // All faces must wind alike in the mask, including the folded back.
    if((points[b]-x)*(points[d+1]-y)<(points[d]-x)*(points[b+1]-y)){
      const tmp=b;b=d;d=tmp;
    }
    c.moveTo(x,y);c.lineTo(points[b],points[b+1]);c.lineTo(points[d],points[d+1]);c.closePath();
  }
  function skirt(){
    ink(0);cloth.project(write);
    c.beginPath();
    for(let i=0;i<n;i++)for(let row=0;row<6;row++){
      const a=2*(row*n+i),b=2*(row*n+(i+1)%n),next=2*n;
      triangle(a,b,a+next);triangle(b,b+next,a+next);
    }
    c.fill();
  }
  function polygon(pts){
    c.beginPath();
    for(const p of pts)c.lineTo(p[0],p[1]);
    c.closePath();c.fill();
  }
  // Vary the radius through joints so that a planted calf, wrist or elbow
  // reads differently from a raised one. Fill the rounded end of each link.
  function limb(a,r,b,s){
    ink(((a[2]??0)+(b[2]??a[2]??0))*.5);
    const x=b[0]-a[0],y=b[1]-a[1],len=Math.max(.0001,Math.hypot(x,y));
    const nx=-y/len,ny=x/len;
    polygon([[a[0]+r*nx,a[1]+r*ny],[b[0]+s*nx,b[1]+s*ny],
             [b[0]-s*nx,b[1]-s*ny],[a[0]-r*nx,a[1]-r*ny]]);
    c.beginPath();c.arc(b[0],b[1],s,0,2*Math.PI);c.fill();
  }
  // Project a tapered limb in sections. The radius changes through the
  // thigh, knee and calf, with the calf's fullest part below the knee.
  function taper(a,b,profile,scale){
    let start=project(...a),r=profile[0]*scale;
    for(let i=1;i<profile.length;i+=2){
      const u=profile[i],radius=profile[i+1]*scale;
      const next=project(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u);
      limb(start,r,next,radius);start=next;r=radius;
    }
  }
  // Cross sections of the shoe from heel to toe. The instep drops
  // before the toe box. The whole sole tips about its current contact.
  const last=[
    [-.057,.024,.011,.018],[-.049,.031,.026,.032],[-.02,.039,.035,.039],
    [.016,.038,.034,.04],[.066,.027,.024,.039],[.099,.021,.019,.045],
    [.131,.02,.016,.038],[.149,.018,.01,.019]
  ];
  function shoe(point){
    const count=10;
    if(stairs)ink(project(...point(.047,.02,0))[2]);
    c.beginPath();
    for(let i=0;i<last.length;i++){
      const [z,y,r,w]=last[i];
      for(let j=0;j<count;j++){
        const angle=2*Math.PI*j/count;
        const [u,v]=project(...point(z,y+r*sin(angle),.072*z+w*cos(angle)));
        const k=(i*count+j)*2;
        points[k]=u;points[k+1]=v;
      }
    }
    for(let i=0;i<last.length-1;i++)for(let j=0;j<count;j++){
      const a=2*(i*count+j),b=2*(i*count+(j+1)%count);
      triangle(a,b,a+2*count);triangle(b,b+2*count,a+2*count);
    }
    for(const k of [0,(last.length-1)*count*2]){
      for(let j=1;j<count-1;j++)triangle(k,k+2*j,k+2*j+2);
    }
    c.fill();
  }
  function draw(){
    if(!dirty)return;
    dirty=false;
    c.setTransform(1,0,0,1,0,0);
    c.clearRect(0,0,image.width,image.height);
    // Leave vertical room for feet on the tread below the reference
    // and for the taller walker's head when he is one row higher.
    const scale=stairs?image.height/14.6:px;
    c.setTransform(px,0,0,-scale,2*px,(stairs?10.8:8.25)*scale);
    if(!stairs)c.fillStyle='#fff';
    const {heading,phase,motion,hair,time}=cloth;
    const x=cos(heading),z=sin(heading);
    across=-sx*x-sz*z;forward=-sz*x+sx*z;
    const {actors,grip}=pose;
    for(const actor of actors){
      const {woman,size,l,a,step,bob,hip,shoulder}=actor;
      const breath=.0036*(1-motion)*sin(1.81*time+(woman?0:1.34));
      const pt=(side,height,depth=0)=>project(l+side*actor.c-depth*actor.s,
        actor.pelvis+(actor.rise-actor.pelvis)*Math.min(1,Math.max(0,(height-1.02)/.295))+
        height*size,actor.depth+side*actor.s+depth*actor.c);
      // Tapered cross sections in the plane perpendicular to the sunlight.
      const section=rows=>{
        ink(forward*l-across*actor.depth);
        const edge=(row,k)=>{
          const [y,w,f=0,offset=0,depth=w]=row;
          const [u,v]=pt(offset,y+bob+breath*(y>1.1?1:0),f);
          return [u+k*Math.hypot(w*across,depth*forward),v];
        };
        polygon([...rows.map(r=>edge(r,1)),...rows.reverse().map(r=>edge(r,-1))]);
      };
      for(const {root,knee,ankle,point} of actor.legs){
        taper(root,knee,woman?[.093,.34,.082,.72,.063,.92,.047,1,.048]:
          [.101,.42,.097,.79,.082,1,.071],size);
        taper(knee,ankle,woman?[.046,.13,.043,.31,.055,.43,.054,.62,.041,.87,.027,1,.031]:
          [.072,.34,.079,.73,.062,.95,.05,1,.046],size);
        limb(project(...ankle),.031*size,project(...point(.002,.045,0)),.036*size);
        shoe(point);
      }
      if(woman){
        // Carry the existing drape with the weight-bearing hip. The
        // cloth's length, folds, wind and response remain unchanged.
        waistShift=hip-.022*motion*cos(phase-.23);
        waistRise=actor.pelvis+bob-.021*motion*(sin(phase)**2-.5);
        section([[.866,.18,0,hip,.133],[.957,.151,0,hip,.112],[1.016,.133,0,hip,.099],
          [1.134,.149,.011,0,.117],[1.241,.171,.021,shoulder,.143],
          [1.336,.193,0,shoulder,.107],[1.379,.145,0,shoulder],[1.403,.068]]);
        skirt();
      }else{
        section([[.763,.172,0,hip,.136],[.896,.185,0,hip,.142],[1.03,.157,.009,hip,.112],
          [1.207,.19,.022,shoulder,.131],[1.348,.231,0,shoulder,.138],[1.392,.169,0,shoulder],[1.43,.067]]);
      }
      // Head and shoulders share the body's much slower sway. The ends
      // of the loose hair lag behind the turn, with a few shorter strands.
      limb(pt(shoulder,1.338+bob),.065,pt(shoulder,1.49+bob,.029),.062);
      if(woman){
        section([[1.313,.082,-.121,shoulder+hair],[1.371,.156,-.072,shoulder+hair*.7],
          [1.495,.134,-.038,shoulder+hair*.26],[1.573,.111,0,shoulder],
          [1.635,.093,.007,shoulder],[1.67,.051,.018,shoulder],[1.68,.014,.022,shoulder]]);
        for(const k of [-1,1])for(let j=0;j<3;j++){
          const loose=hair+.013*sin(2.6*time+j*1.1+k);
          const root=pt(shoulder+.076*k,1.586+bob);
          const mid=pt(shoulder+(.111+.016*j)*k+loose*.49,1.422+bob,-.055);
          const tip=pt(shoulder+(.131+.021*j)*k+loose,1.24+.043*j+bob+.018*k*step,-.147-.038*motion);
          limb(root,.025,mid,.037);limb(mid,.037,tip,.007);
        }
      }
      section([[1.445,.044,.067,shoulder],[1.477,.082,.058,shoulder],
        [1.55,.101,.038,shoulder],[1.608,.099,.023,shoulder],[1.649,.081,.016,shoulder],
        [1.673,.046,.012,shoulder],[1.68,.013,.015,shoulder]]);
      for(const {top,elbow,wrist,fingers,linked} of actor.arms){
        const width=woman?1:1.17;
        taper(top,elbow,[.059,.32,.055,.78,.043,1,.039],width);
        taper(elbow,wrist,[.039,.23,.044,.7,.032,1,.025],width);
        taper(wrist,fingers,linked?[.026,.66,.041,1,.036]:[.025,.52,.037,1,.025],width);
      }
    }
    // The inside palms meet at a common contact, without merging wrists.
    const palm=project(...grip);
    limb(palm,.038,[palm[0]+.019,palm[1]-.058],.021);
    map.needsUpdate=true;
  }
  function update(dt,angle,distance,position,surface){
    if(!(dt>0))return;
    stairs=!!surface;
    cloth.update(dt,angle,distance);pose.update(dt,cloth,distance,position,surface);dirty=true;
  }
  function reset(){cloth.reset();pose.reset();dirty=false;}
  return {map,update,draw,reset,pose};
}
