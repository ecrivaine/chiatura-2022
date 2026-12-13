import * as THREE from 'three';
import { reliefGLSL } from './relief.js';
import { bay, sun, shared, lightingGLSL } from './daylight.js';

// Static, one-bounce diffuse transport. Project the lit aperture onto the
// basin, tiles or opposite wall, then gather those patches at a regular
// grid of probes. Dynamic highlights and window shadows are evaluated per
// pixel. No light data needs to be downloaded or stored between sessions.
function bakeBounce(){
  const nx=36,ny=7,nz=17;
  const glass=shared.uGlass.value.image;
  const data=glass.getContext('2d').getImageData(0,0,glass.width,glass.height).data;
  const patches=[];
  for(let i=0;i<9;i++)for(let a=0;a<7;a++)for(let b=0;b<10;b++){
    const x=bay.first+5*i+(a-3)*.49,y=bay.bottom+(b+.5)*.52;
    if(Math.hypot((a-3)*.49,Math.max(0,y-bay.spring))>bay.r)continue;
    const u=(x+159.5)/45*glass.width,v=(1-y/8)*glass.height;
    let transmission=0;
    for(let j=-8;j<=8;j+=4)for(let k=-8;k<=8;k+=4)
      transmission+=data[4*((Math.floor(v)+j)*glass.width+Math.floor(u)+k)]/(255*25);
    const d=Math.min((y-.15)/sun.y, (x+114.3)/-sun.x);
    const sx=x-sun.x*d, sz=bay.z-sun.z*d, sy=y-sun.y*d;
    const wet=sx>-150&&sx< -125&&Math.abs(sz)<5.25;
    const color=wet?[.055,.37,.39]:sy>.16?[.39,.22,.12]:[.48,.385,.25];
    patches.push({sx,sy,sz,flux:color.map(c=>c*transmission*.49*.52*sun.z*5.8/Math.PI)});
  }
  const rgb=new Uint8Array(nx*ny*nz*4);
  for(let iz=0;iz<nz;iz++)for(let iy=0;iy<ny;iy++)for(let ix=0;ix<nx;ix++){
    const x=-160+46*(ix+.5)/nx,y=8*(iy+.5)/ny,z=-10+20*(iz+.5)/nz;
    const total=[0,0,0];
    for(const {sx,sy,sz,flux} of patches){
      const d2=1.6+(x-sx)**2+(y-sy)**2+(z-sz)**2;
      const f=Math.max(0,sy>.16?sx-x:y-sy)/(d2*Math.sqrt(d2));
      total[0]+=flux[0]*f;total[1]+=flux[1]*f;total[2]+=flux[2]*f;
    }
    const offset=4*((iz*ny+iy)*nx+ix);
    for(let k=0;k<3;k++)rgb[offset+k]=Math.min(255,total[k]*255);
    rgb[offset+3]=255;
  }
  const volume=new THREE.Data3DTexture(rgb,nx,ny,nz);
  volume.magFilter=volume.minFilter=THREE.LinearFilter;
  volume.needsUpdate=true;
  return volume;
}

