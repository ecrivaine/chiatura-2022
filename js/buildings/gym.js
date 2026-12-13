// West-facing end of the 2F court, as in 20220730_171639 / 171644.
// Wood takes diffuse light from the two tiers of windows. There is no
// mirrored image of the windows in the floor finish.
import * as THREE from 'three';
import { goals, hall } from '../hoops.js';
import { mulberry32 } from '../util.js';
import { HALL_Y } from '../config.js';
import { BoxBatch, CylBatch } from '../helpers.js';
import { shared, lightingGLSL } from '../daylight.js';
import { reliefGLSL } from '../relief.js';

// Short arcs left by shoes, dragged equipment and rubbed paint.
// Work in court metres to keep these marks the same width in both axes.
function scuffField(small){
  const rng=mulberry32(171644);
  const can=document.createElement('canvas');
  const side=small?1024:2048;
  can.width=side;can.height=side/2;
  const c=can.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,side,side/2);
  c.translate(side*.5,side*.25);c.scale(side/36,-side/36);
  c.lineCap='round';
  for(let j=0;j<1640;j++){
    const x=(rng()-.5)*31.9,z=(rng()-.5)*16.1;
    if(Math.abs(z)>3.45&&rng()<.68)continue;
    const a=rng()*Math.PI*2,w=.01+.038*rng();
    c.save();c.translate(x,z);c.rotate(a);
    c.strokeStyle=rng()>.33?'rgba(245,0,0,'+(.17+.61*rng())+')':'rgba(0,226,0,.57)';
    c.lineWidth=w;
    if(j%4===0){
      c.beginPath();c.arc(0,0,.035+.101*rng(),0,.57+rng()*1.66);c.stroke();
    }else{
      const l=.037+rng()**2*.297;
      for(let i=0;i<(j%7===0?3:1);i++){
        c.beginPath();c.moveTo(0,i*.032);c.quadraticCurveTo(l*.59,.012+i*.032,l,i*.032);c.stroke();
      }
    }
    c.restore();
  }
  const map=new THREE.CanvasTexture(can);
  map.anisotropy=4;
  return map;
}

const vertexShader=/* glsl */`
varying vec3 vP, vN;
void main(){
  mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
    m*=instanceMatrix;
  #endif
  vec4 p=m*vec4(position,1.);
  vP=p.xyz;
  vN=normalize(mat3(m)*normal);
  gl_Position=projectionMatrix*viewMatrix*p;
}`;

const light=/* glsl */`
// The clerestory and the lower bank project separate bright strips. Side
// rail and grille shadows broaden with distance from the glass.
float courtLight(vec3 p){
  float d=9.51-p.z;
  vec2 a=p.xy+vec2(-.31,.55)*d;
  float x=mod(a.x+159.5,5.)-2.5;
  float edge=.015+.0038*d;
  float side=1.-smoothstep(1.83-edge,1.83+edge,abs(x));
  float low=1.-smoothstep(.985-edge,.985+edge,abs(a.y-1.595));
  float high=1.-smoothstep(.176-edge,.176+edge,abs(a.y-5.222));
  float bars=abs(mod(x+.306667,.613334)-.306667);
  float crossbar=abs(a.y-1.595);
  float corners=1.-smoothstep(1.64,1.88,abs(x));
  float grid=mix(.115,1.,smoothstep(.014,.034+edge,bars));
  grid*=mix(.18,1.,smoothstep(.019,.054+edge,crossbar));
  float narrow=abs(mod(x+.15333,.306667)-.15333);
  vec2 blade=vec2(abs(mod(x+.215,.43)-.215),mod(a.y-.61,.985));
  float scroll=abs(length(vec2(blade.x-.216,blade.y-.561))-.216);
  grid*=1.-.59*(1.-smoothstep(.006,.024+.44*edge,scroll))*low*step(.56,blade.y);
  grid*=1.-.31*(1.-smoothstep(.01,.021+.4*edge,blade.x))*low;
  grid*=1.-.33*(1.-smoothstep(.008,.029+edge,narrow))*low;
  float narrowBeam=high*(.274+.726*side)*(.47+.53*grid);
  float behind=texture2D(uNoise,a.xy*vec2(.22,.27)+vec2(.005*uClock,.0)).r;
  float sunlit=low*side*grid*(.9+.1*corners)*(.79+.27*behind)+narrowBeam*.89;
  return sunlit*smoothstep(-153.9,-153.5,a.x);
}
`;

