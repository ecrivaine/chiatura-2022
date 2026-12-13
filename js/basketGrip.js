// Camera-local right hand. Radii, finger spacing and the wrist are in metres.
// Fingers follow different arcs around the ball. Nail beds share the skin mesh.
import * as THREE from 'three';
import { handLight } from './basketLeather.js';
import { shared } from './daylight.js';

const {sin,cos,PI}=Math,rad=PI/180;
const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(t)=>THREE.MathUtils.smoothstep(t,0,1);
function surface(lon,lat){
  const a=rad*lon,b=rad*lat;
  return vec(sin(a)*cos(b),sin(b),cos(a)*cos(b));
}

function model(){
  const pos=[],normal=[],skin=[],index=[],pads=[];
  // Local transverse and dorsal axes allow the forearm to narrow and
  // flatten through the wrist, and the fingertips to curl separately.
  const sides=24;
  function section(p,side,back,width,depth,shade,warm,nail=null,first=false,roll=0){
    const k=pos.length/3;
    for(let j=0;j<sides;j++){
      const a=2*PI*j/sides,u=sin(a),v=cos(a);
      const q=p.clone().addScaledVector(side,width*u).addScaledVector(back,depth*v);
      const n=side.clone().multiplyScalar(u/Math.max(width,.0001))
        .addScaledVector(back,v/Math.max(depth,.0001)).normalize();
      if(roll)n.lerp(side.clone().cross(back).normalize(),-roll).normalize();
      const bed=nail&&v>0?smooth((nail.w-Math.abs(u))/.11):0;
      const pink=bed*(nail?.value||0);
      const edge=bed*(nail?.edge||0);
      if(pink)q.addScaledVector(back,.00036*pink);
      pos.push(q.x,q.y,q.z);normal.push(n.x,n.y,n.z);
      skin.push(shade*mix(.76,1,Math.abs(v)),warm,pink,edge);
      if(!first){
        const i=k+j,h=k+(j+1)%sides;
        index.push(i-sides,h-sides,i,i,h-sides,h);
      }
    }
  }
  const arm=[
    // Centre line and cross sections from the forearm to the knuckles.
    [.155,-.462,.318,.043,.037],
    [.130,-.373,.246,.041,.034],
    [.095,-.279,.168,.037,.031],
    [.069,-.224,.122,.031,.025],
    [.057,-.193,.096,.026,.021],
    [.049,-.174,.079,.024,.0187],
    [.045,-.161,.068,.0238,.0176],
    [.042,-.151,.061,.025,.017],
    [.042,-.141,.057,.026,.0166],
    [.044,-.133,.055,.029,.0162],
  ].map(([x,y,z,w,h])=>({p:vec(x,y,z),w,h}));
  for(const [angle,w,h,dist] of [
    [-60,.032,.016,.145],[-55,.036,.016,.141],[-50,.039,.016,.138],
    [-45,.04,.015,.136],[-40,.04,.014,.134],[-37,.039,.012,.133],[-34,.036,.008,.131],[-32,.033,.003,.125]
  ])arm.push({p:surface(40,angle).multiplyScalar(dist),w,h});
  for(const [i,{p,w,h}] of arm.entries()){
    const t=smooth((i-4)/7);
    const tangent=arm[Math.min(i+1,13)].p.clone().sub(arm[Math.min(11,Math.max(i-1,0))].p).normalize();
    const back=surface(101+29*t,0).cross(tangent).normalize();
    if(i>=10)back.lerp(p.clone().normalize(),smooth((i-10)/2)).normalize();
    const side=back.clone().cross(surface(101+29*t,0)).cross(back).normalize();
    section(p,side,back,w,h,1-.04*t,.14+.1*t,null,!i);
  }
  // Start in the palm, taper into each proximal joint and round off the
  // fingertip. The thumb takes the shorter, opposing arc.
  for(const [lon0,lat0,lon1,lat1,width,thumb] of [
    [24,-58,-5,-27,.0101,true],
    [24,-43,12,-9,.00875,false],
    [35,-43,30,-4,.0091,false],
    [46,-43,46,-8,.0085,false],
    [56,-43,64,-17,.0073,false]
  ]){
    let sample;
    for(const [i,[t,s,r,crease,nail]] of [
      [0,1.23,0,.87],[.09,1.15,0,.94],[.19,1.03,0,1],
      [.33,.985,0,1],[.419,1.04,0,.99],[.437,1.024,0,.84],[.466,1.019,0,1],
      [.57,.921,0,1],[.673,.903,0,.95],[.687,.905,0,.85],[.71,.924,0,1],
      [.756,.879,0,.98],[.783,.865,0,.96,.29],[.801,.867,0,1,.54],
      [.836,.868,0,1,.629],[.9,.826,.07,1,.66],[.932,.758,.19,1,.643],
      [.956,.62,.33,1,.558],[.968,.535,.44,1,.37],[.981,.421,.55,.98],
      [.994,.229,.79,.96],[1,.01,1,.93]
    ].entries()){
      const lng=mix(lon0,lon1,t)+(thumb?-3:1)*sin(PI*t);
      const lat=mix(lat0,lat1,t);
      const n=surface(lng,lat),e=surface(lng+90,0);
      const up=n.clone().cross(e);
      const angle=Math.atan2((lon1-lon0)*cos(lat*rad),lat1-lat0);
      const side=e.clone().multiplyScalar(cos(angle)).addScaledVector(up,-sin(angle));
      const extent=width*s*(1+(thumb?.43:.14)*(1-smooth(t/.37)));
      const p=n.clone().multiplyScalar(.122+width*(.92+(thumb?.61:.43)*(1-smooth(t*3.6)))+.0007*sin(t*PI*3));
      const pink=nail?{w:nail,value:t<.79?.64:1,edge:t>.93?.89:0}:null;
      section(p,side,n,extent,extent*(thumb?.915:.94),crease,thumb?.37:.46,pink,i===0,r);
      if(t===.71)sample=p;
    }
    pads.push(new THREE.Vector4(...sample.toArray(),width));
  }
  pads.push(new THREE.Vector4(.052,-.099,.081,.043));
  const geo=new THREE.BufferGeometry();
  geo.setIndex(index);
  for(const [key,data,size] of [['position',pos,3],['normal',normal,3],['tone',skin,4]]){
    geo.setAttribute(key,new THREE.Float32BufferAttribute(data,size));
  }
  const material=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{...shared,uBall:{value:vec()},uFlick:{value:0}},
    vertexShader:`
      attribute vec4 tone;
      uniform float uFlick;
      varying vec3 vP,vN,vLocal;
      varying vec4 vSkin;
      void main(){
        // Let the fingers turn over once the ball clears their tips.
        vec3 p=position,n=normal;
        float a=-uFlick*smoothstep(-.103,-.019,p.y)*smoothstep(-.031,.048,p.x);
        mat2 flex=mat2(cos(a),sin(a),-sin(a),cos(a));
        vec2 joint=vec2(-.089,.09);
        p.yz=joint+flex*(p.yz-joint);
        n.yz=flex*n.yz;
        vSkin=tone;vLocal=position;vN=mat3(modelMatrix)*n;
        vP=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }`,
    fragmentShader:handLight+`
      uniform vec3 uBall;
      varying vec3 vP,vN,vLocal;
      varying vec4 vSkin;
      void main(){
        vec3 n=normalize(vN);
        vec2 uv=vLocal.xy+vLocal.z*vec2(.35,.79);
        float grain=texture2D(uNoise,uv*2.37).g;
        float warm=texture2D(uNoise,uv*.76).r;
        vec3 skin=mix(vec3(.522,.255,.148),vec3(.61,.215,.147),vSkin.g*.8);
        skin*=.94+.068*warm+.063*grain;
        vec3 nail=mix(vec3(.63,.322,.259),vec3(.82,.61,.45),vSkin.w);
        skin=mix(skin,nail,vSkin.z);
        float gap=distance(vP,uBall)-.122;
        float ao=.59+.41*smoothstep(0.,.022,gap);
        vec3 lit=surfaceLight(vP,n,skin,.29+1.43*vSkin.z);
        lit=mix(lit,skin*vec3(.74,.63,.59),.219);
        gl_FragColor=vec4((lit+vec3(.037,.012,.006))*vSkin.r*ao,1.);
      }`
  });
  return {mesh:new THREE.Mesh(geo,material),pads};
}