const vs=/* glsl */`
varying vec3 vPos,vN;
varying vec2 vUv;
varying vec3 vCol;
void main(){
  mat4 m=modelMatrix;
  vCol=vec3(1.);
  #ifdef USE_INSTANCING
    m*=instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vCol=instanceColor;
  #endif
  vN=normalize(mat3(m)*normal);
  vec4 p=m*vec4(position,1.);
  vPos=p.xyz;
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;

const fs=/* glsl */`
${lightingGLSL}
${reliefGLSL}
uniform highp sampler3D uBounce;
uniform sampler2D uMirror;
uniform mat4 uMirrorVP;
uniform vec3 uTint;
uniform float uMirrorReady;
#ifdef IMAGE
uniform sampler2D uImage;
#endif
varying vec3 vPos,vN,vCol;
varying vec2 vUv;
vec3 mirror(vec3 p,vec2 warp) {
  vec4 h=uMirrorVP*vec4(p,1.);
  vec2 q=h.xy/h.w*.5+.5+warp;
  vec2 edge=smoothstep(vec2(0.),vec2(.025),min(q,1.-q));
  return mix(vec3(.043,.068,.088),texture2D(uMirror,clamp(q,.002,.998)).rgb,edge.x*edge.y*uMirrorReady);
}
float caustic(vec2 v) {
  vec2 a=texture2D(uNoise,v*.045+uClock*vec2(.003,-.004)).rb;
  float f=texture2D(uNoise,v*.112+a*.046+uClock*vec2(-.003,.002)).r;
  return pow(max(0.,1.-abs(f-.46)*5.),3.);
}
float seam(vec2 v,float width) {
  vec2 d=abs(fract(v+.5)-.5);
  vec2 aa=fwidth(v)*.56+vec2(.0005);
  vec2 t=smoothstep(vec2(width)-aa,vec2(width)+aa,d);
  return mix(t.x*t.y,1.,smoothstep(.38,1.5,max(aa.x,aa.y)));
}
// Window band sampled along the reflected view vector. A rail facing
// the glass has a sharp rim, the opposite face reflects the dark gallery.
vec3 metalRoom(vec3 p,vec3 ray){
  float k=(sign(ray.z)*9.56-p.z)/(ray.z+1.e-5);
  vec2 at=p.xy+k*ray.xy;
  vec3 c=mix(vec3(.035,.061,.074),vec3(.153,.186,.214),smoothstep(-.4,.58,ray.y));
  if(abs(at.x+137.)<22.47 && at.y>.16 && at.y<7.5){
    vec2 uv=glassUV(at);
    float windowLight=textureLod(uGlass,uv,3.1).r;
    float light=ray.z>0.?windowLight:.078*windowLight;
    c+=vec3(1.6,1.29,.899)*light;
  }
  c+=vec3(.09,.081,.066)*smoothstep(-.01,.3,ray.y);
  c+=vec3(.0,.084,.083)*(1.-smoothstep(-.77,-.1,ray.y));
  return c;
}
float rand(vec2 q){return fract(52.982*fract(dot(mod(q,913.),vec2(.06711,.005837))));}
void main(){
  vec3 p=vPos,n=normalize(vN),v=normalize(cameraPosition-p);
  if(dot(n,v)<0.)n=-n;
  vec3 an=abs(n);
  vec2 uv=an.y>.65?p.xz:(an.z>.65?p.xy:p.zy);
  vec4 dirt=texture2D(uNoise,uv*.173);
  vec4 cloud=texture2D(uNoise,uv*.039+vec2(.01,-.12));
  float streak=texture2D(uNoise,uv*vec2(.245,.023)).r;
  float grit=dirt.g-.5;
  vec3 base=uTint*vCol;
  vec3 L=uSun;
  float beam=transmittance(p,clamp(.32+(9.56-p.z)*.13,0.,3.3));
  float incidence=max(0.,dot(n,L));
  float dist=distance(cameraPosition,p);
  float glaze=0.,wetness=0.,heightVariation=0.,chips=0.;
  float occl=1.;
  float corrosion=smoothstep(.31,.67,.57*dirt.r+.28*cloud.r+.15*streak);
  #ifdef WINDOW
    {
    float tr=texture2D(uGlass,glassUV(p.xy)).r;
    float hue=texture2D(uNoise,p.xy*.028).a;
    vec3 pane=mix(vec3(.21,.31,.225),vec3(1.,.95,.82),smoothstep(1.4,5.2,p.y+hue*1.65));
    float sunDot=pow(max(0.,dot(-v,L)),55.);
    vec3 col=pane*(.056+tr*tr*2.7+tr*.41)*(1.+.55*sunDot);
    col+=vec3(1.,.64,.27)*sunDot*tr*1.22;
    col*=.88+.21*dirt.r+.15*grit;
    gl_FragColor=vec4(col,1.);return;
    }
  #endif
  #ifdef BLOCK
    {
    vec2 q=uv*4.;
    float a=rand(floor(q));
    vec3 col=vec3(.12,.26,.36)*(.25+a*.9)*(.33+.67*seam(q,.04));
    col+=vec3(.38,.55,.58)*smoothstep(.78,.96,fract(q.y))*(.2+a)*.5;
    gl_FragColor=vec4(col,1.);return;
    }
  #endif
  #ifdef WATER
    {
    vec2 q=p.xz;
    vec2 w1=texture2D(uNoise,q*vec2(.034,.07)+vec2(uClock*.009,0.)).rb;
    vec2 w2=texture2D(uNoise,q*vec2(.041,.15)+vec2(0.,uClock*-.018)+.014*w1).br;
    vec2 w3=texture2D(uNoise,q*vec2(.12,.41)-vec2(uClock*.014,.004)).rb;
    vec2 w=(w1+w2+.38*w3-1.19);
    vec3 wn=normalize(vec3(w.x*.092,1.,w.y*.082));
    float fr=pow(1.-max(0.,dot(wn,v)),3.8);
    vec3 refl=mirror(p,w*vec2(.018,.042));
    // Trace the refracted view ray against the tiled bottom and four walls.
    vec3 r=refract(-v,wn,.752);
    vec2 sides=(mix(vec2(-150.,-5.25),vec2(-125.,5.25),step(vec2(0.),r.xz))-p.xz)/(r.xz+.00001);
    float bt=-1.36/r.y;
    vec3 hit=p+r*min(bt,min(sides.x,sides.y));
    vec2 buv=bt<=min(sides.x,sides.y)?hit.xz:(sides.x<sides.y?hit.zy:hit.xy);
    float lane=1.-smoothstep(.085,.115,abs(mod(hit.z,2.6)-1.3));
    float paint=1.-.76*lane*step(hit.y,-1.24);
    vec3 under=vec3(.014,.135,.146)*paint*(.56+.44*seam(buv*6.,.023));
    under*=.9+.17*speckle(floor(buv*6.));
    // The ladder below the water is seen along the same refracted ray
    // used for the lining. Dropouts at the waterline reveal false depth.
    vec2 lo=vec2(p.z<0.?-146.6:-145.,p.z<0.?-127.8:-131.);
    vec2 center=vec2(p.x< -138.?lo.x:lo.y,sign(p.z)*4.98);
    vec2 ql=p.xz-center;
    if(abs(ql.x)<2.15&&abs(ql.y)<1.92){
      vec2 foot=vec2(ql.x+bt*r.x,ql.y+bt*r.z);
      float dRail=length(vec2(abs(foot.x)-.33,foot.y));
      under*=.62+.38*smoothstep(.0,.26,dRail);
      float depth=min(bt,min(sides.x,sides.y));
      float hitIron=0.;
      for(int i=0;i<2;i++){
        vec2 a=ql-vec2(i==0?-.33:.33,0.);
        float t=clamp(-dot(r.xz,a)/max(.00001,dot(r.xz,r.xz)),.0,depth);
        float d=length(a+t*r.xz);
        hitIron=max(hitIron,(1.-smoothstep(.028,.04,d))*step(-1.18,t*r.y));
      }
      for(int j=0;j<4;j++){
        float t=(-.106-float(j)*.282)/r.y;
        vec2 st=abs(ql+t*r.xz);
        if(t<depth && st.x<.333)hitIron=max(hitIron,1.-smoothstep(.043,.075,st.y));
      }
      under=mix(under,vec3(.079,.193,.174)*(.55+.67*w1.g),hitIron);
    }
    float wallDist=min(5.25-abs(p.z),12.5-abs(p.x+137.5));
    under*=.59+.41*smoothstep(.0,.23,wallDist);
    float laneShadow=1.-smoothstep(.0,.117,abs(mod(hit.z+1.3,2.6)-1.3));
    under*=1.-.17*laneShadow;
    under*=.44+1.4*transmittance(hit,3.5)+.51*caustic(buv);
    float spec=pow(max(0.,dot(wn,normalize(v+L))),820.)*beam;
    vec3 col=mix(under,refl,.125+.795*fr)+vec3(1.,.79,.46)*spec*4.;
    col+=vec3(.038,.09,.105)*lamp(p,wn);
    gl_FragColor=vec4(col,1.);return;
    }
  #endif
  #ifdef IMAGE
    // Smalti run with the sweep of the waves. A slight offset between
    // courses keeps the wall from reading as a printed rectangular grid.
    vec2 tileUV=uv;
    tileUV.y+=.119*sin(uv.x*1.7+uv.y*.63)+.216*sin(.7*uv.x-uv.y*.45);
    tileUV.x+=.135*sin(.87*uv.y+uv.x*.71);
    vec2 grid=tileUV*31.3+vec2(0.,.047)*dirt.rb;
    grid.x+=.19*sin(floor(grid.y)*2.46);
    float tone=speckle(floor(grid));
    float face=seam(grid,.041);
    float missing=1.-smoothstep(.004,.009,tone);
    float read=1.-smoothstep(.21,1.05,length(fwidth(grid)));
    vec2 high=vec2((fract(grid.x)-.5)*.032,-(fract(grid.y)-.5)*.032);
    base*=texture2D(uImage,vUv+high*vec2(-.052,.151)*read).rgb;
    base*=1.+(tone-.5)*.37*read;
    base=mix(vec3(.125,.096,.062),base,1.-(1.-face+face*missing)*read*.82);
    heightVariation=.0016*(face-.6*missing+tone*.26)*read;
    glaze=.24*(.37+.63*tone)*face;
  #endif
  #if defined(TILE) || defined(DECK)
    #ifdef TILE
      vec2 grid=uv*5.;
    #else
      vec2 grid=uv*3.2;
    #endif
    vec4 surfaceRelief=texture2D(uRelief,uv*.525);
    vec4 minerals=texture2D(uNoise,uv*1.27);
    vec2 tile=grid+.012*(minerals.rb-.5);
    float tone=speckle(floor(tile));
    float joint=seam(tile,.012);
    vec2 face=abs(fract(tile+.5)-.5);
    float edge=min(face.x,face.y);
    float visibility=1.-smoothstep(.14,.57,length(fwidth(grid)));
    float damaged=smoothstep(.58,.78,.5*minerals.r+.255*surfaceRelief.g+.27*dirt.r);
    chips=damaged*(1.-smoothstep(.011,.14,edge))*visibility;
    float hairline=surfaceRelief.b*smoothstep(.61,.761,dirt.r*.31+tone*.69);
    float oldGrout=texture2D(uNoise,uv*vec2(.51,.66)).b;
    float repair=smoothstep(.931,.988,speckle(floor(tile)+vec2(7.,.5)));
    float cornerChip=smoothstep(.84,.962,speckle(floor(tile)+18.33))*
      (1.-smoothstep(.027,.15,length(face)+.061*minerals.r))*visibility;
    chips=max(chips,cornerChip);
    float worn=joint*(1.-.87*chips)*(1.-hairline*.79);
    float glazeEdge=1.-smoothstep(.01,.046,edge);
    base*=.883+.189*tone+.072*dirt.r;
    base=mix(vec3(.081,.066,.046)*(.65+surfaceRelief.g),base,.13+.87*worn);
    base*=.81+.28*corrosion+.114*grit;
    base=mix(base,base*vec3(.88,1.12,1.17),repair*worn*.78);
    base*=1.-.24*glazeEdge*oldGrout*visibility;
    #ifdef TILE
      float saltRim=exp(-abs(p.y-.34-.024*minerals.r-.024*dirt.r)*22.);
      float spring=1.-smoothstep(.214,.47+.14*dirt.b,p.y);
      base+=vec3(.074,.069,.048)*saltRim*oldGrout;
      base*=1.-spring*(.063+.16*oldGrout);
    #endif
    heightVariation=.00107*worn-.00092*(hairline+chips)-.00054*glazeEdge*visibility+.00023*minerals.r;
    glaze=worn*(.31+.42*dirt.b);
    #ifdef DECK
      vec2 offset=abs(p.xz-vec2(-137.5,0.))-vec2(12.5,5.25);
      float rim=max(offset.x,offset.y);
      float drain=abs(abs(p.z)-6.42);
      float byWall=min(9.19-abs(p.z),22.54-abs(p.x+137.));
      if(abs(rim-.72)<.08||abs(rim-.93)<.036)base*=vec3(.19,.47,.51);
      float deposits=1.-smoothstep(.0,.18+.18*minerals.r,drain);
      float damp=smoothstep(.37,.49,.47*cloud.r+.29*dirt.r+.18*minerals.r+.064*dirt.b-.071*rim);
      float film=1.-smoothstep(.3,2.16,rim);
      wetness=worn*max(film*.24,damp);
      occl*=.48+.52*smoothstep(.28,.53,rim);
      occl*=.52+.48*smoothstep(.0,.61,byWall);
      float verdigris=deposits*(.46+.33*damaged+.21*oldGrout);
      // The wet band is concentrated near the overflow and the ladder.
      float alga=exp(-abs(drain-.094)*33.)*smoothstep(.26,.7,oldGrout);
      base=mix(base,vec3(.061,.14,.104),alga*.47);
      float chalkEdge=exp(-abs(drain-.172-.021*minerals.r)*36.);
      base+=vec3(.077,.067,.041)*chalkEdge*oldGrout;
      wetness=clamp(wetness+.22*deposits*minerals.r*worn,0.,1.);
      base*=vec3(1.)-vec3(.45,.31,.26)*verdigris;
      base*=1.-.29*wetness;
      base+=vec3(.022,.019,.017)*(1.-damp)*film*smoothstep(.37,.48,dirt.r);
      glaze=mix(glaze,.94,wetness);
    #endif
  #endif
  #ifdef INOX
    {
      float stain=1.-smoothstep(.15,.356+.21*dirt.r,p.y);
      vec3 ray=reflect(-v,n);
      vec3 brushed=metalRoom(p,ray)*.43;
      // Long strips of light sweep around the curved rails as the observer moves.
      float highlight=pow(max(0.,dot(normalize(vec2(.33,.94)),normalize(ray.xz+.000001))),18.);
      float rim=pow(1.-max(0.,dot(n,v)),4.);
      brushed+=vec3(1.41,1.19,.91)*highlight*(.15+.85*smoothstep(-.72,.34,ray.y));
      brushed+=vec3(.46,.51,.55)*(.53*rim+.33*pow(max(0.,ray.y),9.));
      brushed*=.49+.51*smoothstep(-.95,.08,ray.x);
      vec3 wash=vec3(.7,.744,.78)*(.91+.19*grit+.09*streak);
      float spec=pow(max(0.,dot(n,normalize(v+L))),143.);
      vec3 col=brushed*wash+vec3(.014,.014,.017);
      col+=vec3(1.,.7,.42)*spec*beam*1.9;
      col=mix(col,vec3(.154,.093,.042)*(.56+grit),stain*(.24+.53*corrosion));
      col+=vec3(.47,.48,.46)*lamp(p,n);
      gl_FragColor=vec4(col,1.);return;
    }
  #endif
  #ifdef PLASTER
    base*=.63+.63*dirt.r+.25*grit;
    float flakes=smoothstep(.58,.69,cloud.r*.5+dirt.r*.35+streak*.15+grit*.13);
    base=mix(base,vec3(.176,.112,.067)*(.5+.55*dirt.r+.35*grit),flakes*.82);
    base*=.69+.45*streak;
    vec4 relief=texture2D(uRelief,uv*.287);
    float windowLeak=smoothstep(.56,.81,.53*streak+.47*dirt.r)*
      smoothstep(6.63,9.78,abs(p.z))*(1.-smoothstep(1.61,2.81,p.y));
    base*=1.-.28*relief.b*smoothstep(.28,.71,cloud.b)-.13*windowLeak;
    heightVariation=.0013*relief.a-.004*(relief.b+flakes);
    if(p.y<2.5)base*=.58+.42*smoothstep(.4,2.5,p.y);
  #endif
  #ifdef METAL
    float rust=smoothstep(.5,.69,.68*dirt.r+.32*streak+.23*grit);
    base=mix(base,vec3(.21,.088,.036)*(.47+dirt.g),rust);
    glaze=.76*(1.-rust);
  #endif
  #if defined(TILE)||defined(DECK)||defined(IMAGE)||defined(PLASTER)
    n=reliefNormal(p,n,heightVariation*(1.-smoothstep(7.,24.,dist)));
    incidence=max(0.,dot(n,L));
  #endif
  base*=.88+.22*cloud.r+.14*grit;

  vec3 inside=p+n*.24;
  vec3 bounds=vec3(22.75,3.72,9.69)-abs(inside-vec3(-137.,3.88,0.));
  vec3 corner=smoothstep(vec3(-.07),vec3(1.1),bounds);
  occl*=mix(.43,1.,mix(corner.x,1.,an.x)*mix(corner.y,1.,an.y)*mix(corner.z,1.,an.z));
  float exposure=.25+.75*smoothstep(-9.6,9.5,p.z);
  float arch=abs(mod(p.x+159.5,5.)-2.5);
  float nearWin=smoothstep(5.,9.56,p.z)*(1.-smoothstep(1.5,2.6,arch));
  float gallery=1.-.67*(1.-smoothstep(-8.25,-6.9,p.z))*(1.-smoothstep(3.2,3.94,p.y));
  float bounce=caustic(uv)*smoothstep(1.,7.,p.y)*(1.-smoothstep(4.,9.,abs(p.z)));
  vec3 sky=vec3(.078,.124,.175)*(.29+exposure*.57+max(0.,n.z)*.62+nearWin*.88);
  vec3 gi=texture(uBounce,(p+vec3(160.,0.,10.))/vec3(46.,8.,20.)).rgb;
  vec3 fill=sky+gi*(.42-.23*n.y)+vec3(.008,.066,.066)*bounce;
  vec3 warm=vec3(1.,.633,.287);
  float sunlit=beam*incidence;
  vec3 illumination=warm*sunlit*7.8+fill*gallery*occl;
  illumination+=vec3(.89,.94,1.)*lamp(p,n);
  #ifdef IMAGE
    illumination+=vec3(.267,.205,.14)*(.43+.57*smoothstep(-6.,5.,p.z));
  #endif
  vec3 col=base*illumination;
  float shine=pow(max(0.,dot(n,normalize(v+L))),62.);
  float fresnel=pow(1.-max(0.,dot(n,v)),4.);
  col+=glaze*(warm*shine*beam*1.7+vec3(.11,.14,.15)*fresnel*(.2+exposure));
  #ifdef DECK
    float wet=wetness;
    vec3 image=mirror(p,(dirt.rb-.5)*(.017-.012*wet)+clamp(n.xz,vec2(-.09),vec2(.09))*.17);
    col+=min(vec3(2.3),image)*(.057+.49*fresnel)*(.08+.92*wet)*glaze;
    col+=vec3(.028,.044,.043)*wet;
  #endif
  #ifdef IMAGE
    col+=metalRoom(p,reflect(-v,n))*glaze*.144+.016*glaze;
  #endif
  gl_FragColor=vec4(col+vec3(.0025,.0034,.0055)*occl,1.);
}`;

export function poolLighting(world){
  const small=world.quality.lowPower;
  const rtt = new THREE.WebGLRenderTarget(small?448:896,small?256:512,{
    type:world.renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.UnsignedByteType
  });
  const mirrorCam=new THREE.PerspectiveCamera(), mirrorVP=new THREE.Matrix4();
  const reflected=new THREE.Group();
  reflected.name='pool reflection casters';
  const ready={value:0};
  function surface(hex,kind='PLASTER',image=null){
    const material=new THREE.ShaderMaterial({
      vertexShader:vs,fragmentShader:fs,side:THREE.DoubleSide,
      defines:{[kind]:1},
      uniforms:{...shared,uBounce:probes,uTint:{value:new THREE.Color(hex)},uImage:{value:image},
        uMirror:{value:rtt.texture},uMirrorVP:{value:mirrorVP},uMirrorReady:ready}
    });
    return material;
  }
  const probes={value:bakeBounce()};
  const target=new THREE.Vector3();
  let lastPose='';
  return {
    surface,reflected,
    prepare(renderer,camera,active){
      if(!active)return;
      const key=camera.matrixWorld.elements.join('/')+camera.aspect+shared.uTorch.value;
      if(lastPose===key)return;
      lastPose=key;
      mirrorCam.copy(camera,false);
      mirrorCam.position.y=.2-camera.position.y;
      camera.getWorldDirection(target);target.y*=-1;
      mirrorCam.up.set(0,-1,0);
      mirrorCam.lookAt(target.add(mirrorCam.position));
      mirrorCam.updateMatrixWorld();
      mirrorVP.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
      renderer.setRenderTarget(rtt);
      renderer.render(reflected,mirrorCam);
      ready.value=1;
    }
  };
}