const wood=/* glsl */`
// Two offset layers of the valley's actual twig atlas. Parallax depends on
// the ray through the glass rather than on a fixed picture on the window.
uniform sampler2D uHallFoliage;
uniform sampler2D uScuffs;
vec4 garden(vec2 q,float seed){
  vec2 cell=floor(q);
  float r=speckle(cell+seed);
  float tile=floor(r*6.);
  vec2 uv=fract(q);
  if(r>.5)uv.x=1.-uv.x;
  vec2 xy=vec2(mod(tile,4.),3.-floor(tile*.25))+.014+.972*uv;
  return textureGrad(uHallFoliage,xy*.25,dFdx(q)*.243,dFdy(q)*.243);
}
vec3 courtGlass(vec3 p,vec3 eye,vec4 dirt,vec4 fine){
  vec2 ray=eye.xy/max(.184,abs(eye.z));
  float sunSide=step(0.,p.z);
  float x=mod(p.x+159.5,5.)-2.5;
  float tall=step(3.,p.y);
  float y=mix(p.y-.61,p.y-4.932,tall);
  vec2 square=vec2((x+1.84)/.61333,y/mix(.985,.58,tall));
  float id=speckle(floor(square)+floor((p.x+159.5)/5.)*14.);
  float distort=.008*(dirt.r-.5)+.005*sin(p.x*98.)+.002*(fine.g-.5);
  vec2 q=p.xy-ray*.77+vec2(distort,distort*.51);
  vec2 farQ=p.xy-ray*2.32;
  vec4 branch=garden(q*vec2(.48,.53),12.);
  vec4 outer=garden((q-ray*.56)*vec2(.55,.391)+.37,3.);
  float trees=texture2D(uNoise,farQ*.037).r;
  float leaf=texture2D(uNoise,farQ*.181).b;
  float opening=smoothstep(.32,.89,.62*trees+.19*leaf+.29*tall+.07);
  vec3 greens=mix(vec3(.018,.033,.016),vec3(.195,.301,.097),trees+.14*leaf);
  vec3 c=mix(greens,vec3(.65,.83,1.),opening);
  c=mix(c,outer.rgb*vec3(1.1,.8,.96),outer.a*.71);
  c=mix(c,branch.rgb*vec3(1.7,1.19,1.28),branch.a*.86);
  vec2 edge=min(fract(square),1.-fract(square));
  float putty=1.-smoothstep(.015,.059,min(edge.x,edge.y));
  float fog=.161+.344*id+.136*dirt.b+.09*putty;
  float bead=texture2D(uNoise,p.xy*vec2(.75,.038)).r;
  float stain=.77+.19*dirt.r+.098*bead+.051*fine.g;
  vec3 sky=vec3(.327,.396,.421)*(.79+.28*id+.071*tall);
  vec3 pane=mix(c,sky,fog*.84)*stain;
  // Narrow open light on the left and under the shaded window on the right.
  float gap=1.-smoothstep(.14,.16,abs(x-.29));
  gap*=(1.-tall)*step(y,.977);
  gap*=sunSide*(1.-step(1.82,abs(p.x+137.)))+(1.-sunSide)*(1.-step(1.84,abs(p.x+142.)));
  float highLight=smoothstep(1.72,2.68,p.y)*(1.-tall);
  pane=mix(pane,pane*vec3(1.47,1.32,1.17)+vec3(.466,.387,.244)*(.52+opening+.51*highLight+.16*id),sunSide);
  pane=mix(pane,c*vec3(.94,.98,.67)*1.18,gap);
  pane*=.87+.13*smoothstep(.015,.094,min(edge.x,edge.y));
  return pane;
}

vec3 courtFloor(vec3 p,vec3 eye){
  // Long narrow staves with staggered butt joints. One constant tint per
  // board and a second, finer layer for open pores in the grain.
  float row=floor((p.z+.033)/.084);
  float offset=2.4*speckle(vec2(row,31.));
  vec2 grid=vec2((p.x+offset)/2.4,(p.z+.033)/.084);
  vec2 id=floor(grid);
  float tone=speckle(id);
  vec2 w=p.xz+vec2(tone*11.,.018*tone);
  vec4 flow=texture2D(uNoise,w*vec2(.17,.63));
  vec4 lines=texture2D(uNoise,w*vec2(.225,5.8)+vec2(.04*tone,flow.r*.19));
  vec4 pores=texture2D(uNoise,w*vec2(.86,3.96));
  float groove=joinLines(vec2(grid.y, .5),.013);
  float end=joinLines(vec2(grid.x,.5),.00056);
  float fibre=(lines.r-.5)*.102+(pores.r-.5)*.11+(flow.r-.5)*.055;
  float wear=texture2D(uNoise,p.xz*.029).r;
  float score=texture2D(uRelief,w*vec2(.19,.83)).b;
  float joint=max(groove,end);
  float relief=1.-joint*.36-score*.092;
  float pin=speckle(vec2(row,5.));
  float knot=length(vec2((fract(grid.x)-.42-.31*pin)*15.,(fract(grid.y)-.5)*1.81));
  fibre-=.11*(1.-smoothstep(.08,.66,knot))*smoothstep(.72,.99,pin);
  float scuffs=texture2D(uRelief,p.xz*vec2(.62,.91)+lines.rb*.005).b;
  float compact=1.-smoothstep(.6,3.38,abs(p.z));
  vec2 marks=texture2D(uScuffs,(p.xz+vec2(155.,9.))/vec2(36.,18.)).rg;
  float tint=1.+fibre*1.61+(tone-.5)*.16+(wear-.5)*.16;
  vec3 floorColor=vec3(.292,.16,.078)*tint;
  vec2 a=abs(vec2(p.x+137.,p.z));
  float d=length(a),penalty=length(vec2(a.x-8.21,a.y));
  float radius=abs(d-1.82),edge=abs(a.y-7.52);
  float keyShape=abs(a.y-(1.84+.19*(a.x-8.21)));
  float border=min(abs(a.x-14.),edge);
  float arc=abs(length(vec2(a.x-12.5,a.y))-6.68);
  float line=min(radius,a.x);
  if(a.x<14.04&&a.y<7.56){
    line=min(line,border);
    if(a.x<8.20)line=min(line,abs(penalty-1.81));
    if(a.x>=8.21)line=min(line,keyShape);
    if(a.y<1.84)line=min(line,abs(a.x-8.21));
    line=min(line,a.x<11.02?arc:abs(a.y-6.51));
  }
  float maroon=max(1.-smoothstep(1.80,1.84,d),
     step(8.21,a.x)*step(a.x,14.)*step(a.y,1.84+.19*(a.x-8.21)));
  floorColor=mix(floorColor,vec3(.099,.046,.047)*tint,maroon);
  float aa=max(.003,fwidth(line)*.7);
  float stripe=(1.-smoothstep(.019-aa,.019+aa,line))*(.239+.276*pores.r)*step(a.y,7.56)*(1.-.74*marks.r);
  floorColor=mix(floorColor,vec3(.55,.445,.312),stripe);
  float surround=smoothstep(7.53,7.59,a.y);
  floorColor=mix(floorColor,vec3(.043,.048,.066),surround*.93);
  float sun=courtLight(p+vec3(.005*flow.r, .004*lines.r, 0.));
  float worn=(scuffs*.36+smoothstep(.73,.88,pores.r)*.18)*compact;
  floorColor=mix(floorColor,vec3(.34,.202,.09),worn+maroon*.088*lines.r);
  floorColor*=1.-marks.r*.39+marks.g*.22;
  float edgeShade=1.-.24*pow(smoothstep(3.4,9.5,abs(p.z)),2.);
  float corner=1.-.13*(1.-smoothstep(.0,5.,p.x+153.3));
  float scuff=smoothstep(.7,.87,lines.r*.56+pores.r*.44);
  float fade=1.-.16*smoothstep(3.,9.4,abs(p.z))+.036*smoothstep(0.,6.,p.z);
  float wall=min(9.6-a.y,p.x+153.3);
  float ao=(.44+.56*smoothstep(.01,.86,wall))*edgeShade*corner;
  if(p.z< -7.8){
    vec2 desk=max(vec2(0.),abs(p.xz-vec2(-143.76,-9.04))-vec2(1.,.39));
    ao*=1.-.77*exp(-6.3*length(desk));
    ao*=1.-.36*(1.-smoothstep(0.,.67,abs(p.z+9.18)))*step(min(abs(p.x+148.9),abs(p.x+139.8)),1.86);
  }
  float bh=max(0.,uBall.y-${HALL_Y.toFixed(1)}-.122);
  vec2 delta=p.xz-uBall.xz;
  float contact=exp(-dot(delta,delta)/(.011+bh*.135));
  vec2 pen=(delta-vec2(.044,-.078))/(.151+bh*.41);
  float ballShade=exp(-dot(pen,pen)*.62);
  ao*=1.-(.68*contact+.23*ballShade)/(1.+bh*3.);
  sun*=1.-.66*ballShade/(1.+bh);
  vec3 ambient=floorColor*vec3(1.05,1.035,1.)*fade*ao;
  float glow=exp(-max(0.,a.y-.135)*7.)*smoothstep(-153.3,-151.9,p.x);
  vec3 direct=vec3(1.09,.654,.233)*sun*mix(1.,.33,maroon);
  direct+=vec3(.092,.05,.017)*glow;
  // Broad, low-contrast sheen only in the light. It follows the wood,
  // with the most rubbed varnish around the painted centre circle.
  float grazing=pow(1.-clamp(eye.y,0.,1.),4.);
  vec3 sheen=vec3(.013,.009,.005)*grazing*(.24+.65*wear);
  sheen+=sun*grazing*vec3(.237,.14,.051)*(.22+lines.r*.75)*(.54+pores.r*.85);
  sheen*=1.-.61*marks.r;
  return (ambient+direct*(.934+.082*lines.r)+sheen*ao)*relief*(1.-.147*scuff)+floorColor*lamp(vP,vec3(0.,1.,0.))*.3;
}
`;

