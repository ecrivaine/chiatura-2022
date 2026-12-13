// Front of the sports building, aligned to Building Gate (1) and (3).
// Keep the centre of the steel / timber doorway open on both sides.
import * as THREE from 'three';
import { BoxBatch,CylBatch,MAT } from '../helpers.js';
import { lime } from '../masonry.js';
import { shared } from '../daylight.js';
import { mulberry32 } from '../util.js';

export function hallFront(group,phys,H){
  const plaster=new BoxBatch(),trim=new BoxBatch(),iron=new BoxBatch(),paint=new BoxBatch();
  const wood=new BoxBatch(),legs=new BoxBatch(),shut=new BoxBatch(),glass=new BoxBatch();
  const posts=new CylBatch(1,1,16),wires=new CylBatch(),scarlet=new BoxBatch();
  const rng=mulberry32(171642),x=H.x1;
  const render=lime();
  const steel=new THREE.MeshStandardMaterial({color:0xbab8a5,metalness:.34,roughness:.78});
  const teak=new THREE.MeshStandardMaterial({color:0x80614b,metalness:.12,roughness:.92});
  const windows=new THREE.MeshPhongMaterial({color:0x293c40,shininess:13,specular:0x716965});
  // Vary the reflected hillside behind the metal divisions by eye angle.
  windows.onBeforeCompile=sh=>{
    sh.uniforms.uNoise=shared.uNoise;
    sh.vertexShader='varying vec3 street;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      street=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    `);
    sh.fragmentShader='uniform sampler2D uNoise; varying vec3 street;\n'+sh.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec3 ray=normalize(cameraPosition-street);
        vec2 id=floor(street.zy*vec2(2.29,1.47));
        float uneven=fract(sin(dot(id,vec2(35.13,54.6)))*411.2);
        vec2 q=street.zy-16.*ray.zy+vec2(.32,-.33)*uneven;
        float canopy=texture2D(uNoise,q*.024).r;
        float speck=texture2D(uNoise,q*.13).b;
        float horizon=smoothstep(.23,.57,.56*canopy+.28*speck-ray.y*.31);
        float stain=texture2D(uNoise,street.zy*vec2(.68,.117)).r;
        vec3 reflected=mix(vec3(.024,.042,.029),vec3(.168,.191,.227),horizon);
        outgoingLight+=reflected*(.225+.37*uneven+.26*stain)*smoothstep(.034,.4,ray.x);
        #include <opaque_fragment>
      `);
  };
  windows.customProgramCacheKey=()=>'hall-street-glass';
  const panes=new THREE.MeshPhongMaterial({color:0x768d8b,transparent:true,opacity:.28,depthWrite:false,shininess:24});
  const lining=new BoxBatch();
  for(const side of [-1,1]){
    lining.add(x-.211,2.133,side*7.324,.074,4.32,11.39);
    phys.addBoxC(x,1.526,side*1.225,.13,2.91,.752,{walk:false});
  }
  lining.add(x-.214,3.668,0,.077,1.273,3.267);
  const blue=lime();
  group.add(lining.build(blue,{shadow:false}));
  // Render the real recesses separately from the collision wall. Omit
  // middle glass so the player can cross the threshold without a cut.
  for(const sign of [-1,1]){
    phys.addBoxC(x,H.top/2,sign*7.3,.35,H.top,11.4);
    plaster.add(x,2.148,sign*7.3,.35,4.296,11.4);
    trim.add(x+.218,.334,sign*7.3,.105,.511,11.4);
  }
  phys.addBoxC(x,(H.top+3)/2,0,.35,H.top-3,3.2,{walk:false});
  plaster.add(x,3.647,0,.35,1.296,3.2);
  for(const [a,b] of [[4.29,5.09],[8.49,11.46],[12.203,13.50]])
    plaster.add(x,(a+b)/2,0,.35,b-a,26);
  for(const [lo,hi,n] of [[5.09,8.49,5],[11.46,12.203,1]]){
    const y=(lo+hi)/2,height=hi-lo;
    for(let i=0;i<=8;i++){
      const u=-13+i*3.25;
      plaster.add(x,y,i===0?u+.157:i===8?u-.157:u,.35,height,i===0||i===8?.315:.63);
      if(i===8)continue;
      const z=u+1.625;
      trim.add(x+.098,lo-.044,z,.374,.098,2.831);
      iron.add(x-.01,hi-.019,z,.066,.037,2.66);
      iron.add(x-.01,lo+.025,z,.057,.046,2.66);
      for(let j=0;j<7;j++){
        const a=z-1.307+j*2.614/6;
        paint.add(x+.032,y,a,.067,height,.032);
        if(j===6)continue;
        // A few open sashes interrupt the grid, as in the upper windows.
        for(let k=0;k<n;k++){
          const v=lo+height/n*(k+.5);
          if((n===1&&j===3&&i%3===0)||(n>1&&k<3&&i%3===2&&j===2)){
            iron.add(x-.245,v,a+.219,.028,height/n,.435);
            paint.add(x+.146,v,a+.09,.024,height/n,.299,.83);
          }else shut.add(x-.04-rng()*.021,v,a+.218,.023,height/n+.006,.437);
        }
      }
      if(n>1){
        for(let j=1;j<n;j++)paint.add(x+.045,lo+j*height/n,z,.047,.031,2.646);
        for(let j=-4;j<=4;j++){
          const a=z+j*.278;
          wires.add(x+.118,y,a,.008,height);
          for(let row=0;row<2;row++){
            const v=lo+.756+row*1.34;
            wires.add(x+.118,v,a+.07,.008,.294,0,.51,0);
            wires.add(x+.118,v,a-.07,.008,.294,0,-.51,0);
          }
        }
      }
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const z=s*(3.51+j*3.31);
      shut.add(x+.192,2.69,z,.034,.739,2.032);
      trim.add(x+.217,2.277,z,.192,.078,2.21);
      for(let k=-3;k<=3;k++)paint.add(x+.229,2.697,z+k*.331,.06,.758,.033);
      for(const k of [-1,1])paint.add(x+.233,2.692+.382*k,z,.057,.037,2.04);
    }
    // Side leaves have dark lower boards and a two by three glazing grid.
    const z=s*1.172;
    wood.add(x,.664,z,.121,1.05,.838);
    glass.add(x,2.085,z,.033,1.77,.76);
    for(const k of [-1,0,1]){
      wood.add(x,2.082,z+.398*k,.13,1.84,k===0?.044:.07);
      wood.add(x,1.803+k*.591,z,.126,.054,.824);
    }
    wood.add(x,.686,.773*s,.159,1.153,.048);
    wood.add(x+.066,.69,1.574*s,.14,1.169,.074);
    legs.add(x+.083,.231,z,.026,.107,.787);
    for(const v of [1.08,2.81])iron.add(x+.118,v,s*1.528,.074,.161,.053);
    iron.add(x+.115,1.04,.809*s,.052,.241,.065);
    paint.add(x+.17,1.076,.853*s,.095,.038,.134);
    trim.add(x+.035,1.604,s*1.637,.466,2.947,.112);
    // Round columns with stained feet and a separate collar at each end.
    for(const h of [.327,3.649])posts.add(x+3,h,s*2.6,.406,.114);
    posts.add(x+3,.411,s*2.6,.392,.39);
  }
  trim.add(x+.055,3.031,0,.456,.129,3.39);
  wood.add(x,2.966,0,.126,.073,3.167);
  // Shallow drip edge, soffit bands and parapet.
  trim.add(x+4.389,3.924,0,.182,.433,8.27);
  iron.add(x+4.48,4.132,0,.08,.061,8.41);
  for(const z of [-3.872,0,3.872])trim.add(x+2.132,3.687,z,4.21,.097,.152);
  for(const h of [13.284,13.494])trim.add(x+.208,h,0,.322,.086,26.24);
  for(let i=0;i<3;i++){
    trim.add(x+3.71+i*.263,.214-i*.044,0,.288,.083,6.8);
    iron.add(x+3.85+i*.263,.243-i*.044,0,.016,.022,6.71);
  }
  // The worn row of waiting chairs beside the door shares a steel frame.
  const railX=x+.714;
  legs.add(railX,.504,-3.172,.073,.074,2.573);
  for(let i=0;i<4;i++){
    const z=-2.213-i*.637;
    const tilt=-.076-.073*rng();
    wood.add(railX,.576,z,.493,.077,.556,0,0,.033);
    wood.add(railX-.226,.861,z,.069,.537,.557,0,0,-tilt);
    for(const k of [-1,1]){
      legs.add(railX-.238,.751,z+.183*k,.049,.492,.036,0,0,-tilt);
      legs.add(railX,.512,z+.186*k,.472,.042,.046);
      paint.add(railX-.174,.878,z+.171*k,.014,.028,.033);
    }
    if(i===1||i===2)continue;
    for(const k of [-1,1])legs.add(railX+k*.147,.336,z,.049,.387,.064,0,0,-k*.24);
    legs.add(railX,.16,z,.51,.038,.096);
  }
  // Weathered red wall cabinet and exposed cable on the street side.
  scarlet.add(x+.322,1.858,4.24,.284,.815,.642);
  iron.add(x+.456,1.858,4.24,.039,.616,.433);
  for(const k of [-1,1])scarlet.add(x+.55,1.858,4.24+k*.304,.23,.745,.06,k*.36);
  let a=[x+4.39,4.16,-3.98];
  for(let j=1;j<=16;j++){
    const u=j/16,b=[x+4.39-4*u,4.16+9.29*u-1.95*Math.sin(Math.PI*u),-3.98-u*2.31];
    const v=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());
    const e=new THREE.Euler().setFromQuaternion(q);
    wires.add((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,.012,v.length()+.002,e.y,e.x,e.z);a=b;
  }
  group.add(plaster.build(render,{bevel:.02}),trim.build(MAT.plaster,{bevel:.012}),posts.build(MAT.concrete),
    iron.build(MAT.rustDark,{shadow:false}),legs.build(MAT.darkSteel,{shadow:false}),paint.build(steel,{shadow:false}),
    wires.build(MAT.darkSteel,{shadow:false}),scarlet.build(MAT.redLattice,{bevel:.011}),
    wood.build(teak,{bevel:.009}),shut.build(windows,{shadow:false}),glass.build(panes,{shadow:false}));
}
// The stairwell used to show the outside window texture from the back.
// Segment the inner finish by opening and keep the terrazzo on walking faces.
export function innerWalls(group,H){
  const courses=new BoxBatch(),ledge=new BoxBatch(),frames=new BoxBatch(),lights=new BoxBatch();
  const bottom=3.945,top=7.519,pass=H.x1-H.x0,pitch=pass/4;
  for(const side of [-1,1]){
    const z=12.766*side;
    courses.add(-107,bottom/2,z,14,bottom,.133);
    courses.add(-107,(13.5+top)*.5,z,14,13.5-top,.133);
    ledge.add(-107,.224,z-side*.076,13.98,.151,.072);
    ledge.add(-107,1.369,z-side*.077,13.98,.067,.034);
    for(let i=0;i<4;i++){
      const x=H.x0+(i+.5)*pitch;
      const y=.5*(bottom+top);
      for(const k of [-1,1]){
        courses.add(x+k*(pitch/2-.166),y,z,.332,top-bottom,.133);
        ledge.add(x,y+k*(top-bottom)*.5,z-side*.043,pitch-.431,.088,.247);
      }
      lights.add(x,y,z,2.836,top-bottom-.03,.034);
      for(let j=0;j<=6;j++)frames.add(x+(j-3)*.469,y,z-side*.068,.044,top-bottom,.075);
      for(let j=0;j<=4;j++)frames.add(x,bottom+j*(top-bottom)/4,z-side*.068,2.879,.054,.075);
    }
  }
  const chalk=new THREE.MeshStandardMaterial({color:0xc9c4ae,roughness:.89});
  const glass=new THREE.MeshBasicMaterial({color:0xffffff});
  glass.customProgramCacheKey=()=>'vestibule-windows';
  glass.onBeforeCompile=sh=>{
    sh.uniforms.uNoise=shared.uNoise;
    sh.vertexShader='varying vec3 paneWorld;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      paneWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    `);
    sh.fragmentShader='varying vec3 paneWorld;uniform sampler2D uNoise;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 q=paneWorld.xy;
      vec2 d=normalize(cameraPosition-paneWorld).xy;
      vec4 shade=texture2D(uNoise,(q-1.2*d)*.027);
      float spots=texture2D(uNoise,(q-1.79*d)*.24).r;
      float drips=texture2D(uNoise,q*vec2(.657,.038)).r;
      float sky=smoothstep(.246,.776,shade.r*.71+spots*.31+(q.y-6.)*.114);
      outgoingLight=mix(vec3(.041,.086,.069),vec3(.512,.643,.687),sky);
      outgoingLight+=vec3(.194,.177,.107)*step(0.,paneWorld.z);
      outgoingLight*=.63+.35*drips+.17*shade.a;
      #include <opaque_fragment>
    `);
  };
  group.add(courses.build(lime(),{bevel:.012}),ledge.build(chalk,{bevel:.009}),
    frames.build(MAT.rustDark,{shadow:false}),lights.build(glass,{shadow:false}));
}
