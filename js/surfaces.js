// Meter-scale texture detail for shared concrete, steel, foliage beds and
// gravel. Use world space so one batch can cover a 10 cm post or a 150 m wall.
import { aggregateMap, stoneFields } from './aggregate.js';
import { pitchGLSL } from './turf.js';
import { reliefGLSL } from './relief.js';
import { finishGLSL, highlightsGLSL } from './finishes.js';
import { shared, lightingGLSL } from './daylight.js';

const patina=/* glsl */`
vec3 P=vMetres;
vec3 N=inverseTransformDirection(normal,viewMatrix);
vec3 na=abs(N);
vec2 uvM=na.y>.65?P.xz:(na.x>.65?P.zy:P.xy);
#ifdef SPALL
  // Keep broken facets crisp while softening the ridges between them.
  vec3 plane=normalize(cross(dFdx(P),dFdy(P)));
  N=normalize(mix(plane,N,.39));
  uvM=P.xz+P.y*vec2(-.591,.473);
#endif
#ifdef TERRACE
  // Unroll the step profile so derivatives never jump from one
  // projection to another along a crumbling edge.
  if(abs(P.z)>45.9 && na.x<.81)uvM=vec2(P.x,abs(P.z)+P.y);
#endif
vec4 fine=texture2D(uNoise,uvM*.31);
vec4 grain=texture2D(uNoise,uvM*.088);
vec4 broad=texture2D(uNoise,uvM*.019);
float tracks=texture2D(uNoise,uvM*vec2(.312,.017)).r;
float fleck=fine.g-.5;
float stains=grain.r*.44+broad.r*.27+tracks*.29;
float chips=smoothstep(.656,.785,stains+fleck*.22+fine.r*.078);
float roughEdge=1.-smoothstep(.0,.45,P.y+fine.r*.27-.13);
#ifdef EARTH
  vec4 dirt=texture2D(uNoise,P.xz*.78);
  float g=fine.r*.47+grain.r*.28+grain.a*.25;
  float bed=smoothstep(.48,.71,broad.a*.56+.31*grain.r+.13*fine.r);
  diffuseColor.rgb*=.26+.92*g+.51*fleck+.47*(dirt.r-.5);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.144,.106,.062),bed*.34);
  float stone=smoothstep(.64,.8,dirt.r+.16*fleck);
  diffuseColor.rgb+=vec3(.089,.071,.054)*stone;
  diffuseColor.rgb*=.8+.4*broad.r;
  diffuseColor.rgb*=.75+.38*texture2D(uNoise,P.xz*.006).r;
  if(abs(P.x-173.)<30.&&abs(P.z-17.)<24.){
    float line=17.-(P.x-172.)*.205;
    float dist=abs(P.z-line);
    float reach=1.-smoothstep(19.,30.,abs(P.x-173.));
    float apron=2.65+smoothstep(1.,13.,abs(P.x-172.))*5.1;
    float road=(1.-smoothstep(apron-.8,apron+2.5,dist+grain.r*1.6))*reach;
    vec2 gUV=P.xz*vec2(.145,.65);
    float tread=smoothstep(.21,.45,abs(dist-1.03)+.27*texture2D(uNoise,gUV).r);
    vec3 gravel=vec3(.31,.258,.187)*(.47+.16*tread+.59*grain.r+.34*fine.r+.52*fleck+.72*(dirt.g-.5));
    gravel+=vec3(.128,.117,.106)*stone;
    diffuseColor.rgb=mix(diffuseColor.rgb,gravel,road);
    vec2 toPost=vec2(abs(P.x-172.),abs(abs(P.z-17.)-2.84));
    diffuseColor.rgb*=.43+.57*smoothstep(.29,1.17,length(toPost));
  }
  // Dappled shade at the bases of the individual trees in the valley.
  vec2 valleyUV=(P.xz+vec2(464.,192.))/vec2(768.,384.);
  if(all(greaterThan(valleyUV,vec2(0.)))&&all(lessThan(valleyUV,vec2(1.)))){
    vec2 cover=texture2D(uGroveMap,valleyUV+(fine.rb-.5)*vec2(.00121,.00232)+(grain.rg-.5)*vec2(.00081,.00131)).gb;
    float leafMould=smoothstep(.13,.74,cover.r+.32*(dirt.r-.5)+.073*fleck);
    vec3 soil=mix(vec3(.053,.036,.023),vec3(.123,.087,.038),grain.r)*(.45+dirt.r);
    diffuseColor.rgb=mix(diffuseColor.rgb,soil,leafMould*.87);
    diffuseColor.rgb*=1.-cover.g*.28-cover.r*.29;
  }
  if(P.y>1.9){
    // Mottled scrub, shadow between crowns and cool outcroppings.
    float density=texture2D(uGroveMap,.5+P.xz/1500.).r;
    vec2 slopeUV=vec2(P.x+.16*P.z,P.z*.71+sign(P.z)*.86*P.y);
    vec4 standNoise=texture2D(uNoise,slopeUV*.024);
    vec4 thicket=texture2D(uNoise,slopeUV*.152+vec2(.048)*standNoise.r);
    float plants=.7*thicket.r+.3*thicket.b;
    float outcrop=smoothstep(.66,.88,1.-N.y+.41*standNoise.b+.59*(plants-.49));
    float strata=texture2D(uNoise,vec2(P.x+.6*P.z,P.y*4.6)*.058+.041*thicket.rb).b;
    vec3 rock=mix(vec3(.058,.061,.051),vec3(.163,.136,.091),.4*standNoise.b+.6*strata);
    vec3 brush=mix(vec3(.038,.069,.026),vec3(.148,.19,.044),smoothstep(.21,.76,standNoise.r));
    brush*=.16+1.63*plants+.24*(fine.b-.5);
    vec3 hillside=mix(brush,rock,outcrop*(1.-density*.52));
    hillside*=1.-density*.541;
    hillside*=.88+.23*thicket.a;
    diffuseColor.rgb=mix(diffuseColor.rgb,hillside,smoothstep(1.9,9.,P.y));
  }
#elif defined(TURF)
  float lineFilter=min(.21,.008+.49*length(fwidth(P.xz)));
  diffuseColor.rgb=fieldColor(P.xz,lineFilter);
  diffuseColor.rgb*=.84+.19*fine.r+.17*fleck+.19*(texture2D(uNoise,P.xz*1.34).r-.5);
#else
  diffuseColor.rgb*=.62+fine.r*.42+.29*grain.r+.27*fleck;
  diffuseColor.rgb*=1.-.21*roughEdge;
  #ifdef VEHICLE
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.163,.143,.115),.18*roughEdge);
  #elif defined(PIER)
    float line=smoothstep(.565,.726,stains+.11*fleck);
    float base=1.-smoothstep(.16,.95+grain.r*.5,P.y);
    float wash=texture2D(uNoise,uvM*vec2(.28,.034)).r;
    vec3 plaster=vec3(.656,.599,.485)*(.83+fine.r*.38+fleck*.32);
    plaster*=1.-.71*base*(.72+.28*wash);
    diffuseColor.rgb=mix(plaster,vec3(.184,.146,.086)*fine.r,line*.52);
    diffuseColor.rgb*=.73+.43*wash;
  #elif defined(ENAMEL) || defined(POLISHED) || defined(OXIDE)
    diffuseColor.rgb*=.89+.13*tracks;
  #elif defined(STEEL)
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.145,.051,.023)*(.6+fine.r+.5*fleck),chips*.72);
    diffuseColor.rgb*=.62+tracks*.71;
  #else
    float leak=smoothstep(.55,.7,stains+.18*tracks);
    diffuseColor.rgb*=1.-.38*chips-.24*leak;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.128,.093,.065)*(.64+grain.r+fleck*.61),chips*.49);
  #endif
#endif
`;