const fragmentShader=/* glsl */`
${lightingGLSL}
${reliefGLSL}
${light}
uniform vec3 uBase;
uniform int uKind;
uniform vec3 uBall;
varying vec3 vP,vN;
${wood}
void main(){
  vec3 p=vP-vec3(0.,${HALL_Y.toFixed(1)},0.);
  vec3 N=normalize(vN),eye=normalize(cameraPosition-vP);
  if(dot(eye,N)<0.)N=-N;
  if(uKind==1){gl_FragColor=vec4(courtFloor(p,eye),1.);return;}
  vec2 uv=abs(N.y)>.65?p.xz:(abs(N.x)>.65?p.zy:p.xy);
  vec4 dirt=texture2D(uNoise,uv*.154);
  vec4 small=texture2D(uNoise,uv*.84);
  float imperfection=texture2D(uRelief,uv*.132+.018*dirt.rb).b*
    smoothstep(.38,.76,.57*dirt.a+.43*small.r);
  float end=abs(p.x+153.3);
  float wall=abs(9.6-abs(p.z));
  float warm=smoothstep(-5.,9.5,p.z);
  vec3 paint=uBase;
  // Glass is deliberately asymmetric: shaded trees on the right, sun on
  // the left. Soft branch silhouettes appear behind the patterned steel.
  if(uKind==3){
    gl_FragColor=vec4(courtGlass(p,eye,dirt,small),1.);
    return;
  }
  float ao=.64+.36*smoothstep(.01,.83,min(end+.33*abs(N.x),wall+.32*abs(N.z)));
  ao*=.59+.41*smoothstep(.0,.49,p.y);
  vec3 under=vec3(.42,.415,.443)+warm*vec3(.15,.08,.024);
  vec3 col;
  if(uKind==2){
    float lower=1.-smoothstep(.46,2.7,p.y);
    float chip=smoothstep(.62,.785,dirt.r*.56+small.r*.32+.13*dirt.g+.062*lower);
    float flakes=chip*max(.035,1.-smoothstep(.13,.38,abs(p.y-.41)))*(1.-smoothstep(.01,.24,wall));
    float foot=1.-smoothstep(.1,.32+.16*dirt.b,p.y);
    float knock=smoothstep(.69,.784,.46*dirt.r+.25*small.b+.29*dirt.g);
    float rub=(.72+.28*small.r)*(1.-smoothstep(.04,.22,abs(p.y-.82+.22*dirt.r)));
    paint*=1.-foot*(.061+.087*dirt.r)-.12*knock*rub;
    paint=mix(paint,vec3(.62,.48,.309),flakes);
    if(p.z< -9.36){
      float nearBench=1.-smoothstep(1.36,2.1,min(abs(p.x+148.91),abs(p.x+139.95)));
      float scars=smoothstep(.549,.618,dirt.b*.37+.32*small.b+.14*small.r+.17*dirt.g);
      paint=mix(paint,vec3(.837,.779,.661),nearBench*scars*(1.-smoothstep(.051,.173,abs(p.y-.411))));
    }
    float leak=1.-smoothstep(.0,.75,p.y);
    paint*=.94+.094*dirt.r+.036*small.g-.28*imperfection-.19*leak;
    col=paint*(vec3(.467,.384,.352)+warm*vec3(.126,.062,.014))*ao;
    float skirt=1.-smoothstep(.0,.84,abs(p.y-3.22));
    col*=1.-.32*skirt-.084*(1.-smoothstep(.0,.96,7.19-p.y));
    col*=1.-.23*(1.-smoothstep(.0,1.44,end))*(1.-smoothstep(.19,1.64,wall));
    col+=vec3(.065,.046,.038)*smoothstep(2.45,5.,p.y);
    col+=vec3(.048,.036,.022)*warm*smoothstep(2.2,3.36,p.y);
    float shaft=exp(-.58*wall)*smoothstep(.5,1.6,p.y)*(1.-smoothstep(2.7,3.3,p.y));
    col+=vec3(.13,.067,.023)*warm*shaft;
    col*=1.-.17*exp(-end*.55)*smoothstep(5.,9.,abs(p.z));
    col*=.82+.18*smoothstep(.0,.97,p.x+153.3+abs(N.x)*2.);
  }else if(uKind==4){
    float recess=smoothstep(.0,1.31,min(7.2-abs(p.z),min(end-2.,min(-116.-p.x,.78*(end-2.)+.62*(4.35-abs(p.z))))));
    float centre=smoothstep(.06,.95,recess);
    col=vec3(.362,.221,.117)*(.54+.55*centre+.089*dirt.r);
    col*=1.-.153*imperfection-.085*smoothstep(.64,.72,dirt.r);
    col+=vec3(.054,.033,.011)*warm;
    col*=1.-.76*exp(-abs(p.y-7.13)*7.)*(1.-recess);
  }else{
    float diffuse=max(0.,dot(normalize(vec3(-.3,.64,1.)),N));
    float light=courtLight(p)*diffuse;
    col=paint*(under+vec3(1.12,.78,.39)*light);
    if(uKind==8){
      vec4 timber=texture2D(uNoise,uv*vec2(.46,.126));
      float joint=abs(fract(p.x*11.42)-.5);
      col*=.61+.48*timber.r+.27*small.r+.21*texture2D(uNoise,uv*vec2(3.4,.128)).r;
      col*=1.-.29*(1.-smoothstep(.005,.041,joint))*abs(N.z);
      col=mix(col,vec3(.203,.132,.076),smoothstep(.68,.771,small.r*.66+timber.r*.34)*(1.-smoothstep(0.,.38,p.y)));
    }
    col*=.93+.107*dirt.r+.052*(small.g-.5);
    if(uKind==5){
      float loss=smoothstep(.716,.82,.46*dirt.r+.34*small.b+.2*small.g+.07*(1.-smoothstep(.0,1.,p.y)));
      col=mix(col,vec3(.112,.068,.039)*(.67+small.r),.67*loss);
      col*=.8+.25*small.r;
      col+=vec3(.126,.108,.072)*pow(max(0.,dot(reflect(-eye,N),normalize(vec3(.24,.53,1.)))),25.);
    }
    if(uKind==6)col+=vec3(.16,.103,.041)*warm;
    if(uKind==7){
      col=mix(col,vec3(.096,.073,.057),smoothstep(.52,.79,dirt.r)*.58);
      col+=vec3(.061,.051,.038)*smoothstep(.23,.87,small.r);
      float local=abs(p.y-3.42);
      float runoff=texture2D(uNoise,p.zy*vec2(1.06,.113)).r;
      float corner=1.-smoothstep(.0,.099,min(abs(local-.52),abs(abs(p.z)-.896)));
      col*=.83+.29*runoff-.28*corner;
      col+=vec3(.127,.112,.077)*pow(1.-max(0.,dot(N,eye)),3.);
      col*=1.-.21*exp(-abs(abs(p.z)-.28)*11.)*exp(-abs(p.y-3.096)*5.);
    }
    col*=1.-.39*exp(-wall*1.9)*smoothstep(2.75,3.67,p.y);
    col*=.85+.15*ao;
  }
  col+=paint*lamp(vP,N)*.38;
  gl_FragColor=vec4(col,1.);
}`;

