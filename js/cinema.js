import { linkedShadow } from './linkedShadow.js';
import * as THREE from 'three';
import { shared, lightingGLSL } from './daylight.js';

// Lighting is linear up to the final display pass. Only the main view needs
// a depth buffer. Shafts are integrated up to the first visible surface.
const vertexShader = `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const depthGLSL = `
varying vec2 vUv;
uniform sampler2D uColor, uDepth;
uniform mat4 uInvProjection, uWorld;
uniform vec2 uPixel;
vec3 viewPos(vec2 uv) {
  float z=texture2D(uDepth,uv).r;
  vec4 v=uInvProjection*vec4(uv*2.-1.,z*2.-1.,1.);
  return v.xyz/v.w;
}
float jitter(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
`;

const scatter = /* glsl */ `
${depthGLSL}
${lightingGLSL}
uniform int uRoom;
// Measure contact along the visible side of a depth break. Reusing the
// half-size shaft buffer leaves the full-size HDR colour untouched.
vec3 tangentAt(vec2 uv,vec3 p,vec2 delta){
  vec3 a=viewPos(uv+delta)-p,b=p-viewPos(uv-delta);
  return abs(a.z)<abs(b.z)?a:b;
}
float visibilityAt(vec2 uv){
  vec3 p=viewPos(uv);
  if(-p.z>105.)return 1.;
  vec3 dx=tangentAt(uv,p,vec2(uPixel.x,0.));
  vec3 dy=tangentAt(uv,p,vec2(0.,uPixel.y));
  vec3 n=normalize(cross(dx,dy));
  float scale=max(.00001,-2.*p.z*uPixel.y*uInvProjection[1][1]);
  float reach=clamp(-p.z*.083,.29,1.66);
  float px=clamp(reach/scale,5.,106.);
  float spin=jitter(gl_FragCoord.xy)*6.283;
  vec2 rot=vec2(cos(spin),sin(spin));
  float shade=0.;
  for(int i=0;i<AO_STEPS;i++){
    float f=(float(i)+.71)/float(AO_STEPS);
    vec2 delta=floor(rot*(1.91+px*f*f)+.5)*uPixel;
    vec3 v=viewPos(uv+delta)-p;
    float dist=length(v);
    float rise=max(0.,dot(n,v)-.11*scale);
    shade+=max(0.,rise/max(.001,dist)-.064)*(1.-smoothstep(.0,reach,dist));
    rot=mat2(-.73737,.67549,-.67549,-.73737)*rot;
  }
  return 1.-min(.68,shade*(3.09/float(AO_STEPS)))*(1.-smoothstep(74.,105.,-p.z));
}

void main(){
  vec3 v=viewPos(vUv);
  float len=min(63.,length(v));
  vec3 dir=mat3(uWorld)*normalize(v);
  vec3 glow=vec3(0.);
  // Integrate at half resolution. The bounding volume follows real walls.
  if(uRoom!=0){
    float start=jitter(gl_FragCoord.xy);
    float ds=len/float(STEPS), s=0.;
    float facing=pow(max(0.,dot(dir,uSun)),6.);
    for (int i=0;i<STEPS;i++){
      float dist=(float(i)+start)*ds;
      vec3 p=uEye+dir*dist;
      if(uRoom==1){
        if(abs(p.x+137.)>22.8||abs(p.z)>9.65||p.y<.1||p.y>7.6)continue;
        s+=transmittance(p,2.75)*exp(-.073*(9.6-p.z)-.04*dist);
      }else{
        if(abs(p.x)>75.||p.z<68.||p.z>75.3||p.y>4.6)continue;
        s+=archLight(p)*exp(-.2*(75.3-p.z)-.062*dist);
      }
    }
    glow=vec3(1.,.62,.29)*s*ds*(.016+.115*facing)*(uRoom==2?.48:1.);
    glow+=vec3(.014,.026,.042)*(1.-exp(-len*.065));
  }
  vec2 here=(floor(vUv/uPixel)+.5)*uPixel;
  gl_FragColor=vec4(glow,visibilityAt(here));
}`;

const downsample = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uMap;
uniform vec2 uStep;
uniform float uCut;
void main(){
  vec3 c=vec3(0.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    vec3 v=texture2D(uMap,vUv+vec2(float(x),float(y))*uStep).rgb;
    c+=min(max(vec3(0.),v-uCut),vec3(6.))*(x==0?2.:1.)*(y==0?2.:1.);
  }
  gl_FragColor=vec4(c*.0625,1.);
}`;

const finish = /* glsl */ `
${depthGLSL}
uniform sampler2D uShafts,uBloom1,uBloom2,uBloom3;
uniform float uExposure,uInterior;
uniform vec3 uSun;
uniform mat4 uView;
uniform vec4 uPair;
uniform float uFootY,uSteps;
uniform sampler2D uCompanion;
vec3 displayCurve(vec3 c){
  c=max(c,vec3(0.));
  return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
}
// Reject taps from behind the silhouette instead of smearing a dark
// halo onto a window, the sky or a thin rail in front of a light floor.
uniform vec2 uHalfSize;
float occlusion(vec3 p){
  if(-p.z>105.)return 1.;
  vec2 pixel=vUv*uHalfSize;
  vec2 nearest=floor(pixel)+.5;
  float weight=.001,total=.001;
  float tolerance=.007-.0068*p.z;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 samplePos=nearest+vec2(float(i),float(j));
    vec2 uv=samplePos/uHalfSize;
    vec2 delta=samplePos-pixel;
    float diff=(viewPos(uv).z-p.z)/tolerance;
    float w=exp2(-1.04*dot(delta,delta))/(1.+diff*diff);
    total+=texture2D(uShafts,uv).a*w;
    weight+=w;
  }
  return total/weight;
}

void main(){
  vec2 uv=vUv;
  float j=jitter(gl_FragCoord.xy);
  vec3 pos=viewPos(uv);
  vec3 c=texture2D(uColor,uv).rgb;
  float ao=occlusion(pos);
  // The pitch's fine cut grass already shades its own roots. Neighbouring
  // blades should not count as large screen-space occluders.
  vec3 wp=(uWorld*vec4(pos,1.)).xyz;
  if(abs(wp.x)<52.52 && abs(wp.z)<35.02 && abs(wp.y-.17)<.047)ao=mix(.998,ao,.08);
  float dy=wp.y-uFootY;
  if(uPair.w>0. && abs(dy)<mix(.51,5.6,uSteps) && -pos.z<mix(10.,23.,uSteps)){
    // Match the 4 m by 10 m mask, resolving the light ray back to
    // foot level on the slightly uneven yard surface.
    vec2 along=normalize(-uSun.xz);
    vec2 local=wp.xz-uPair.xy-uSun.xz*(wp.y-uFootY)/uSun.y;
    float reach=dot(local,along);
    float depth=mix(10.,14.6,uSteps);
    vec2 coord=vec2(.5+.25*dot(local,vec2(-along.y,along.x)),(mix(1.75,3.8,uSteps)+reach)/depth);
    if(all(greaterThan(coord,vec2(0.)))&&all(lessThan(coord,vec2(1.)))){
      float blur=mix(.0065,.025,smoothstep(.15,6.25,reach));
      vec2 spread=vec2(.25,1./depth)*blur;
      vec4 caster=texture2D(uCompanion,coord);
      float m=caster.a*.32;
      m+=.17*(texture2D(uCompanion,coord+vec2(spread.x,0.)).a+
              texture2D(uCompanion,coord-vec2(spread.x,0.)).a+
              texture2D(uCompanion,coord+vec2(0.,spread.y)).a+
              texture2D(uCompanion,coord-vec2(0.,spread.y)).a);
      float coverage=1.-smoothstep(.24,.51,abs(dy));
      if(uSteps>.5){
        float offset=(caster.r-.5)*4.;
        float forward=dot(wp.xz-uPair.xy,along)-offset;
        coverage=smoothstep(-.127,.04,forward)*(1.-smoothstep(16.,23.,-pos.z))*
          (1.-smoothstep(4.55,5.6,abs(dy)));
      }
      c*=1.-uPair.w*m*(.29+.36*smoothstep(.017,.32,c.g))*coverage;
    }
  }
  c*=mix(ao,1.,smoothstep(.45,1.8,dot(c,vec3(.333))));
  vec3 shafts=texture2D(uShafts,uv).rgb*.36;
  for(int i=0;i<4;i++){
    vec2 d=vec2((i<2)?-1.:1.,(i==0||i==2)?-1.:1.)*uPixel*1.45;
    shafts+=texture2D(uShafts,uv+d).rgb*.16;
  }
  vec3 bloom=texture2D(uBloom1,uv).rgb*.04+texture2D(uBloom2,uv).rgb*.06+texture2D(uBloom3,uv).rgb*.105;
  c+=shafts+bloom;
  // A small diffraction star at the actual position of the sun. Obscuration
  // is tested with scene depth and window brightness, including when moving.
  vec3 sd=mat3(uView)*uSun;
  if(sd.z<-.12){
    vec2 sunUV=.5-.5*sd.xy/(sd.z*vec2(uInvProjection[0][0],uInvProjection[1][1]));
    if(all(greaterThan(sunUV,vec2(0.)))&&all(lessThan(sunUV,vec2(1.)))){
      vec2 d=(uv-sunUV)*vec2(uPixel.y/uPixel.x,1.);
      float visibility=smoothstep(1.65,4.8,texture2D(uColor,sunUV).r);
      float r=length(d),a=atan(d.y,d.x);
      float spikes=pow(abs(cos(a*5.+.45)),55.)*exp(-r*16.);
      c+=visibility*vec3(1.,.66,.25)*(spikes*1.45+.22*exp(-r*5.));
    }
  }
  vec2 coord=uv-.5;
  c*=uExposure*(1.-dot(coord,coord)*.65);
  c=displayCurve(c);
  float y=dot(c,vec3(.25,.65,.1));
  c=mix(vec3(y),c,mix(.91,.85,uInterior));
  c+=vec3(.003,.006,.010)*pow(1.-y,3.);
  c=pow(max(c,vec3(0.)),vec3(.45455));
  c+=(j-.5)*.019;
  gl_FragColor=vec4(c,1.);
}`;

export class Cinema {
  constructor(renderer, camera, quality) {
    this.renderer=renderer;
    this.camera=camera;
    this.size=new THREE.Vector2();
    this.portal=new THREE.Box3(new THREE.Vector3(-100.3,0,-1.7),new THREE.Vector3(-99.8,3.2,1.7));
    this.frustum=new THREE.Frustum();
    this.vp=new THREE.Matrix4();
    const small=quality.lowPower;
    const hdr=renderer.extensions.has('EXT_color_buffer_float');
    const target=(opts={})=>new THREE.WebGLRenderTarget(1,1,{
      type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType, depthBuffer:false,...opts
    });
    this.main=target({depthBuffer:true,depthTexture:new THREE.DepthTexture(1,1),samples:small?0:Math.min(2,renderer.capabilities.maxSamples)});
    this.volume=target();
    this.blur=[target(),target(),target()];
    this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));
    this.quad.frustumCulled=false;
    this.ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    this.companion=linkedShadow(quality.lowPower);
    const uniforms=this.uniforms={
      uPair:{value:new THREE.Vector4(0,0,0,0)}, uFootY:{value:0},uSteps:{value:0},
      uCompanion:{value:this.companion.map},
      ...shared, uInvProjection:{value:camera.projectionMatrixInverse}, uWorld:{value:camera.matrixWorld},
      uColor:{value:this.main.texture},uDepth:{value:this.main.depthTexture},
      uPixel:{value:new THREE.Vector2()},uHalfSize:{value:new THREE.Vector2()},uRoom:{value:0},uExposure:{value:1},
      uShafts:{value:this.volume.texture},uInterior:{value:0},
      uBloom1:{value:this.blur[0].texture},uBloom2:{value:this.blur[1].texture},uBloom3:{value:this.blur[2].texture},
      uMap:{value:null},uStep:{value:new THREE.Vector2()},uCut:{value:0},uView:{value:camera.matrixWorldInverse},
    };
    const material=(fragmentShader,defines={})=>new THREE.ShaderMaterial({
      vertexShader,fragmentShader,defines,uniforms,depthTest:false,depthWrite:false,toneMapped:false
    });
    this.volumePass=material(scatter,{STEPS:small?15:36,AO_STEPS:small?8:20});
    this.downPass=material(downsample);
    this.outputPass=material(finish);
    renderer.info.autoReset=false;
  }
  pass(material,target){
    this.quad.material=material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quad,this.ortho);
  }
  render(world,t,torch){
    const {renderer:r,camera:cam,uniforms:u}=this;
    r.info.reset();
    if(u.uPair.value.w)this.companion.draw();
    r.getDrawingBufferSize(this.size);
    const {x:w,y:h}=this.size;
    if(this.main.width!==w||this.main.height!==h) {
      this.main.setSize(w,h);
      this.volume.setSize(Math.ceil(w/2),Math.ceil(h/2));
      this.blur.forEach((rt,i)=>rt.setSize(Math.ceil(w/(4<<i)),Math.ceil(h/(4<<i))));
      u.uPixel.value.set(1/w,1/h);
      u.uHalfSize.value.set(this.volume.width,this.volume.height);
    }
    const {x,y,z}=cam.position;
    const wing=x< -113.8&&x> -160&&Math.abs(z)<10;
    const pool=wing&&y<7.94;
    const lobby=x< -100&&x> -114&&Math.abs(z)<13&&y<13.7;
    const under=Math.abs(x)<75&&z>67.8&&z<75.65&&y<4.7;
    u.uRoom.value=pool?1:under?2:0;
    u.uInterior.value=pool||lobby||under?1:0;
    u.uExposure.value=pool?1.14:under?1.05:.92;
    shared.uEye.value.copy(cam.position);cam.getWorldDirection(shared.uAim.value);
    shared.uClock.value=t;
    shared.uTorch.value=torch?1:0;
    // The two storeys only share the entry lobby. Keep the outside
    // visible when the entrance can be in the camera frustum.
    const interior=wing&&y<15.24;
    this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const openView=!interior||this.frustum.intersectsBox(this.portal);
    if(openView && this.lastOpenView===false) world.sun.shadow.needsUpdate=true;
    this.lastOpenView=openView;
    for (const o of world.exterior) {
      // The low eastern gate furniture occupies the opposite end of the
      // valley. Preserve the stadium silhouette when seen from the sidings.
      o.visible=openView && !(o.name==='gate' && x< -265);
    }
    world.poolGroup.visible=pool||lobby||(x> -114&&x< -59&&Math.abs(z)<24&&y<6);
    world.hallGroup.visible=(wing&&y>=7.94&&y<15.38)||lobby;
    world.pool.prepare(r,cam,world.poolGroup.visible);
    r.setRenderTarget(this.main);
    r.render(world.scene,cam);
    this.pass(this.volumePass,this.volume);
    let input=this.main;
    for(const out of this.blur){
      u.uMap.value=input.texture;
      u.uCut.value=input===this.main ? .82 : 0;
      u.uStep.value.set(1.35/input.width,1.35/input.height);
      this.pass(this.downPass,out);
      input=out;
    }
    this.pass(this.outputPass,null);
  }
}