const lighting=/* glsl */`
vec3 sunColor=vec3(1.,.693,.38);
vec3 eye=normalize(cameraPosition-P);
vec3 albedo=diffuseColor.rgb;
if(abs(P.x)<76.85&&P.z>=67.44&&P.z<=75.58&&P.y<=4.62&&P.y>.018){
  vec3 exterior=outgoingLight;
  float az=smoothstep(67.95,75.6,P.z);
  float projected=archLight(P);
  float spill=smoothstep(.1,.9,az+.36*max(N.z,0.));
  // Pigment, exposed brick and the walking surface already have their
  // own finish. Here only the warm reflected light of the walk is added.
  albedo*=.47+.8*fine.r+fleck*.29+grain.r*.19;
  float shadow=(.71+.29*smoothstep(0.,.35,abs(P.z-68.)))*(.63+.37*smoothstep(.22,.85,P.y));
  vec3 ambient=vec3(.305,.286,.251)*(.56+1.17*spill)+vec3(.089,.067,.043)*max(0.,-N.y);
  outgoingLight=albedo*(ambient*shadow+sunColor*4.31*projected*max(0.,dot(uSun,N)));
  float corner=min(abs(P.z-68.),abs(P.z-75.2));
  outgoingLight*=.56+.44*smoothstep(.015,.41,corner+.312*na.z);
  if(P.z<68.22){
    float bay=150./22.;
    float d=length(vec2(mod(P.x+75.+bay*.5,2.*bay)-bay,P.y-3.72));
    float cavity=1.-smoothstep(.416,.498,d);
    outgoingLight*=1.-.61*cavity*(1.-smoothstep(67.84,68.01,P.z));
    outgoingLight*=1.-.23*exp(-abs(d-.619)*25.)*(1.-smoothstep(68.,68.04,P.z));
    outgoingLight*=1.-.22*exp(-abs(d-.566)*114.);
    #ifdef JOINERY
      outgoingLight*=1.27;
    #endif
  }
  if(P.y<.25) outgoingLight+=vec3(.119,.098,.056)*projected*pow(1.-max(0.,eye.y),4.)*grain.r;
  outgoingLight=mix(outgoingLight,exterior,smoothstep(74.03,76.85,abs(P.x)));
} else if(abs(P.x)<75.02&&P.z>60.18&&P.z<67.44&&P.y<3.91&&P.y>.024){
  float bay=150./22.;
  float offset=mod(P.x+75.+bay*.5,bay*2.)-bay;
  float depth=67.5-P.z;
  // Borrowed light from the nearer of the two doors in each room.
  // Each cone widens and softens as it reaches the opposite bank.
  vec3 L=vec3(-offset,1.59-P.y,depth);
  float mouth=1.-smoothstep(.96,1.5+depth*.71,abs(offset));
  float falloff=1./(1.+.051*dot(L,L));
  float ambient=smoothstep(60.38,67.7,P.z);
  float light=mouth*falloff*(.37+.73*max(0.,dot(normalize(L),N)));
  float base=.57+.43*smoothstep(.21,.65,P.y+.34*na.y);
  outgoingLight=albedo*base*(vec3(.094,.127,.161)+ambient*vec3(.073,.082,.087)
    +light*vec3(.581,.49,.337));
  // Dust in the wall/floor junction and under the cupboards.
  float bankX=abs(mod(P.x+75.-1.5*bay+2.*bay,4.*bay)-2.*bay);
  float bankDist=length(max(vec2(0.),vec2(abs(bankX-3.591)-1.751,P.z-61.61)));
  outgoingLight*=1.-.63*exp(-5.*bankDist)*exp(-3.*max(.0,P.y-.27));
  #ifdef LOCKER
    vec3 bounced=reflect(-eye,N);
    outgoingLight+=vec3(.045,.047,.042)*pow(max(0.,dot(bounced,normalize(L))),14.)*(1.-worn);
  #endif
} else if(P.x< -114.13&&P.x> -159.8&&abs(P.z)<9.8&&P.y>=7.96&&P.y<=13.85){
  // Shared dynamic items (ball and ore) crossing the gym floor.
  outgoingLight=albedo*(vec3(.309,.251,.209)+vec3(.66,.417,.17)*max(0.,N.z*.64+N.y*.54));
  outgoingLight+=vec3(.044,.031,.018)*pow(max(dot(normalize(vec3(.42,.58,1.)),N),0.),17.);
} else if(P.x< -100.19&&P.x>=-114.18&&abs(P.z)<12.84&&P.y<13.49){
  float light=(1.-smoothstep(1.32,1.59,abs(P.z+(P.x+114.)*.36)))*(1.-smoothstep(-114.,-106.,P.x))*(1.-smoothstep(2.8,3.07,P.y));
  float borrowed=smoothstep(3.,12.68,abs(P.z))*(.58+.42*smoothstep(.01,4.,P.y));
  outgoingLight=albedo*(vec3(.103,.151,.193)+vec3(.161,.208,.243)*borrowed+sunColor*light*(1.33+N.y));
  float desk=1.-smoothstep(.32,3.41,length(P-vec3(-104.737,1.67,2.96)));
  outgoingLight+=albedo*desk*(vec3(.469,.365,.242)+vec3(.537,.429,.26)*max(0.,N.y));
  outgoingLight+=albedo*vec3(.79,.55,.314)*exp(-1.28*distance(P,vec3(-104.463,1.57,2.876)));
} else if(P.x< -78.21&&P.x> -101.79&&P.z< -25.15&&P.z> -36.78&&P.y<9.33){
  float openRoof=smoothstep(-95.,-92.72,P.x+.37*(grain.r-.5));
  float opening=max(1.-smoothstep(1.14,5.3,abs(P.z+25.4)),1.-smoothstep(1.,5.79,abs(P.z+36.6)));
  outgoingLight*=.54+.36*openRoof+.10*opening;
  outgoingLight+=albedo*vec3(.047,.065,.081)*(.64+.72*opening);
}
// Scattered sunlight under the plane trees and warm uplight from gravel.
float entry=1.-smoothstep(11.,29.,distance(P.xz,vec2(172.,17.)));
if(entry>0. && P.y<14.){
  vec2 q=P.xz-uSun.xz*P.y/uSun.y;
  q=mat2(.69,.72,-.72,.69)*q;
  q+=texture2D(uNoise,q*.034).rb*.41;
  float dapples=.49*texture2D(uNoise,q*.046).r+.34*texture2D(uNoise,q*.188).r+.17*texture2D(uNoise,q*.54).r;
  float spots=smoothstep(.475,.625,dapples);
  float incoming=.24+1.03*max(0.,dot(N,uSun));
  outgoingLight+=entry*albedo*(vec3(.185,.16,.115)+sunColor*incoming*spots*1.22*groundShade);
  #ifdef STEEL
    vec3 halfV=normalize(eye+normalize(vec3(.13,.84,.4)));
    float spec=pow(max(0.,dot(halfV,N)),24.);
    outgoingLight+=entry*(vec3(.041,.048,.051)*(.45+.6*grain.r)+vec3(.38,.303,.19)*spec);
  #endif
}
// Cool skylight on the shadow side of the heavy plant and in the yard.
if(P.x < -182. && P.x > -451. && P.z> -61. && P.z < 112.) {
  float place=smoothstep(182.,219.,-P.x)*(1.-smoothstep(417.,451.,-P.x));
  outgoingLight+=albedo*vec3(.155,.183,.221)*place*(.71+.29*max(0.,N.y));
}
#ifdef VEHICLE
  vec3 reflection=reflect(-eye,N);
  outgoingLight+=mix(vec3(.021,.03,.024),vec3(.113,.176,.232),smoothstep(.06,.58,reflection.y))*
    (.238+.762*pow(1.-max(.0,dot(N,eye)),3.));
#endif
outgoingLight+=albedo*vec3(.85,.91,1.)*lamp(P,N);
`;