export function buildGym(world, shell, wing) {
  const {phys}=world;
  const g=world.hallGroup=new THREE.Group();
  g.name='upper hall';
  shell.add(g);
  const F=HALL_Y;
  const ball={value:new THREE.Vector3(0,0,0)};
  const scuffs={value:scuffField(world.quality.lowPower)};
  const foliage=world.hallFoliage={value:null};
  world.updaters.push(()=>{if(world.basketball)ball.value.copy(world.basketball);});
  const finish=(hex,kind=0)=>new THREE.ShaderMaterial({
    uniforms:{...shared,uHallFoliage:foliage,uScuffs:scuffs,uBall:ball,uBase:{value:new THREE.Color(hex)},uKind:{value:kind}},
    vertexShader,fragmentShader,side:THREE.DoubleSide
  });
  const base=finish(0x92b0d3,2), porcelain=finish(0xe6dbc8,6),gold=finish(0xf0b539,6);
  const scarlet=finish(0xb13724,5),iron=finish(0x303133,5),navy=finish(0x20578a,5);
  const ochre=finish(0xa16b3e,8),white=finish(0xd6c6af,5),glass=finish(0xffffff,3);
  const dull=finish(0x787267,5),upperPanel=finish(0x8a7b6c),cord=finish(0xa99b84);
  // Keep the upper knots fixed. Only the net that was actually
  // crossed stretches, flares and settles under the ball.
  world.netReaction=new THREE.Vector3(0,0,3);
  cord.uniforms.uNet={value:world.netReaction};
  cord.vertexShader='uniform vec3 uNet;\n'+vertexShader.replace('  vP=p.xyz;',`
    if(abs(p.x-uNet.x)<.46&&uNet.z<1.16){
      float drop=clamp((${F.toFixed(2)}+3.05-p.y)/.388,0.,1.);
      float t=uNet.z;
      float pull=smoothstep(0.,.072,t)*exp(-3.87*t);
      vec2 outwards=normalize(p.xz-vec2(uNet.x,0.));
      p.xz+=drop*pull*(outwards*.062*cos(21.*t)+vec2(-.144*uNet.y,.022)*sin(17.*t));
      p.y-=drop*.144*pull*cos(18.*t);
    }
    vP=p.xyz;`);
  const panels=finish(0x52473e), chalk=finish(0xede1d0), backboard=finish(0xa19378,7);
  const boxes=new Map(),pipes=new Map();
  function box(m,x,y,z,...args){
    if(!boxes.has(m))boxes.set(m,new BoxBatch());
    boxes.get(m).add(x,F+y,z,...args);
  }
  // Arbitrary 3D pipe segments, including the curved red overhangs.
  const axis=new THREE.Vector3(0,1,0), dir=new THREE.Vector3(),q=new THREE.Quaternion(),rot=new THREE.Euler();
  function pipe(m,a,b,r){
    if(!pipes.has(m))pipes.set(m,new CylBatch(1,1,8));
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const len=dir.length();
    q.setFromUnitVectors(axis,dir.normalize());rot.setFromQuaternion(q);
    pipes.get(m).add((a[0]+b[0])*.5,F+(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,len+.004,rot.y,rot.x,rot.z);
  }
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(46,20),finish(0xffffff,1));
  ground.rotation.x=-Math.PI/2;
  ground.position.set(-137,F,0);
  g.add(ground);
  phys.addBox(wing.x0,wing.x1,0,F,-10,10,{solid:false});
  const west=-153.3, top=hall.ceiling-F;
  box(finish(0xffffff,4),-137,top+.046,0,45.58,.092,19.38);
  // Short end wall, with a passage to the gallery stair behind the court.
  box(base,west-.11,1.68,.71,.22,3.36,17.91);
  box(base,west-.11,(top+3.36)*.5,-.16,.22,top-3.36,16.17);
  box(base,west-.11,5.06,-8.94,.22,4.28,1.48);
  phys.addBoxC(west-.11,F+1.68,.71,.22,3.36,17.91,{walk:false});
  phys.addBoxC(west-.11,F+(top+3.36)*.5,-.16,.22,top-3.36,16.17,{walk:false});
  box(base,-159.58,top/2,0,.18,top,19.35);
  // The dark double door sits in a shallow reveal, with a worn metal
  // threshold, a centre latch, hinge leaves and a separate top panel.
  box(panels,west+.018,1.38,0,.132,2.76,1.87);
  for(let i=-2;i<=2;i++)box(iron,west+.096,1.38,i*.46,.026,2.74,i===0?.034:.017);
  for(const y of [.05,2.76])box(iron,west+.086,y,0,.056,.061,1.95);
  for(const side of [-1,1]){
    box(panels,west+.081,1.388,side*.973,.133,2.776,.077);
    for(const y of [.289,1.39,2.42])pipe(iron,[west+.132,y-.06,side*.914],[west+.132,y+.06,side*.914],.018);
    box(iron,west+.102,1.019,side*.078,.029,.174,.054);
    pipe(white,[west+.134,1.066,side*.071],[west+.161,1.066,side*.16],.013);
  }
  box(iron,west+.135,.016,0,.203,.026,1.88);
  box(base,west-.11,6.384,8.865,.22,1.622,1.66);
  box(upperPanel,west+.037,4.74,0,.1,3.56,1.73);
  box(dull,west+.131,5.91,0,.13,.126,3.31);
  for(const k of [-1,1]){
    box(dull,west+.14,5.91,k*1.59,.14,.179,.231);
    pipe(iron,[west+.19,5.91,k*.615],[west+1.984,5.855,k*.613],.022);
  }
  const gallery=3.37;
  for(const side of [-1,1]){
    const z=side*9.685;
    box(base,-137,top*.5,z,45.3,top,.17);
    box(navy,-137,.053,side*9.56,45,.106,.092);
    box(porcelain,-137,2.995,side*9.54,45,.39,.13);
    box(porcelain,-137,top-.175,side*9.54,45,.35,.14);
    for(let i=0;i<9;i++){
      const x=-157+5*i;
      for(const [y,h,count] of [[1.595,1.97,2],[5.222,.58,1]]){
        box(glass,x,y,side*9.526,3.68,h,.036);
        for(const sign of [-1,1]){
          box(porcelain,x+sign*1.884,y,side*9.44,.096,h+.19,.308);
          box(porcelain,x,y+sign*(h+.097)/2,side*9.44,3.7,.099,.31);
        }
        for(let j=-3;j<=3;j++)box(white,x+j*.613,y,side*9.474,j%3?.026:.063,h+.055,.055);
        for(const sign of [-1,1]){
          box(dull,x+sign*1.818,y,side*9.47,.017,h-.021,.033);
        }
        if(count===1)continue;
        box(porcelain,x,.61,side*9.42,3.907,.065,.417);
        for(let j=-2;j<=2;j++){
          const u=x+j*.613;
          box(dull,u,y+.063,side*9.423,.05,.123,.038);
          if(j===0)pipe(iron,[u,y+.082,side*9.399],[u+.095,y+.074,side*9.399],.011);
        }
        box(porcelain,x,y,side*9.405,3.69,.068,.144);
        for(let j=-8;j<=8;j++){
          const u=x+j*.215;
          for(const s of [-1,1]){
            const h0=y+.486*s, d=side*9.36;
            pipe(white,[u,h0-.493,d],[u,h0+.497,d],.009);
            if(j%2)continue;
            for(const t of [-1,1]){
              pipe(white,[u,h0+.09,d],[u+.062*t,h0+.221,d],.009);
              pipe(white,[u+.062*t,h0+.221,d],[u+.196*t,h0+.292,d],.009);
            }
          }
        }
      }
    }
    box(porcelain,-137,gallery-.124,side*8.82,45,.245,1.67);
    box(gold,-137,gallery-.027,side*7.97,45,.141,.139);
    phys.addBoxC(-137,F+gallery-.125,side*8.82,45,.25,1.66);
    const railStart=side>0?-155.92:-159.42;
    phys.addBoxC((railStart-114.58)*.5,F+gallery+.5,side*7.95,-114.58-railStart,1,.12,{walk:false});
    for(const [m,y] of [[navy,1.04],[scarlet,.714],[porcelain,.38]]){
      pipe(m,[railStart,gallery+y,side*7.94],[-114.58,gallery+y,side*7.94],.026);
    }
    for(let x=-159;x<=-115;x+=2.05){
      if(x<railStart)continue;
      const z0=side*7.94,z1=side*7.49;
      pipe(navy,[x,gallery,z0],[x,gallery+1.04,z0],.028);
      pipe(scarlet,[x,gallery+.994,z0],[x,gallery+.132,z1],.025);
      let previous=[x,gallery+.132,z1];
      for(let j=1;j<=6;j++){
        const a=j*Math.PI/12;
        const point=[x,gallery+.132-.184*Math.sin(a),side*(7.49+.181*(1-Math.cos(a)))];
        pipe(scarlet,previous,point,.025);previous=point;
      }
      pipe(scarlet,previous,[x,gallery-.052,z0],.025);
      box(navy,x,gallery+.039,z0,.122,.089,.107);
      box(scarlet,x,gallery-.047,side*7.894,.135,.084,.033);
    }
    // Mitred soffit ring, continuous across the diagonal corner returns.
    box(gold,-132.13,top-.42,side*7.015,33.8,.254,.144);
    box(gold,-132.13,top-.283,side*6.955,33.8,.057,.14);
    box(gold,-150.035,top-.42,side*5.686,3.42,.254,.142,-side*.91);
    box(gold,-150.003,top-.283,side*5.658,3.42,.057,.142,-side*.91);
  }
  box(navy,west+.1,.07,0,.15,.14,19.15);
  box(porcelain,west+.93,gallery-.121,0,2,.24,16.2);
  box(gold,west+1.951,gallery-.034,0,.12,.142,16.1);
  phys.addBoxC(west+1.916,F+gallery+.5,0,.105,1,15.92,{walk:false});
  box(porcelain,west+.056,2.996,0,.141,.363,19.28);
  box(porcelain,west+.145,top-.15,0,.264,.306,19.2);
  const soffit=new THREE.Shape();
  soffit.moveTo(west,9.62);soffit.lineTo(-114.36,9.62);soffit.lineTo(-114.36,-9.62);
  soffit.lineTo(west,-9.62);soffit.closePath();
  const opening=new THREE.Path();
  opening.moveTo(-151.09,-4.38);opening.lineTo(-149.01,-7.015);
  opening.lineTo(-115.26,-7.015);opening.lineTo(-115.26,7.015);
  opening.lineTo(-149.01,7.015);opening.lineTo(-151.09,4.38);opening.closePath();
  soffit.holes.push(opening);
  const cornice=new THREE.Mesh(new THREE.ExtrudeGeometry(soffit,{depth:.166,bevelEnabled:false}),porcelain);
  cornice.rotation.x=-Math.PI/2;cornice.position.y=F+top-.541;g.add(cornice);
  box(gold,west+2.21,top-.418,0,.136,.262,8.84);
  box(gold,west+2.268,top-.28,0,.134,.058,8.84);
  box(gold,-115.26,top-.418,0,.135,.254,14.1);
  phys.addBoxC(west+.93,F+gallery-.121,0,2,.24,16.2);
  for(const [m,y] of [[navy,1.04],[scarlet,.714],[porcelain,.38]]){
    pipe(m,[west+1.916,gallery+y,-8.],[west+1.916,gallery+y,8.],.026);
  }
  for(let k=-4;k<=4;k++)pipe(navy,[west+1.916,gallery,k*1.92],[west+1.916,gallery+1.04,k*1.92],.026);
  // Retain the original climbable stair, now behind the end wall.
  phys.addRamp(-157,-5.25,-157,8.18,1.033,F,F+gallery);
  for(let i=0;i<19;i++){
    const y=(i+1)*gallery/19,z=-5.25+(i+.5)*13.43/19;
    box(porcelain,-157,y-.093,z,1.99,.19,.72);
    pipe(navy,[-155.99,y,z],[-155.99,y+.96,z],.024);
  }
  pipe(navy,[-155.99,1.035,-5.25],[-155.99,4.408,8.18],.031);
  // Repaired bench tops and alternating steel legs under the windows.
  for(const x of [-148.9,-139.8]){
    for(let slat=0;slat<3;slat++)box(ochre,x,.411,-9.311+.132*slat,3.24,.062,.123);
    for (const k of [-1,1]){
      const u=x+1.2*k;
      pipe(iron,[u,.018,-9.004],[u,.397,-9.19],.021);
      pipe(iron,[u,.018,-9.415],[u,.397,-9.19],.021);
      box(iron,u,.364,-9.181,.053,.039,.44);
      box(iron,u,.023,-9.218,.064,.032,.489);
      for(const v of [-9.307,-9.054])box(dull,u,.443,v,.013,.005,.013);
    }
    pipe(iron,[x-1.211,.172,-9.102],[x+1.211,.172,-9.102],.016);
  }
  box(ochre,-143.76,.479,-9.04,2.02,.774,.76);
  box(iron,-143.76,.893,-9.04,2.091,.055,.797);
  box(iron,-143.76,.054,-9.068,1.914,.108,.684);
  for(const s of [-1,1]){
    box(panels,-143.76+s*.969,.446,-8.646,.063,.844,.044);
    box(panels,-143.76+s*.984,.435,-9.021,.062,.845,.725);
    box(dull,-143.76+s*.97,.848,-8.633,.082,.076,.032);
    for(const y of [.18,.744])pipe(dull,[-143.76+s*.967,y,-8.632],[-143.76+s*.967,y,-8.612],.014);
  }
  // Narrow edging and a dark kick recess below the cabinet.
  for(const y of [.122,.837])box(ochre,-143.76,y,-8.641,1.94,.066,.041);
  for(const p of [-144.65,-143.31,-142.98])box(ochre,p,.058,-8.687,.198,.102,.079);

  for(const goal of goals){
    const {board:bx,side:s,x:ring}=goal;
    const y=3.418;
    box(backboard,bx,y,0,.065,1.096,1.826);
    for(const k of [-1,1]){
      box(chalk,bx+s*.045,y,.902*k,.036,1.11,.052);
      box(chalk,bx+s*.045,y+.53*k,0,.037,.046,1.817);
      box(chalk,bx+s*.046,3.266,k*.29,.025,.43,.035);
      box(chalk,bx+s*.046,3.26+k*.21,0,.023,.034,.61);
      pipe(scarlet,[bx-s*.12,3.51,k*.62],[bx-s*.38,top,k*.62],.031);
      pipe(iron,[bx-s*.15,3.31,.61*k],[bx-s*.78,top,.61*k],.011);
    }
    for(let j=0;j<5;j++){
      const y0=3.82+j*.661;
      pipe(scarlet,[bx-s*.24,y0,-.62],[bx-s*.24,y0,.62],.025);
    }
    const hoop=new THREE.Mesh(new THREE.TorusGeometry(goal.radius,goal.tube,8,36),scarlet);
    hoop.rotation.x=Math.PI/2;
    hoop.position.set(ring,goal.y,0);
    g.add(hoop);
    box(scarlet,bx+s*.091,3.044,0,.15,.063,.128);
    // Ceiling plates and the braces behind each translucent-looking,
    // scuffed backboard. Four clamps hold the cream perimeter frame.
    box(scarlet,bx+s*.064,3.097,0,.072,.235,.247);
    for(const k of [-1,1]){
      pipe(scarlet,[bx+s*.094,2.998,.083*k],[ring-s*.076,3.046,.168*k],.012);
      box(iron,bx-s*.385,top-.047,k*.622,.368,.077,.238);
      box(dull,bx-s*.272,5.85,k*.62,.134,.172,.146);
      box(dull,bx-s*.078,y,k*.615,.046,1.119,.068);
      pipe(iron,[bx-s*.11,3.012,k*.624],[bx-s*.29,4.371,-.61*k],.017);
      for(const corner of [-1,1]){
        box(dull,bx+s*.057,3.425+corner*.471,k*.791,.029,.063,.066);
        pipe(iron,[bx+s*.068,3.425+corner*.472,k*.79],[bx+s*.092,3.425+corner*.472,k*.79],.011);
        pipe(white,[bx-s*.383+corner*.112,top-.10,k*.621],[bx-s*.383+corner*.112,top-.027,k*.621],.016);
      }
    }
    for(let i=0;i<12;i++){
      const pt=(j,l)=>{
        const angle=j*Math.PI/6,lift=.012*Math.sin(3*angle+.3)*l*.25;
        const width=[.219,.186,.143,.116,.122][l];
        return [ring+width*Math.cos(angle)+.002*l,3.037-l*.097+lift,width*Math.sin(angle)+.002*l*l];
      };
      const a=pt(i,0);
      pipe(scarlet,[a[0],3.035,a[2]],[a[0],3.007,a[2]],.007);
      for(let k=0;k<4;k++){
        pipe(cord,pt(i+k*.5,k),pt(i+(k+1)*.5,k+1),.0041);
        pipe(cord,pt(i-k*.5,k),pt(i-(k+1)*.5,k+1),.0041);
        const node=pt(i+k*.5,k);
        pipe(cord,node,[node[0],node[1]-.012,node[2]],.0067);
      }
    }
  }
  for(const [m,b] of boxes)g.add(b.build(m,{shadow:false,bevel:.009}));
  for(const [m,b] of pipes)g.add(b.build(m,{shadow:false}));
}