// The hand is drawn in world space with the court. The ball is never
// re-centred for a shot. Its final carry position becomes the launch point.
export class BasketGrip{
  constructor(world){
    this.camera=world.camera;
    const {mesh,pads}=model();
    this.hand=mesh;this.pads=pads;
    this.hand.name='right-hand';this.hand.visible=false;world.scene.add(mesh);
    this.previous=vec();this.from=vec();this.local=vec();this.rest=vec();
    this.euler=new THREE.Euler();this.delta=new THREE.Quaternion();
    this.origin=new THREE.Quaternion();
    this.follow=-1;this.up=0;this.phase=0;this.lagX=this.lagY=0;
  }
  pick(s,remote){
    this.hide();
    this.ball=s.ball;this.remote=remote;this.clock=0;this.up=0;
    this.previous.copy(s.player.pos);
    this.lastYaw=s.player.yaw;this.lastPitch=s.player.pitch;
    this.from.copy(this.ball.pos);
    this.camera.getWorldDirection(this.rest);
    if(this.rest.dot(this.local.copy(this.from).sub(this.camera.position))<.17)this.remote=true;
    this.origin.copy(this.ball.mesh.quaternion);
    this.lagX=this.lagY=0;
    this.hold(s,0);
  }
  hide(){
    this.hand.visible=false;this.follow=-1;
    if(this.ball)for(const t of this.ball.mesh.material.uniforms.uTouch.value)t.set(0,0,0,0);
  }
  place(up,reach,flex,grasp){
    const m=this.hand,cam=this.camera;
    m.visible=true;m.material.uniforms.uFlick.value=flex*1.26;
    m.position.copy(this.local).applyQuaternion(cam.quaternion).add(cam.position);
    m.quaternion.copy(cam.quaternion).multiply(this.delta.setFromEuler(this.euler.set(
      -.13+.17*up-.186*flex,-.08-.066*up,-.094+.16*up-.13*reach)));
    m.material.uniforms.uBall.value.copy(this.ball.pos);
    m.updateMatrixWorld();
    const pads=this.ball.mesh.material.uniforms.uTouch.value;
    for(let i=0;i<pads.length;i++){
      const v=this.pads[i],p=pads[i],e=m.matrixWorld.elements;
      p.set(e[0]*v.x+e[4]*v.y+e[8]*v.z+e[12],
        e[1]*v.x+e[5]*v.y+e[9]*v.z+e[13],e[2]*v.x+e[6]*v.y+e[10]*v.z+e[14],v.w*grasp);
    }
  }
  hold(s,dt){
    const p=s.player,cam=this.camera;
    this.clock+=dt;
    const walked=p.pos.distanceTo(this.previous);
    this.previous.copy(p.pos);
    if(walked<.5)this.phase+=walked*4.06;
    const speed=dt?Math.min(1,walked/dt*.35):0;
    const dx=p.yaw-this.lastYaw,dy=p.pitch-this.lastPitch;
    this.lagX=THREE.MathUtils.clamp((this.lagX+Math.sin(dx)*.152)*Math.exp(-dt*9),-.038,.038);
    this.lagY=THREE.MathUtils.clamp((this.lagY-dy*.14)*Math.exp(-dt*10),-.036,.036);
    this.lastYaw=p.yaw;this.lastPitch=p.pitch;
    const up=this.up=s.charging?smooth(s.powerTime/.31):Math.max(0,this.up-dt*5);
    const span=Math.min(1,cam.aspect/1.54);
    // On a narrow display leave a clear strip beneath the rim as well.
    const narrow=1-smooth((cam.aspect-.58)/.60);
    const bob=.0085*speed*(1-up*.68);
    const lift=smooth(this.clock/(this.remote?.254:.347));
    const x=mix(.319,.221,up)*span+this.lagX+bob*sin(this.phase);
    const y=mix(-.214,-.116,up)-narrow*(.072+.029*up)+this.lagY+.0028*sin(s.clock*2.34)+bob*cos(2*this.phase);
    this.local.set(x,y,-.698-.056*up+.005*sin(1.67*s.clock));
    const settle=.014*Math.sin(Math.max(0,this.clock-.31)*24)*Math.exp(-Math.max(0,this.clock-.31)*12);
    this.local.y+=settle;
    if(lift<1){
      if(this.remote)this.local.y-=.386*(1-lift);
      else{
        this.rest.copy(this.from).sub(cam.position).applyQuaternion(this.delta.copy(cam.quaternion).invert());
        this.rest.z=Math.min(this.rest.z,-.35);
        this.local.lerp(this.rest,1-lift);
        this.local.y-=.07*sin(PI*lift);
      }
    }
    this.ball.pos.copy(this.local).applyQuaternion(cam.quaternion).add(cam.position);
    this.ball.pos.y=Math.max(s.court.floor+this.ball.r,this.ball.pos.y);
    this.ball.mesh.position.copy(this.ball.pos);
    this.ball.mesh.quaternion.copy(cam.quaternion)
      .multiply(this.delta.setFromEuler(this.euler.set(.12-.27*up+bob-1.9*this.lagY,-.18+.26*up+1.8*this.lagX,.28+.15*up+.018*sin(s.clock*1.78))))
      .slerp(this.origin,1-lift);
    const reach=this.remote?1:smooth((lift-.22)/.62);
    this.local.x+=.115*(1-reach);this.local.y-=.21*(1-reach);
    this.local.z=mix(-.77,this.local.z,reach);
    this.place(up,1-lift,0,lift);
    if(!reach)this.hand.visible=false;
  }
  release(){
    this.rest.copy(this.local);this.follow=0;
  }
  tick(dt){
    if(this.follow<0)return;
    this.follow+=dt;
    const t=this.follow;
    if(t>.46){this.hide();return;}
    const extend=smooth(t/.134),fall=smooth((t-.108)/.35);
    this.local.copy(this.rest);
    this.local.x+=-.032*extend+.089*fall;
    this.local.y+=.069*extend-.523*fall;
    this.local.z+=-.066*extend+.139*fall;
    this.place(this.up,0,smooth((t-.025)/.182),0);
  }
}