export function dressSurfaces(world) {
  const done=new Set();
  const aggregate={value:aggregateMap()};
  world.scene.traverse(o=>{
    let m=o.material;
    const bevelled = !!o.geometry?.attributes.sectionHalf;
    if (bevelled && m?.isMeshStandardMaterial) m=o.material=m.clone();
    if(!m?.isMeshStandardMaterial||done.has(m)||o===world.terrain.water)return;
    done.add(m);
    const key=m.userData.finish?m.userData.finish:o===world.terrain.mesh?'EARTH':m.metalness>.1?'STEEL':'MASONRY';
    const profile=bevelled?'#define BEVELLED\n':'';
    m.customProgramCacheKey=()=> 'patina-'+key+profile;
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,shared);
      const granular=key==='SPALL'||key==='SPOIL'||key==='EARTH'||key==='TERRACE';
      if(granular)shader.uniforms.uAggregate=aggregate;
      if(key==='EARTH')shader.uniforms.uGroveMap={value:world.terrain.groveMap};
      if(key==='SPALL'){
        shader.uniforms.uFade={value:m.userData.fade};
        shader.vertexShader='attribute float fall; uniform vec2 uFade;\n'+shader.vertexShader
          .replace('#include <begin_vertex>',`
            #include <begin_vertex>
            transformed.y-=fall*smoothstep(uFade.x,uFade.y,distance(position,cameraPosition));
          `);
      }
      const section=bevelled?'varying vec3 vSection,vHalf;\n':'';
      const vertex=bevelled?'attribute vec3 sectionPoint,sectionHalf;\n':'';
      shader.vertexShader=vertex+section+'varying vec3 vMetres;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        ${bevelled?'vSection=sectionPoint;vHalf=sectionHalf;':''}
        vMetres=(modelMatrix*
        #ifdef USE_INSTANCING
          instanceMatrix*
        #endif
        vec4(transformed,1.)).xyz;`);
      shader.fragmentShader=profile+section+'#define '+key+'\nvarying vec3 vMetres;\n'+lightingGLSL+reliefGLSL+(granular?stoneFields:'')+
        (key==='EARTH'?'uniform sampler2D uFenceShade,uYardMap,uGroveMap,uOreFoot;\n':key==='TURF'?pitchGLSL:key==='TERRACE'?'uniform sampler2D uStepDust;\n':'')+shader.fragmentShader
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+patina+finishGLSL)
        .replace('#include <opaque_fragment>',lighting+highlightsGLSL+'\n#include <opaque_fragment>');
    };
  });
}
