import { bankLayer } from './aggregate.js';
import { buildingLayers } from './masonry.js';
// Height and material response for surfaces close to the player. A bevel's
// local coordinates distinguish exposed edges from the middle of a panel.
export const finishGLSL = /* glsl */`
float reliefHeight=0.;
float sectionEdge=1.;
float endFace=1.;
float waterline=P.y;
float oxide=0.;
float groundShade=1.;
float rangeToEye=distance(P,cameraPosition);
float closeDetail=1.-smoothstep(10.,38.,rangeToEye);
vec4 damage=texture2D(uRelief,uvM*.395);
vec4 micro=texture2D(uNoise,uvM*1.484+vec2(.191,.089));
#ifdef BEVELLED
  vec3 dEdge=max(vec3(.0),vHalf-abs(vSection));
  // Median of three distances: zero on a cut, positive on either face.
  sectionEdge=max(min(dEdge.x,dEdge.y),min(max(dEdge.x,dEdge.y),dEdge.z));
  endFace=vHalf.y-abs(vSection.y);
  waterline=vSection.y+vHalf.y;
#endif

#ifdef EARTH
  // Angular aggregate is embedded in the earth; two sizes and rotations
  // keep the mix continuous even in the transition to the dusty verge.
  vec4 chipsA=texture2D(uRelief,uvM*.655+grain.rb*.013);
  vec4 chipsB=texture2D(uRelief,mat2(.81,-.59,.59,.81)*uvM*1.541);
  vec4 sand=texture2D(uNoise,uvM*3.71);
  vec2 inGate=P.xz-vec2(172.,17.);
  float gate=1.-smoothstep(14.,26.,length(inGate));
  float service=1.-smoothstep(5.,11.,abs(P.z-72.));
  float aggregate=max(.59*service,gate);
  float packed=smoothstep(.18,.86,abs(abs(inGate.y+inGate.x*.205)-1.02));
  float gravel=clamp(chipsA.r*.66+chipsB.r*.34,0.,1.);
  float flecks=(chipsA.g-.47)*1.27+(chipsB.g-.46)*.76+(sand.g-.5)*.39;
  float coverage=(.54+.39*packed+.32*grain.r)*aggregate;
  diffuseColor.rgb*=max(.23,1.+coverage*flecks);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.246,.224,.187)*(.56+chipsA.g),
    coverage*smoothstep(.49,.72,gravel)*.71);
  diffuseColor.rgb*=1.-.44*damage.b*smoothstep(.26,.55,grain.r);
  reliefHeight=(gravel*.013+chipsB.r*.002+micro.g*.00074)*coverage;
  vec2 yardUV=(P.xz+vec2(440.,52.))/vec2(256.,170.66667);
  if(all(greaterThan(yardUV,vec2(0.)))&&all(lessThan(yardUV,vec2(1.)))){
    vec3 field=texture2D(uYardMap,yardUV+.0016*(grain.rb-.5)).rgb;
    float nearYard=smoothstep(.0,.127,yardUV.x)*(1.-smoothstep(.865,1.,yardUV.x))*
      smoothstep(.0,.104,yardUV.y)*(1.-smoothstep(.893,1.,yardUV.y));
    float contact=texture2D(uYardMap,yardUV).a;
    vec4 rubble=texture2D(uRelief,uvM*.291+.021*(grain.rb-.5));
    float randomDust=grain.r*.44+fine.r*.28+chipsA.g*.28;
    float tyre=field.b;
    float lane=smoothstep(.05,.44,field.g+.51*(randomDust-.5));
    float ballast=smoothstep(.06,.63,field.r+.33*(randomDust-.5));
    float regrowth=smoothstep(83.1,88.8,P.z)*smoothstep(.16,.65,.54*broad.a+.46*grain.r);
    float verge=smoothstep(.4,.61,randomDust*.48+.52*broad.r)*smoothstep(69.,75.,P.z);
    float edgeGrass=smoothstep(.34,.65,grain.r*.46+broad.r*.25+fine.b*.29)
        *(1.-smoothstep(.064,.49,abs(field.r-.556)))*(.24+.76*smoothstep(63.,72.,P.z));
    float grass=max(max(regrowth,verge*.74),edgeGrass)*(1.-lane);
    vec3 slag=mix(vec3(.053,.047,.045),vec3(.143,.123,.111),randomDust);
    float fines=chipsB.g*.39+chipsA.g*.5+.21*sand.g;
    vec3 hardpack=vec3(.211,.185,.178)*(.56+.88*fines-.22*tyre);
    vec3 metalBed=mix(vec3(.034,.032,.034),vec3(.146,.133,.125),fines);
    vec3 ironGround=mix(slag,metalBed,ballast);
    ironGround=mix(ironGround,vec3(.089,.123,.044)*(.74+grain.a*.56),grass);
    ironGround=mix(ironGround,hardpack,lane);
    // Compacted fines, staggered wheel impressions and exposed ballast
    // share the plan traced from the actual haul road and track splines.
    float breaks=smoothstep(.39,.69,.58*broad.r+.42*fine.b);
    float bar=.5+.5*cos(P.x*24.08+P.z*5.76+tyre*3.2+fine.r*1.03);
    float seamWear=smoothstep(.46,.92,tyre-.142+.13*grain.a+.113*(chipsA.r-.5))*lane;
    float tyreEdge=1.-smoothstep(.025,.229,abs(tyre-.43));
    ironGround*=.899+.25*chipsA.g-.103*seamWear-.184*bar*breaks*seamWear;
    ironGround+=vec3(.034,.029,.023)*tyreEdge*breaks;
    ironGround*=.51+.53*grain.r+.44*fine.r;
    ironGround*=max(.38,1.+flecks*(.43+.19*ballast-.14*lane));
    ironGround*=1.+(rubble.g-.49)*ballast*.78;
    // A fan of ore spills through the gap. Along the siding a coarse
    // shoulder gives way to compacted fines in the wheel tracks.
    float gapDist=length((P.xz-vec2(-289.782,58.813))*vec2(.76,.574));
    float fan=(1.-smoothstep(1.89,4.53,gapDist+1.82*(grain.b-.5)));
    vec2 apronUV=(P.xz+vec2(424.,-8.)+vec2(.0833))/vec2(192.,64.);
    vec2 oreFoot=texture2D(uOreFoot,apronUV+.0015*(grain.rb-.5)).rg;
    float apron=smoothstep(.012,.376,oreFoot.g+.093*(fine.b-.5))*smoothstep(.0,.066,oreFoot.g);
    float spoil=smoothstep(-410.,-390.,P.x)*(1.-smoothstep(-254.,-231.,P.x))*
      (1.-smoothstep(57.,71.,P.z+2.*grain.r));
    float yardPath=(1.-smoothstep(1.44,3.26,abs(P.z-67.15+.47*grain.r)))*
          smoothstep(-390.,-372.,P.x)*(1.-smoothstep(-255.,-221.,P.x));
    float loose=max(apron,max(fan,max(spoil,ballast)));
    float edgeLane=lane*(1.-smoothstep(.5,.973,field.g));
    float exposure=clamp(.17+.54*lane+.69*loose+.78*edgeLane-.14*tyre+.52*yardPath,.0,.99);
    vec4 chaff=grainFaces(P.xz*.158+.007*(grain.rb-.5),clamp(.377+.55*loose+.66*edgeLane,.0,.94));
    vec4 dust=texture2D(uAggregate,P.xz*.718);
    float tone=1.01+1.86*(chaff.r-.399)+.86*(chaff.a-.284)+.84*(dust.r-.4);
    float spill=1.-smoothstep(.14,1.71,abs(P.z-59.4+(.5-grain.b)*.83));
    vec3 debris=ironGround*(1.-.29*fan-.28*edgeLane-.24*spill);
    debris=mix(debris,vec3(.146,.126,.104)*(.63+.76*grain.r),.58*yardPath);
    debris=mix(debris,vec3(.129,.101,.083)*(.68+.49*grain.b),.7*apron);
    debris*=clamp(tone,.25,1.98);
    debris*=1.-.373*oreFoot.r;
    debris+=vec3(.042,.034,.03)*smoothstep(.596,.779,chaff.r);
    float mapStrength=nearYard*exposure*(1.-.77*grass);
    ironGround=mix(ironGround,debris,mapStrength);
    N=grainNormal(N,chaff.gb+.42*(dust.gb-.502),.92*mapStrength);
    ironGround*=1.-.93*contact;
    vec2 stepSite=abs(P.xz-vec2(-296.,74.966));
    float steps=length(max(vec2(.0),stepSite-vec2(1.3,.962)));
    ironGround*=1.-.46*exp(-3.64*steps);
    float distWall=abs(P.z-59.);
    float lowWall=exp(-distWall*1.04)*smoothstep(-334.,-329.,P.x)*(1.-smoothstep(-260.,-256.,P.x));
    float underCars=exp(-max(0.,abs(P.z-72.)-1.09)*1.09)*
       (1.-smoothstep(7.,9.,min(abs(P.x+296.),abs(P.x+322.))));
    float shed=smoothstep(-381.,-371.,P.x)*(1.-smoothstep(-334.,-327.,P.x))*
       smoothstep(45.,57.,P.z)*(1.-smoothstep(75.,80.,P.z));
    ironGround*=1.-max(max(.67*lowWall,.72*underCars),.5*shed);
    diffuseColor.rgb=mix(diffuseColor.rgb,ironGround,nearYard);
    reliefHeight=mix(reliefHeight,(.0082*chaff.a*mapStrength+.00167*dust.a*mapStrength+.0021*rubble.r*ballast+chipsA.r*.00136+chipsB.r*.00044+micro.g*.00018-.00091*bar*breaks*seamWear)*(.94+.22*ballast-.51*tyre),nearYard);
  }
  // Compressed wheel paths through the entrance. The two leaves sweep
  // short arcs through the fines, measured from their respective hinges.
  if(gate>.001){
    float roadZ=inGate.y+.176*inGate.x+.092*sin(.83*inGate.x);
    float wheel=abs(abs(roadZ)-1.076);
    float worn=(1.-smoothstep(.067,.31,wheel+.121*(grain.b-.5)))*gate;
    float grit=smoothstep(.43,.68,micro.r*.46+.31*chipsB.g+.23*fine.r);
    float tread=.5+.5*sin(31.*inGate.x+22.*wheel+1.36*micro.r);
    float sweep=length(vec2(inGate.x,abs(inGate.y)-2.317));
    float scrape=(1.-smoothstep(.013,.062,abs(sweep-2.287)+.039*(fine.r-.5)))
       *smoothstep(.021,.37,inGate.x)*(1.-smoothstep(1.57,2.24,abs(inGate.y)));
    diffuseColor.rgb*=1.-.19*worn-.21*scrape*(.46+.54*grit)-.119*tread*worn*grit;
    reliefHeight*=1.-.38*worn;
    reliefHeight-=.0021*scrape;
  }
  vec2 hut=max(vec2(0.),abs(P.xz-vec2(176.5,27.5))-vec2(1.48));
  float footing=exp(-2.59*length(hut));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.067,.053,.036)*(.44+gravel),.65*footing);
  diffuseColor.rgb*=1.-.39*exp(-length(hut)*8.);
  // A soft contact term follows the footprints of the piers and sill.
  vec2 bounds=vec2(abs(inGate.x),abs(abs(inGate.y)-2.84))-vec2(.482);
  float foot=length(max(vec2(0.),bounds));
  float along=abs(inGate.y);
  float bottom=min(foot,along>4.6?max(abs(inGate.x)-.21,0.):10.);
  diffuseColor.rgb*=1.-.53*exp(-bottom*5.)-.25*exp(-bottom*29.);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.041,.051,.014)*(.5+fine.r),
    .54*smoothstep(.35,.71,grain.r*.49+chipsA.r*.25+fine.r*.26)*exp(-bottom*2.35));
  vec2 shadeUV=(inGate+vec2(4.,17.))/vec2(24.,34.);
  if(all(greaterThanEqual(shadeUV,vec2(0.)))&&all(lessThanEqual(shadeUV,vec2(1.)))){
    float mask=texture2D(uFenceShade,shadeUV).r;
    groundShade=1.-.84*mask;
    diffuseColor.rgb*=1.-.19*mask;
  }
${bankLayer}
#elif defined(CRUSH)
  diffuseColor.rgb*=.81+.25*fine.r+.64*damage.g+.13*micro.g;
  reliefHeight=.00094*damage.r+.00032*micro.g;
  roughnessFactor=.98;
#elif defined(ORE)
  vec2 qOre=P.xz+P.y*vec2(.21,-.154);
  vec4 angular=texture2D(uRelief,qOre*.56);
  vec4 gritOre=texture2D(uRelief,qOre*1.813);
  vec4 gravelTone=texture2D(uNoise,qOre*.122);
  float sifted=angular.g*.6+gritOre.g*.34+.12*micro.r;
  diffuseColor.rgb*=max(.28,.22+1.19*sifted+.25*gravelTone.r);
  diffuseColor.rgb*=.58+.32*smoothstep(0.,1.6,P.y)+.29*grain.r;
  diffuseColor.rgb+=vec3(.026,.023,.021)*smoothstep(.73,.91,angular.g)*gritOre.r;
  reliefHeight=.014*angular.r+.005*gritOre.r+.001*micro.g;
  roughnessFactor=.92;
#elif defined(SILO)
  // Shuttered concrete: continuous horizontal formwork, pockmarks and
  // mineral streaks below roof seams. Lower courses hold more black dust.
  float panelY=uvM.y+.012*(fine.r-.5);
  float boards=fract(panelY/.296);
  float form=joinLines(vec2((uvM.x+.032*grain.r)/3.,panelY/.296),.013);
  float holes=length((fract(uvM/vec2(1.172,.889))-.5)*vec2(1.172,.889));
  float pinhole=1.-smoothstep(.014,.029,holes);
  float trickle=texture2D(uNoise,uvM*vec2(.316,.0137)).r;
  float rot=smoothstep(.54,.78,.36*trickle+.36*tracks+.17*micro.r+.11*damage.g);
  float dirtBand=1.-smoothstep(.34,2.4+grain.r,P.y);
  float gaps=form*.28+pinhole*.46+.31*damage.b;
  float hatch=1.-smoothstep(.18,.68,length(fwidth(uvM)));
  diffuseColor.rgb*=.73+.28*grain.r+.18*micro.g+.13*speckle(vec2(17.,floor(panelY/.296)));
  diffuseColor.rgb*=max(.17,1.-gaps*hatch-.61*rot-.34*dirtBand);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.094,.057,.032),.29*rot);
  // The pale line sits just above the dark, damp band. The cap and
  // ties leave short rust streaks instead of a uniform brown wash.
  float washUV=texture2D(uNoise,vec2(uvM.x*.917,uvM.y*.034)).r;
  float tide=P.y-(.215+.123*grain.b+.066*fine.r+.024*washUV);
  float bloom=exp(-abs(tide)*29.)*smoothstep(.414,.68,grain.r*.56+.24*micro.r+.20*broad.a);
  float trackDown=mod(.4445-panelY,.889);
  float tieX=abs(fract(uvM.x/1.172)-.5)*1.172;
  float bleed=exp(-tieX*(36.+45.*washUV))*exp(-trackDown*5.6);
  vec3 cement=diffuseColor.rgb;
  cement+=vec3(.082,.076,.059)*bloom;
  cement*=.82+.23*washUV+.172*micro.r;
  cement=mix(cement,vec3(.169,.064,.018),bleed*.75);
  cement*=1.-.28*(1.-smoothstep(-.1,.107,tide));
  if(P.y<1.51&&P.x< -256.&&P.z>43.)cement+=vec3(.043,.04,.036)*(.42+.58*grain.r);
  if(P.y<1.56&&P.x< -256.&&P.z>43.){
    float mantle=smoothstep(1.05,1.31,P.y+.29*(micro.b-.51)+.32*(grain.r-.5));
    float fines=smoothstep(.34,.73,grain.b*.38+.35*washUV+.27*fine.r);
    cement*=1.-.57*mantle-.22*fines;
    cement=mix(cement,vec3(.044,.037,.034)*(.38+.78*damage.g),mantle*fines*.76);
  }
  diffuseColor.rgb=cement;
  reliefHeight=(.0016*damage.a+.0013*damage.r-.005*form-.006*pinhole-.003*damage.b+.0014*bloom)*hatch;
  roughnessFactor=.931;
#elif defined(PIER)
  float edge=1.-smoothstep(.008,.039+grain.r*.065,sectionEdge);
  float toe=(1.-smoothstep(.04,.76+.49*grain.r,waterline))*(1.-smoothstep(.76,1.72,P.y));
  float drip=texture2D(uNoise,uvM*vec2(1.13,.055)).r;
  float erosion=.31*grain.r+.17*fine.r+.17*tracks+.19*micro.r+.1*drip+.06*damage.g;
  float crack=damage.b*smoothstep(.27,.63,grain.r+.078*tracks);
  // A friable outer coat breaks first on exposed corners, below the cap,
  // around a hairline crack and where water wicks up from the soil.
  float distress=erosion+.087*edge+.139*toe+.074*crack+.069*exp(-max(0.,endFace)*9.);
  float spall=smoothstep(.65,.693,distress);
  float rim=smoothstep(.62,.655,distress)-spall;
  float pores=smoothstep(.36,.87,1.-damage.a);
  vec3 stucco=diffuseColor.rgb*(.86+.14*micro.g+.12*drip);
  vec3 mortar=vec3(.272,.204,.134)*(.24+damage.g+.45*micro.g);
  vec3 exposed=mix(mortar,vec3(.107,.09,.066)*(.39+fine.r),smoothstep(.72,.835,distress));
  diffuseColor.rgb=mix(stucco,exposed,spall);
  diffuseColor.rgb+=rim*vec3(.063,.043,.021);
  diffuseColor.rgb*=1.-.61*crack-.32*pores-.32*toe-.18*edge;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.092,.105,.044),toe*smoothstep(.39,.76,erosion)*.71);
  diffuseColor.rgb*=.71+.29*smoothstep(.005,.065,abs(endFace));
  reliefHeight=.00175*damage.a+.00046*micro.g+.0045*erosion-.008*spall-.004*crack+.001*rim;
  roughnessFactor=.98;
#elif defined(ENAMEL) || defined(POLISHED) || defined(OXIDE) || defined(STEEL)
  float edge=1.-smoothstep(.0006,.0025+.009*micro.r,sectionEdge);
  float streak=texture2D(uNoise,uvM*vec2(3.1,.195)).r;
  float joint=1.-smoothstep(.015,.108,endFace);
  float trap=(1.-smoothstep(.0,.49,P.y))*.096;
  float seam=min(min(abs(P.y-.645),abs(P.y-.834)),abs(P.y-3.073));
  float wetJoint=(1.-smoothstep(0.,.042,seam))*step(.04,P.y);
  float corrosion=fine.r*.24+grain.r*.147+tracks*.09+micro.r*.271+damage.g*.084+streak*.165;
  corrosion+=trap+.131*edge+.053*joint+.069*wetJoint+.085*(.75-damage.a);
  #ifdef OXIDE
    corrosion+=.162;
  #endif
  #ifdef STEEL
    corrosion-=.021;
  #endif
  #ifdef POLISHED
    corrosion-=.31;
  #endif
  float loss=smoothstep(.625,.677,corrosion);
  float scab=smoothstep(.664,.713,corrosion);
  float chipped=loss-scab;
  oxide=scab;
  vec3 primer=vec3(.199,.158,.094)*(.72+.68*micro.r);
  vec3 rust=mix(vec3(.221,.081,.028),vec3(.056,.021,.008),
    smoothstep(.43,.86,corrosion*.87+fine.r*.157));
  rust*=.345+1.04*damage.g+.33*micro.g;
  vec3 painted=diffuseColor.rgb*(.85+.22*fine.r+.102*micro.g);
  painted*=1.-.16*joint-.17*wetJoint;
  diffuseColor.rgb=mix(mix(painted,primer,loss),rust,scab);
  diffuseColor.rgb*=1.-.27*chipped;
  float sanded=(1.-oxide)*(.38+.57*edge);
  roughnessFactor=mix(.63-.23*sanded,.953,oxide);
  metalnessFactor=mix(.24,.028,oxide);
  reliefHeight=.00032*micro.g+.00029*damage.a+scab*(.00142*damage.r-.00069)+chipped*.00027;
  #ifdef POLISHED
    metalnessFactor=.67;
    roughnessFactor=.29;
    reliefHeight*=.21;
  #endif
${buildingLayers}
#elif defined(CAB_PAINT)
  // Rust is concentrated along the panel returns and runs down from
  // fastenings. Fine oxide sits inside the larger bleached paint marks.
  float seam=1.-smoothstep(.012,.089+fine.b*.057,sectionEdge);
  vec4 run=texture2D(uNoise,uvM*vec2(1.06,.061)+.0014*fine.rb);
  vec4 drag=texture2D(uNoise,uvM*vec2(.214,.039));
  float wash=.42*run.b+.33*drag.r+.25*tracks;
  float oil=smoothstep(.53,.78,wash+.077*(fine.b-.5));
  float exposed=.28*wash+.16*micro.r+.138*fine.b+.128*damage.g+.143*grain.r+.15*drag.b
    +.108*seam+.015*micro.g;
  float loose=smoothstep(.586,.628,exposed);
  oxide=smoothstep(.621,.697,exposed);
  vec3 coat=diffuseColor.rgb;
  coat=mix(coat,vec3(dot(coat,vec3(.24,.62,.14))),.21);
  coat=mix(coat,vec3(.268,.237,.191),loose*.42);
  coat=mix(coat,vec3(.117,.045,.02)*(.55+.64*micro.r),oxide);
  coat*=.73+.16*grain.b+.191*fine.r+.15*micro.g-.36*oil-.23*seam;
  coat*=.65+.35*smoothstep(1.56,2.31,P.y);
  diffuseColor.rgb=coat;
  reliefHeight=.00048*micro.r+.00139*oxide+.00068*damage.g;
  roughnessFactor=.87;
#elif defined(CAB_GLASS)
  vec4 wash=texture2D(uNoise,uvM*vec2(.977,.113));
  float bead=1.-smoothstep(.018,.159,sectionEdge);
  float dust=smoothstep(.52,.748,.31*fine.r+.37*wash.r+.32*grain.b+.098*bead);
  diffuseColor.rgb=mix(vec3(.017,.022,.022),vec3(.093,.084,.066),dust*.46);
  roughnessFactor=.44;
  metalnessFactor=.15;
#elif defined(TIE)
  // Split fibres along each sleeper, ring checks on the sawn ends and
  // oil trapped under the plates. The local coordinates rotate with it.
  vec2 q=vec2(vSection.x+vSection.y*.62,vSection.z);
  float endCut=smoothstep(1.216,1.224,abs(q.y));
  float radial=length(vSection.xy-vec2(-.08,.042));
  q.x=mix(q.x,radial,endCut)+.009*(grain.r-.5)+.002*fine.b;
  vec4 fibres=texture2D(uNoise,q*vec2(1.17,.054)+vec2(broad.a*.32,.1));
  vec4 ring=texture2D(uNoise,q*vec2(2.86,.107)+vec2(broad.b*.082,.27));
  float line=.63*fibres.r+.37*ring.b;
  float split=smoothstep(.686,.761,line+.047*micro.r+.137*(grain.b-.5));
  float ash=smoothstep(.51,.79,grain.a*.47+.28*micro.r+.25*line);
  float splinter=1.-smoothstep(.003,.022,sectionEdge);
  float seat=exp(-abs(abs(vSection.z)-.75)*8.);
  vec3 plank=mix(vec3(.081,.053,.037),vec3(.163,.126,.084),.18*endCut+.24*splinter+.56*ash);
  plank*=.32+.68*line+.25*fine.b+.31*micro.g+.19*grain.r-.62*split;
  plank*=.29+.71*smoothstep(-.064,.082,vSection.y+.019*(fine.b-.5));
  diffuseColor.rgb=plank*(1.-.62*seat);
  reliefHeight=.00151*line+.00027*micro.g-.0027*split;
  roughnessFactor=.964;
#elif defined(TRACK)
  float worn=smoothstep(.091,.267,diffuseColor.g);
  vec4 lines=texture2D(uNoise,P.xz*vec2(.054,2.62));
  float residue=smoothstep(.474,.669,.42*grain.r+.25*fine.b+.17*micro.r+.16*micro.g);
  vec3 redScale=mix(vec3(.062,.043,.034),vec3(.135,.061,.029),residue);
  redScale*=.67+.39*fine.r+.26*micro.g+.15*grain.r;
  vec3 burnish=vec3(.269,.234,.201)*(.64+.49*lines.r+.18*micro.g);
  diffuseColor.rgb=mix(redScale,burnish,worn*(1.-.51*residue));
  roughnessFactor=mix(.85,.51,worn);
  reliefHeight=.0016*residue*(1.-worn)+.00033*micro.r;
#elif defined(JOINERY)
  // The grain follows each cut piece, including the horizontal rails.
  vec2 timberUV=vHalf.x>vHalf.y?P.yx:P.xy;
  vec2 origin=floor((P.xy-vSection.xy)*128.+.5);
  float plank=speckle(origin);
  timberUV.x+=plank*4.17+.019*(grain.r-.5)+.003*micro.r;
  vec4 fibres=texture2D(uNoise,timberUV*vec2(1.35,.061));
  vec4 pores=texture2D(uNoise,timberUV*vec2(2.86,.14));
  float stria=fibres.r*.43+pores.b*.27+pores.r*.3;
  float cut=1.-smoothstep(.0,.009+.013*micro.r,sectionEdge);
  float bleached=smoothstep(.47,.72,.41*grain.b+.32*fine.r+.27*stria+.15*cut);
  vec3 oak=mix(vec3(.163,.059,.022),vec3(.346,.183,.069),.36*plank+.64*bleached);
  oak=mix(oak,vec3(.5,.319,.146),cut*(.19+.54*bleached));
  float split=smoothstep(.685,.752,stria+.092*(fine.b-.5))*(1.-smoothstep(.009,.03,fwidth(timberUV.x)));
  oak*=.44+.92*stria+.19*fine.r+.094*micro.g-.64*split;
  // Pale remnants in the recessed fields, irregular and different on
  // each leaf. Use bay coordinates so the marks continue across boards.
  float bay=150./22.;
  float id=floor((P.x+75.)/bay);
  float shift=id==15.?.56:id==17.?-.56:0.;
  float px=P.x+75.-(id+.5)*bay-shift;
  float variation=speckle(vec2(id,sign(px)));
  vec2 q=vec2(abs(px)-.42+.16*(variation-.5),P.y-1.58+.19*(variation-.5));
  float rough=.043*(pores.b-.5)+.026*(micro.g-.5)+.028*(damage.g-.5);
  float ragged=.105*(fine.r-.5)+.05*(fibres.b-.5)+.043*(micro.r-.5)+rough;
  float scarRadius=length(q*vec2(1.,.81))+.32*abs(q.x-q.y*.13)+ragged;
  float scar=(1.-smoothstep(.083,.094,scarRadius))*(.68+.31*variation);
  scar*=smoothstep(.24,.55,variation+.24*fine.b)*smoothstep(.19,.37,.68*stria+.32*micro.r);
  float scratches=smoothstep(.626,.651,.36*micro.r+.28*pores.r+.36*fine.b);
  scar+=.39*scratches*(1.-scar)*(1.-smoothstep(.07,.22,scarRadius));
  oak=mix(oak,vec3(.069,.041,.021),.57*(1.-smoothstep(.09,.182,scarRadius)));
  oak=mix(oak,vec3(.728,.664,.53)*(.57+.54*pores.r+.234*micro.g),scar);
  float fieldEdge=min(.32-abs(abs(px)-.431),.81-abs(P.y-1.664));
  if(P.z<67.853)oak*=.47+.53*smoothstep(-.01,.085,fieldEdge);
  float frame=min(.881-abs(px),.99-abs(P.y-1.66));
  oak*=.53+.47*smoothstep(0.,.206,frame);
  diffuseColor.rgb=oak;
  reliefHeight=.0022*stria+.0006*pores.r-.0016*split+.00094*scar;
#elif defined(LOCKER)
  float door=speckle(vec2(floor((P.x-vSection.x)*10.+.5),.31));
  float lip=1.-smoothstep(.002,.026,sectionEdge);
  float base=1.-smoothstep(.33,.8,P.y);
  float strip=abs(1.-smoothstep(.02,.036,sectionEdge));
  float blister=.247*grain.r+.206*fine.b+.214*micro.r+.147*damage.g+.186*tracks+
    .117*lip+.08*base+.023*door+.105*strip;
  float worn=smoothstep(.676,.719,blister);
  float primer=smoothstep(.637,.667,blister)-worn;
  vec3 steel=mix(vec3(.079,.177,.168),vec3(.218,.39,.318),door);
  steel*=.76+.21*fine.r+.23*tracks+.17*(micro.g-.5);
  float rim=1.-smoothstep(.002,.012,abs(sectionEdge-.029));
  steel*=1.-.23*rim-.35*base;
  steel=mix(steel,vec3(.248,.174,.11)*(.55+micro.r),primer*.79);
  steel=mix(steel,vec3(.133,.058,.026)*(.43+fine.r+.18*micro.g),worn);
  diffuseColor.rgb=steel;
  reliefHeight=.0007*micro.r-.0019*rim-.0011*worn;
#elif defined(TERRACE) || defined(OLD_ROOF) || defined(OLD_BLUE)
  // Friable concrete and dark runoff below the leading edges of the tiers.
  vec4 rubble=texture2D(uRelief,uvM*.463+.017*grain.rb);
  float streak=texture2D(uNoise,uvM*vec2(.41,.043)).r;
  float grime=texture2D(uNoise,uvM*.054).r;
  float damp=texture2D(uNoise,uvM*vec2(.086,.024)+.02*grain.rb).b;
  float fault=damage.b*smoothstep(.21,.69,grain.a+.08*fine.g);
  float eroded=.31*streak+.22*grime+.18*rubble.r+.15*fine.r+.14*grain.b;
  float chipLoss=smoothstep(.569,.671,eroded+.19*fault);
  vec3 aggregate=mix(vec3(.091,.081,.064),vec3(.257,.243,.223),.52*rubble.g+.48*micro.r);
  vec3 oldCoat=diffuseColor.rgb;
  oldCoat*=.7+.37*rubble.g+.33*micro.g+.116*fine.r;
  #ifdef OLD_ROOF
    float formLine=abs(fract(P.x*.44)-.5);
    float joint=1.-smoothstep(.003,.008+.5*fwidth(formLine),formLine);
    oldCoat*=1.-.41*joint-.29*smoothstep(.46,.69,damp*.53+.38*grime+.09*fine.r);
    chipLoss=max(chipLoss,.76*smoothstep(.5,.705,grime*.5+.3*damp+.2*fine.b));
  #endif
  #ifdef OLD_BLUE
    if(P.z>45.)chipLoss=max(chipLoss,smoothstep(.493,.561,eroded+.18*(abs(P.y-8.835)-.25)));
    aggregate*=vec3(1.32,1.33,1.24);
  #endif
  diffuseColor.rgb=mix(oldCoat,aggregate*(.81+.47*fine.r),chipLoss);
  diffuseColor.rgb*=.82+.21*fine.r+.22*streak-.61*fault;
  if(P.z< -44.){
    float dampSeam=1.-smoothstep(.01,.29,abs(fract((-P.z-46.)/1.32)-.94));
    float moss=smoothstep(.574,.719,eroded+.125*dampSeam+.093*(damp-.5));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.066,.083,.024)*(.56+.98*micro.r),moss*.65);
  }
  reliefHeight=.0022*rubble.r+.00048*micro.g-.0034*fault-.0035*chipLoss+.0019*damage.a;
  // Fine earth retained at the back of each tread. The outer rows
  // are in the weather, the bank under the stand roof gradually dries.
  #ifdef TERRACE
    // Graded grit piles against the risers, with a thinner strip on
    // the chipped leading edge. Keep the trafficked middle lighter.
    float stride=P.z>0.?1.36:1.32;
    float row=(abs(P.z)-46.)/stride;
    float land=.35+(floor(row)+.5)*(P.z>0.?.42:.4);
    if(row>=.0&&row<(P.z>0.?22.:20.)&&abs(P.y-land)<.12&&na.y>.62){
      float foot=(1.-fract(row))*stride;
      float lip=fract(row)*stride;
      float ridge=1.-smoothstep(.04,.191+.316*grain.b,foot+.107*(fine.b-.5));
      float leading=1.-smoothstep(.021,.084+.12*grain.r,lip);
      vec2 stepUV=vec2((P.x+75.)/150.,.5+(abs(P.z)-45.)*sign(P.z)/64.);
      vec2 scatter=texture2D(uStepDust,stepUV).rg;
      float chips=clamp(.237+.73*ridge+.53*leading+.78*scatter.r+.49*(grain.b-.48)+.23*(fine.b-.5),.04,.96);
      vec4 slag=grainFaces(P.xz*.232+.003*(fine.rb-.5),.59+.317*ridge);
      vec4 fines=texture2D(uAggregate,P.xz*.794);
      float dirt=clamp(1.036+1.93*(slag.r-.404)+.92*(slag.a-.28)+.96*(fines.r-.38),.23,1.91);
      vec3 gritty=mix(diffuseColor.rgb,vec3(.156,.139,.119),.49*ridge+.22*leading);
      diffuseColor.rgb=mix(diffuseColor.rgb,gritty*dirt,chips);
      diffuseColor.rgb*=1.-.171*scatter.r-.652*scatter.g;
      N=grainNormal(N,slag.gb+.35*(fines.gb-.502),chips*.927);
      reliefHeight+=chips*(.007*slag.a+.0021*fines.a);
      float pocket=1.-smoothstep(.0,.122+.296*grain.b,1.-fract(row));
      float colonized=smoothstep(.389,.616,grain.r*.32+grain.b*.26+fine.b*.24+grime*.18);
      float exposed=P.z>0.?1.-smoothstep(9.,15.,row):1.;
      float soil=exposed*pocket*(.22+.74*colonized);
      float seam=exp(-10.*abs(fract(row)-.071));
      float sprout=exposed*seam*smoothstep(.42,.716,.51*streak+.49*grain.r);
      vec3 earth=mix(vec3(.106,.076,.046),vec3(.077,.092,.027),.47*grain.b+.53*fine.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,earth*(.47+rubble.g),clamp(soil+.68*sprout,0.,.96));
      diffuseColor.rgb*=1.-.37*pocket*exposed;
      reliefHeight+=.003*rubble.r*soil;
    }
  #endif
  roughnessFactor=.99;
#elif defined(SPALL)
  // Split faces have pale embedded aggregate, dark pores and an old,
  // dusty top crust. World-space pores keep their scale at a broken edge.
  vec4 facets=texture2D(uAggregate,uvM*.609);
  vec4 powder=texture2D(uAggregate,uvM*1.764);
  float grout=smoothstep(.31,.61,facets.r+.24*(micro.r-.5));
  float pin=1.-smoothstep(.055,.211,facets.a+.27*(micro.g-.55));
  float flecks=.82+.85*(facets.r-.371)+.51*(powder.r-.42)+.29*micro.g;
  diffuseColor.rgb*=max(.29,flecks)*(.93+.26*fine.r-.32*pin);
  diffuseColor.rgb+=vec3(.078,.075,.062)*grout*powder.r;
  reliefHeight=.0025*facets.a+.00077*powder.a+.00045*micro.g;
  roughnessFactor=.986;
#elif defined(MASONRY)
  vec4 aggregate=texture2D(uRelief,uvM*.718+grain.rb*.006);
  float fissure=damage.b*smoothstep(.24,.74,broad.r);
  diffuseColor.rgb*=.96+.15*(aggregate.g-.36)-.44*fissure;
  reliefHeight=.0016*aggregate.a+.0011*micro.r+.00048*micro.g-.0041*fissure;
#endif
#ifndef TURF
  N=reliefNormal(P,N,reliefHeight*closeDetail);
  normal=normalize(mat3(viewMatrix)*N);
#endif
`;

