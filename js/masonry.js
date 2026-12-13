// Material families for the masonry and the floors. All pattern sizes
// use metres, so a reveal and a 150 m wall have the same mortar courses.
import * as THREE from 'three';
import { mulberry32 } from './util.js';

export function lime(){
  const material=new THREE.MeshStandardMaterial({roughness:.965,side:THREE.DoubleSide});
  material.userData.finish='LIME_RENDER';
  return material;
}
export function paving(){
  const material=new THREE.MeshStandardMaterial({roughness:.94,side:THREE.DoubleSide});
  material.userData.finish='PAVING';
  return material;
}

export const buildingLayers=/* glsl */`
#elif defined(LIME_RENDER)
  // Weathering follows the use of each room. The exposed gallery, ruined
  // annex, occupied sports hall and gate lodge have different water lines.
  bool arcade=abs(P.x)<76.&&P.z>59.;
  bool annex=P.x>-102.2&&P.x< -77.7&&P.z< -24.71;
  bool hut=P.x>136.;
  bool inside=annex&&P.x> -101.704&&P.x< -78.29&&P.z> -36.7&&P.z< -25.3;
  bool foyer=!arcade&&!hut&&!annex&&P.x< -100.16&&abs(P.z)<12.82;
  float v=P.y-(arcade?.22:annex?.12:foyer&&P.y>7.98?8.:.12);
  vec2 faceUV=vec2(na.z>.53?P.x:P.z,v);
  vec2 post=vec2(P.x+97.,abs(P.z)-2.6);
  bool pillar=length(post)<.429&&v<3.66;
  if(pillar)faceUV.x=.37*atan(post.y,post.x);
  if(na.y>.55)faceUV=P.xz;
  vec2 macroUV=faceUV*vec2(.0184,.0236)+.012*(grain.rb-.5);
  vec4 weather=texture2D(uNoise,macroUV);
  vec4 pit=texture2D(uRelief,faceUV*.711+grain.rb*.004);
  vec4 vein=texture2D(uNoise,faceUV*vec2(.21,.027)+vec2(.006*grain.r,0.));
  vec4 peel=texture2D(uNoise,faceUV*.122+vec2(.037)*weather.r);
  float fadeDist=1.-smoothstep(7.,37.,rangeToEye);
  float corner=1.-smoothstep(.002,.158,abs(sectionEdge));
  float rise=.28+.69*weather.a+.24*peel.r+.128*vein.r;
  float toe=1.-smoothstep(-.04,rise,max(0.,v)+.13*(fine.b-.5));
  float wet=1.-smoothstep(-.06,.224+.214*weather.b,max(0.,v)+.057*(fine.r-.5));
  float sill=0.;
  if(arcade){
    float a=abs(mod(P.x+75.,150./22.)-75./22.);
    float ribbon=abs(a-.78);
    sill=exp(-ribbon*9.4)*(1.-smoothstep(.26,1.15,v));
    sill+=.63*exp(-abs(a-.54)*6.4)*smoothstep(2.19,3.32,v);
    sill+=.65*smoothstep(3.16,4.47,v)*smoothstep(.35,.69,weather.r);
  }else if(annex){
    float along=na.z>.65?P.x+102.:P.z+37.;
    float modulo=na.z>.65?3.:4.;
    float sillEnd=abs(mod(along,modulo)-modulo*.5);
    sill=exp(-abs(sillEnd-.969)*6.9)*(1.-smoothstep(.06,1.57,mod(3.86-v,3.0)));
  }else if(hut){
    sill=exp(-abs(abs(P.x-176.5)-1.19)*5.)*(1.-smoothstep(.53,1.48,v));
  }else{
    float a=abs(mod(P.z+13.,3.25)-1.625);
    sill=exp(-abs(a-1.264)*7.)*(1.-smoothstep(.0,1.96,abs(4.96-v)));
  }
  float runoff=smoothstep(.28,.73,vein.r*.67+vein.b*.33)*(.46+.54*weather.a);
  float line=texture2D(uRelief,faceUV*.19+weather.rb*.034).b;
  float fissure=line*smoothstep(.41,.66,.5*weather.b+.5*peel.r)+.6*damage.b*smoothstep(.56,.76,weather.a);
  float erosion=weather.r*.274+weather.b*.135+peel.r*.262+fine.r*.114+micro.r*.063+vein.r*.152;
  erosion+=.057*min(1.,sill)+.092*toe+.05*corner+.058*fissure;
  float roll=arcade?.614:inside?.554:annex?.602:hut?.631:.714;
  if(pillar)roll+=.043;
  float edgeAA=.014+.034*(1.-fadeDist);
  float flake=smoothstep(roll-edgeAA,roll+edgeAA,erosion);
  float crumb=smoothstep(roll-.031-edgeAA,roll-.020+edgeAA,erosion)-flake;
  vec3 substrate=mix(vec3(.193,.156,.109),vec3(.344,.308,.232),peel.r);
  vec3 finish=arcade?vec3(.662,.532,.335):annex?vec3(.543,.492,.391):vec3(.65,.595,.486);
  vec3 skirt=arcade?vec3(.095,.242,.274):hut?vec3(.204,.249,.175):vec3(.119,.263,.242);
  if(foyer)finish=vec3(.145,.315,.372);
  if(inside)finish=vec3(.233,.416,.395);
  float band=arcade?1.087:inside?1.47:hut?.61:foyer?1.21:.32;
  if(foyer)band=1.25;
  float painted=(1.-smoothstep(band-.012,band+.012,v+.011*(fine.b-.5)))*(1.-step(.58,na.y));
  float remnant=1.-smoothstep(roll-.126,roll+.043,erosion+.18*(peel.a-.5));
  finish=mix(finish,skirt,painted*(.32+.61*remnant));
  finish=mix(finish,substrate,flake*(inside?.91:.76));
  float ironBleed=pow(max(0.,vein.b-.46)*1.74,2.)*min(1.,sill*1.77);
  finish=mix(finish,vec3(.179,.078,.031),ironBleed*.68);
  finish*=.93+.13*grain.r+.081*pit.g-.21*runoff-.19*wet;
  // Only stripped areas show stretcher bond. Each brick has a different
  // hue and a slightly broken joint, with a narrow pale lime edge.
  vec2 bond=faceUV+vec2(.006,.004)*(fine.rb-.5)+.0022*pit.rg;
  vec2 unit=bond/vec2(.277,.093);
  unit.x+=mod(floor(unit.y),2.)*.5;
  vec2 lineDist=abs(fract(unit+.5)-.5)*vec2(.277,.093);
  float mortarWidth=min(lineDist.x,lineDist.y)+.003*(pit.g-.52);
  float jointAA=min(.011,.5*length(fwidth(faceUV)));
  float mortar=1.-smoothstep(.0041-jointAA,.0064+jointAA,mortarWidth);
  float faceTone=speckle(floor(unit));
  vec3 brick=mix(vec3(.174,.089,.049),vec3(.327,.224,.131),faceTone);
  brick=mix(brick,vec3(.379,.34,.276),smoothstep(.25,.68,peel.r)*.52);
  brick=mix(brick,vec3(.125,.113,.092),mortar*.92)*(.72+.52*pit.g);
  float freeBrick=inside?.081:annex?.118:arcade?.181:hut?.218:.239;
  float exposed=smoothstep(roll+freeBrick-.018,roll+freeBrick+.012,erosion);
  exposed*=pillar?0.:(1.-step(.5,na.y));
  finish=mix(finish,brick,exposed);
  float limeDust=1.-smoothstep(.0,.053,abs(rise*.65-v+.22*(peel.r-.5)));
  finish+=vec3(.109,.101,.083)*(crumb+.4*limeDust);
  finish*=1.-.38*fissure-.28*wet;
  finish=mix(finish,vec3(.055,.071,.029)*(.77+pit.r),wet*smoothstep(.38,.71,weather.b)*.54);
  if(na.y>.58&&v>3.16){
    float planks=joinLines(vec2((P.x+75.)/.727,P.z/2.17),.006);
    finish=mix(vec3(.452,.396,.313),substrate,flake)*(.82+.24*peel.r-.278*planks-.41*fissure);
  }
  diffuseColor.rgb=finish*(.88+.238*micro.g+.059*fine.r);
  reliefHeight=.0008*pit.r+.00036*micro.r-.0038*flake-.0028*exposed*(1.+mortar)-.0022*fissure+.0012*crumb;
  roughnessFactor=.966;
#elif defined(PAVING)
  vec2 q=P.xz;
  bool annex=P.x> -102.2&&P.x< -77.7&&P.z< -24.71;
  bool arcade=abs(P.x)<77.64&&P.z>55.4;
  bool outdoor=P.x> -100.01&&!annex&&!arcade;
  bool stairs=P.x< -100.01&&P.y>.265&&!annex&&!arcade&&P.y<7.95;
  if(na.y<.62)q=uvM;
  vec2 bay=arcade?vec2(150./44.,1.897):annex?vec2(2.76,2.009):outdoor?vec2(1.87,.93):vec2(.48);
  vec2 pivot=arcade?vec2(-75.,68.):annex?vec2(-102.,-37.):vec2(-100.,0.);
  vec4 concrete=texture2D(uRelief,q*.773+grain.rb*.0042);
  vec4 pore=texture2D(uNoise,q*2.163);
  vec4 patchiness=texture2D(uNoise,q*.044);
  vec2 grid=(q-pivot+(fine.rb-.5)*.008+(pore.ra-.5)*.001)/bay;
  vec2 cuts=abs(fract(grid+.5)-.5)*bay;
  float aa=min(.051,.63*length(fwidth(q))+.0007);
  float d=min(cuts.x,cuts.y);
  float grout=1.-smoothstep(.0027-aa,.0057+aa,d);
  float lip=1.-smoothstep(.004,.026+.017*fine.r,d);
  float tone=speckle(floor(grid));
  float stain=texture2D(uNoise,(q-pivot)*.032).b;
  float age=mix(grain.a,.46*stain+.54*fine.r,.52);
  float fissure=texture2D(uRelief,q*.196+.018*patchiness.rb).b;
  float split=max(fissure*smoothstep(.34,.57,age),damage.b*smoothstep(.51,.746,grain.a+.132*lip));
  float floorChips=smoothstep(.64,.79,concrete.r*.72+.28*pore.b+.17*lip+.114*split);
  float edge=1.5;
  if(arcade){
    float column=abs(mod(P.x+75.+75./22.,150./22.)-75./22.);
    float baseWall=min(abs(P.z-68.),abs(P.z-75.34));
    edge=min(baseWall,length(max(vec2(0.),vec2(column-.42,baseWall-.71))));
    if(P.z<67.64)edge=min(abs(P.z-60.81),abs(P.z-67.55));
    edge=min(edge,length(max(vec2(0.),vec2(abs(mod(P.x+7.5,15.)-7.5)-.19,abs(P.z-69.2)-1.22))));
  }else if(annex){
    edge=min(min(abs(P.x+101.6),abs(P.x+78.4)),min(abs(P.z+36.6),abs(P.z+25.4)));
  }else{
    edge=min(abs(abs(P.z)-12.79),abs(P.x+100.));
    if(outdoor)edge=min(edge,abs(length(vec2(P.x+97.,abs(P.z)-2.6))-.385));
  }
  float traffic=arcade?1.-smoothstep(.45,2.77,abs(P.z-71.83)+.38*(grain.r-.5)):1.-smoothstep(.65,2.3,abs(P.z));
  float foot=1.-smoothstep(.01,.41+stain*.57,edge+.09*(fine.r-.5));
  float residue=clamp(.72*foot+.28*age+.21*grain.b-.17*traffic,0.,1.);
  float repair=smoothstep(.53,.61,age+.143*(tone-.5));
  vec3 floorBase=arcade?vec3(.336,.315,.281):annex?vec3(.251,.224,.177):
    outdoor?vec3(.273,.248,.212):vec3(.388,.346,.284);
  vec3 concreteColor=mix(floorBase,vec3(.215,.209,.187),repair*.66);
  concreteColor*=.806+.172*tone+.151*grain.r+.089*traffic;
  concreteColor*=.52+.56*concrete.g+.23*micro.r+.15*pore.g;
  concreteColor=mix(concreteColor,vec3(.141,.114,.085)*(.71+.49*micro.g),residue*.684);
  concreteColor*=max(.124,1.-.44*grout-.137*lip-.41*split-.31*floorChips);
  concreteColor*=.514+.486*smoothstep(.0,.318,edge);
  if(!arcade&&!annex&&!outdoor){
    // Terrazzo in the working lobby has fine light and dark inclusions.
    float bright=smoothstep(.67,.84,concrete.g+.12*micro.g);
    concreteColor+=vec3(.122,.111,.082)*bright;
    if(abs(P.z)>11.97||abs(P.x+113.04)<.324)concreteColor*=vec3(.48,.596,.569);
    if(stairs)concreteColor*=.86+.16*stain;
  }
  if((!arcade&&!annex&&(stairs||N.y<.94))||N.y<-.51){
    vec3 slab=mix(vec3(.148,.134,.124),vec3(.351,.316,.282),age);
    concreteColor=slab*(.68+.5*concrete.g+.153*micro.r-.49*split);
    grout=0.;
  }
  if(arcade&&abs(P.x)>74.1){
    float trail=smoothstep(74.34,77.76,abs(P.x)+.259*(grain.b-.5));
    float dust=smoothstep(.358,.681,.52*concrete.r+.48*fine.b+.127*lip);
    concreteColor=mix(concreteColor,vec3(.14,.108,.081)*(.56+concrete.g),trail*(.26+.51*dust));
  }
  diffuseColor.rgb=concreteColor;
  reliefHeight=.00096*concrete.r+.00019*micro.g-.0016*grout-.0014*floorChips-.0019*split;
  roughnessFactor=.96-.12*traffic;
`;
// The plaster which comes off the wall collects at the base and in
// re-entrant corners. Leave the centre of the walking line swept clean.
export function fallenRender(group,small){
  const rng=mulberry32(182302),p=[],col=[],ix=[];
  function flake(x,z,y,size){
    const start=p.length/3;
    const hue=new THREE.Color(rng()<.13?0x648084:rng()<.47?0xaca28f:0xd6cbbb);
    const angle=rng()*6.28,edge=.036+.11*rng();
    p.push(x,y+.001+edge*size,z);col.push(hue.r,hue.g,hue.b);
    for(let i=0;i<5;i++){
      const a=angle+i*1.25664,r=size*(.49+.6*rng());
      p.push(x+r*Math.cos(a),y+.0015+.083*rng()*size,z+r*Math.sin(a)*.73);
      const l=.51+.49*rng();
      col.push(l*hue.r,l*hue.g,l*hue.b);ix.push(start,start+1+(i+1)%5,start+1+i);
    }
  }
  const groups=small?76:158;
  for(let i=0;i<groups;i++){
    const x=rng()*148-74,k=rng()<.65;
    const pier=Math.round((x+75)*22/150)*150/22-75;
    const z=k?68.074:74.887;
    for(let j=0;j<16;j++){
      const u=(k?x:pier)+(rng()-.5)*.9;
      const v=z+(k?1:-1)*(.021+rng()**2*(k?.75:1.01));
      if(Math.abs(u)<74.85)flake(u,v,.221,.008+.056*rng()**2);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  geometry.setIndex(ix);geometry.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({roughness:.99,vertexColors:true,side:THREE.DoubleSide});
  mat.userData.finish='FLECKS';
  const fragments=new THREE.Mesh(geometry,mat);fragments.receiveShadow=true;
  fragments.name='plaster at the edges';group.add(fragments);
}