export const highlightsGLSL=/* glsl */`
#ifdef CRUSH
  float upper=smoothstep(.038,.52,P.y);
  outgoingLight+=albedo*mix(vec3(.12,.116,.112),vec3(.262,.233,.206),upper)*(.32+.77*max(.0,N.y));
#endif
#ifdef SPALL
  float cover=smoothstep(46.,53.,P.z);
  outgoingLight*=mix(vec3(1.),vec3(.51,.61,.68),cover);
  outgoingLight+=albedo*(vec3(.039,.043,.046)+vec3(.154,.185,.214)*smoothstep(-.24,.89,N.y));
  outgoingLight+=albedo*vec3(.056,.065,.074)*cover*max(.0,-N.z);
#endif
#ifdef SPOIL
  // Soft skylight in the train's shadow. Slope and facet normals
  // still read under the loading house even at the darkest exposure.
  float skySide=.5+.5*dot(N,normalize(vec3(-.74,.73,.50)));
  float recess=.61+.39*smoothstep(-.03,.81,P.y);
  outgoingLight+=albedo*recess*(vec3(.042,.047,.051)+vec3(.417,.354,.288)*skySide*skySide);
#endif
#if defined(TERRACE) || defined(OLD_ROOF) || defined(OLD_BLUE)
  if(P.z>45. && P.y>1.72){
    float sheltered=smoothstep(47.,56.,P.z);
    outgoingLight+=albedo*vec3(.119,.153,.199)*sheltered;
    float recess=1.-smoothstep(.002,.22,min(abs(P.z-76.17),abs(P.y-9.886)));
    outgoingLight*=1.-.24*recess;
  }
#endif
#if defined(STEEL) || defined(OXIDE)
  // Cut back reflected skylight under the running board.
  float train=min(abs(P.x+296.),abs(P.x+322.));
  float shadowUnder=(1.-smoothstep(7.2,8.71,train))*(1.-smoothstep(1.47,1.97,abs(P.z-72.)));
  outgoingLight*=1.-shadowUnder*(1.-smoothstep(1.12,1.589,P.y))*.58;
#endif
#ifdef CAB_GLASS
  // A broken tree line and a cool sky reflected through cloudy panes.
  vec3 ray=reflect(-eye,N);
  vec2 q=ray.xy+ray.zy*vec2(.414,0.);
  vec4 hills=texture2D(uNoise,q*.17);
  float sky=smoothstep(.14,.39,ray.y+.19*(hills.b-.5)+.23*(hills.r-.5));
  float glint=.49*pow(1.-max(dot(eye,N),.0),3.)+.091;
  vec3 valley=mix(vec3(.031,.047,.039)*(.31+hills.r),vec3(.315,.416,.5),sky);
  outgoingLight+=valley*glint*(1.-.61*bead-.32*dust);
#endif
#ifdef TRACK
  vec3 sky=reflect(-eye,N);
  outgoingLight+=vec3(.12,.156,.194)*worn*smoothstep(.05,.63,sky.y)*(.63+.37*lines.r);
#endif
#if defined(POLISHED) || defined(ENAMEL) || defined(OXIDE) || defined(STEEL)
  vec3 incident=reflect(-eye,N);
  float clearSky=smoothstep(-.064,.63,incident.y);
  float fresnel=.066+.42*pow(1.-max(0.,dot(eye,N)),4.);
  vec3 skyGlint=mix(vec3(.089,.059,.033),vec3(.28,.38,.48),clearSky);
  float grazing=pow(max(0.,dot(incident,normalize(vec3(-.61,.55,.58)))),32.);
  float coat=1.-oxide*.92;
  #ifdef POLISHED
    skyGlint*=1.91;
    fresnel+=.28;
  #endif
  outgoingLight+=coat*(fresnel*skyGlint+vec3(1.,.79,.58)*grazing*.38);
#endif
`;
