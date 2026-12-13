// An older silver four-door, inspired by the sedans parked at the sports
// building. The open rear door, window and interior trim share one hinge.
import * as THREE from 'three';
import { WALK } from '../config.js';
import { Fabrication } from './fabrication.js';
import { shared } from '../daylight.js';

function finish(hex,gloss=0,opacity=1){
  const mat=new THREE.MeshPhongMaterial({color:hex,shininess:gloss?56:7,
    specular:gloss?0xa2a9a6:0x141617,side:THREE.DoubleSide,
    opacity,transparent:opacity<1,depthWrite:opacity===1});
  if(gloss){
    mat.customProgramCacheKey=()=>'car finish '+gloss;
    mat.onBeforeCompile=sh=>{
      sh.uniforms.uNoise=shared.uNoise;
      sh.fragmentShader='uniform sampler2D uNoise;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec4 canopy=texture2D(uNoise,vec2(ray.x+.56*ray.z,ray.y)*.42);
        float horizon=smoothstep(.09,.28,ray.y+.34*(canopy.r-.5)+.24*(canopy.b-.5));
        vec3 view=mix(vec3(.022,.034,.025)*(.5+.64*canopy.b),vec3(.42,.55,.63)*(.66+.51*canopy.r),horizon);
        float fres=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
        outgoingLight+=view*(.61+.39*fres)*${gloss.toFixed(3)};
        #include <opaque_fragment>
      `);
    };
  }
  return mat;
}
function panel(g,m,sections){
  const n=sections[0].length,tri=[],v=[];
  for(const [i,row] of sections.entries())for(const [j,p] of row.entries()){
    v.push(...p);
    if(i&&j){
      const a=i*n+j;
      tri.push(a-n-1,a-n,a,a-n-1,a,a-1);
    }
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geom.setIndex(tri);
  geom.computeVertexNormals();
  const mesh=new THREE.Mesh(geom,m);mesh.receiveShadow=true;g.add(mesh);
}
function badge(g,words,x,y,z,w,h,front,background,ink){
  const c=document.createElement('canvas');c.width=512;c.height=144;
  const pen=c.getContext('2d');
  pen.fillStyle=background;pen.fillRect(0,0,512,144);pen.fillStyle=ink;
  pen.textAlign='center';pen.font='900 118px Arial';pen.fillText(words,256,114,459);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map}));
  plate.position.set(x,y,z);plate.rotation.y=Math.PI/2*front;g.add(plate);
}
export function parkedCar(world){
  const [x,z]=WALK.car,body=new THREE.Group(),door=new THREE.Group();
  body.position.set(x,world.terrain.heightAt(x,z)+.006,z);body.name='waiting car';
  const shell=finish(0xb7bdbf,.38),bright=finish(0xbfc2bc,.71),glass=finish(0x152429,.318,.811);
  const rubber=finish(0x1b1c1e),dark=finish(0x292b2d),fabric=finish(0x4d4943),black=finish(0x111215);
  const red=finish(0x94291d,.28),head=finish(0xd7d6c4,.44),amber=finish(0xe29523,.19);
  const trim=new Fabrication();
  const box=(...args)=>trim.box(...args),pipe=(...args)=>trim.link(...args);
  const frame=(m,a,b,w)=>trim.link(m,a,b,w,w);
  const hinge=-.078,outer=-.922;
  door.position.set(hinge,0,outer);door.rotation.y=-.856;
  door.name='left rear passenger door';body.add(door);

  // Longitudinal sections taper towards the corners. Actual arches
  // remove the bottoms of the wings above the radial tyres.
  const stations=[[-2.368,.746,.877],[-2.265,.884,.99],[-2.013,.934,1.027],
    [-1.746,.947,1.044],[-1.116,.939,1.014],[hinge,.938,.961],
    [1.132,.93,.924],[1.696,.943,.906],[2.119,.883,.841],[2.301,.821,.767],[2.374,.676,.703]];
  const slices=[];
  for(let j=1;j<stations.length;j++){
    const a=stations[j-1],b=stations[j],n=Math.ceil((b[0]-a[0])/.036);
    for(let i=j===1?0:1;i<=n;i++)slices.push(a.map((u,k)=>u+(b[k]-u)*i/n));
  }
  const belt=(x,w,h,s)=>{
    const d=Math.min(Math.abs(x+1.531),Math.abs(x-1.487));
    const low=d<.397?.352+Math.sqrt(.397**2-d*d):.267;
    const bulge=.018*Math.max(0,1-d/.532);
    return [[x,low,s*(w-.039)],[x,low+.049,s*(w+bulge-.006)],
      [x,Math.max(low+.056,.58*h+.42*low),s*(w+bulge)],[x,Math.max(low+.066,h-.097),s*(w-.009)],
      [x,h-.033,s*(w-.044)],[x,h,s*(w-.102)]];
  };
  for(const s of [-1,1]){
    const all=slices.map(row=>belt(...row,s));
    if(s>0)panel(body,shell,all);
    else{
      panel(body,shell,all.filter(row=>row[0][0]<=-1.115));
      panel(body,shell,all.filter(row=>row[0][0]>=hinge-.0001));
      const cut=all.filter(row=>row[0][0]>=-1.117&&row[0][0]<=hinge+.001);
      panel(door,shell,cut.map(row=>row.map(([a,b,c])=>[a-hinge,b,c-outer])));
      panel(door,rubber,cut.map(row=>row.map(([a,b,c])=>[a-hinge,b,c-outer+.054])));
    }
    for(const [a,b] of [[-1.12,hinge],[hinge,1.031]]){
      if(s===-1&&a<-.1)continue;
      box(bright,(a+b)*.5,.596,s*.945,b-a,.026,.027);
      box(bright,a+.189,.807,s*.952,.189,.034,.041);
      box(dark,a,.632,s*.942,.009,.583,.01);
    }
    // Trim follows each wheel arch instead of closing across the tyre.
    for(const u of [-1.531,1.487]){
      // Opaque wheel housing and the return of the wing inside the arch.
      const well=Array.from({length:33},(_,j)=>{
        const t=Math.PI*j/32;
        const a=u+.398*Math.cos(t),h=.352+.398*Math.sin(t);
        return [[a,h,s*.939],[a,h-.008,s*.583],[a,.343,s*.583]];
      });
      panel(body,rubber,well);
      let prev;
      for(let j=0;j<=24;j++){
        const a=j*Math.PI/24,p=[u+.397*Math.cos(a),.352+.397*Math.sin(a),s*.938];
        if(prev)pipe(dark,prev,p,.013);
        prev=p;
      }
    }
    box(dark,-.032,.276,s*.899,2.217,.065,.112);
    box(bright,-.034,.307,s*.953,2.189,.017,.014);
  }
  function crown(source){
    panel(body,shell,source.map(([u,w,h])=>[-1,-.913,-.716,0,.716,.913,1].map(k=>
      [u,h+.038*(1-k*k),(w-.102)*k])));
  }
  crown(slices.filter(row=>row[0]<=-1.746+.001));
  crown(slices.filter(row=>row[0]>=1.132-.001));
  // Front and rear curved glazing.
  for(const [u,v,b,h,w,d] of [[1.132,.324,.924,1.414,.83,.693],[-1.746,-1.03,1.044,1.407,.845,.686]]){
    panel(body,glass,[0,.5,1].map(t=>[-1,-.66,0,.66,1].map(k=>
      [u+(v-u)*t+.033*(1-k*k)*Math.sign(u),b+(h-b)*t+.03*(1-k*k),k*(w+(d-w)*t)])));
    for(const sign of [-1,1])pipe(shell,[u,b,w*sign],[v,h,d*sign],.049);
  }
  const roof=[[-1.072,1.389,.686],[-.946,1.452,.712],[-.654,1.488,.731],
    [-.074,1.501,.74],[.248,1.463,.711],[.355,1.396,.694]];
  panel(body,shell,roof.map(([u,y,w])=>
    [-1,-.92,-.61,0,.61,.92,1].map(t=>[u,y+.057*(1-t*t),w*t])));
  for(const s of [-1,1]){
    // Close the roof edge down to the glass and give the upper seal a lip.
    panel(body,shell,roof.map(([u,y,w])=>[
      [u,y,w*s],[u,y-.027,(w+.014)*s],
      [u,Math.min(y-.031,1.422-.037*Math.abs(u+.182)),s*(w+.017)]
    ]));
    pipe(dark,[-1.02,1.403,.708*s],[hinge,1.436,.734*s],.017);
    pipe(dark,[hinge,1.436,.734*s],[.332,1.395,.713*s],.018);
    const front=[[hinge,.962,.836*s],[1.116,.929,.831*s],[.314,1.399,.693*s],[hinge,1.447,.708*s]];
    const aft=[[-1.73,1.044,.839*s],[hinge,.962,.836*s],[hinge,1.447,.708*s],[-1.021,1.407,.69*s]];
    panel(body,glass,[[front[0],front[1]],[front[3],front[2]]]);
    for(let j=0;j<4;j++)pipe(dark,front[j],front[(j+1)%4],.024);
    frame(shell,front[3],front[0],.073);
    const q=[-1.116,1.014,.843*s],p=[-.867,1.425,.701*s];
    panel(body,glass,[[aft[0],q],[aft[3],p]]);
    panel(body,shell,[[aft[0],[-1.306,1.029,.85*s]],[aft[3],[-.899,1.423,.72*s]]]);
    pipe(shell,aft[0],aft[3],.041);pipe(dark,q,p,.042);pipe(shell,aft[3],aft[2],.033);
    if(s>0)panel(body,glass,[[q,aft[1]],[p,aft[2]]]);
    else{
      const pts=[q,aft[1],aft[2],p].map(([a,b,c])=>[a-hinge,b,c-outer]);
      panel(door,glass,[[pts[0],pts[1]],[pts[3],pts[2]]]);
      const doorFrame=new Fabrication();
      for(let j=0;j<4;j++)doorFrame.link(dark,pts[j],pts[(j+1)%4],.027);
      doorFrame.box(dark,-.503,.63,.083,1.001,.638,.096);
      doorFrame.box(fabric,-.516,.688,.15,.791,.124,.137);
      doorFrame.box(bright,-.846,.831,-.032,.173,.042,.037);
      doorFrame.box(bright,-.5,.596,-.027,.987,.025,.026);
      doorFrame.box(bright,-.76,.813,.144,.147,.023,.019);
      doorFrame.flush(door,{shadow:false,bevel:.008});
    }
    pipe(dark,[.804,.958,.841*s],[.793,1.01,1.007*s],.039);
    box(shell,.788,1.036,s*1.026,.196,.089,.192);
    box(black,.686,1.034,s*1.027,.024,.082,.186);
    box(glass,.671,1.037,s*1.028,.01,.062,.147);
  }
  // Interior seen through the open rear door.
  box(black,-.108,.329,0,4.55,.171,1.526);
  box(dark,.91,.864,0,.47,.209,1.532);
  box(rubber,-.658,.513,0,.864,.184,1.538);
  box(fabric,-.711,.592,0,.774,.139,1.522);
  box(fabric,-1.137,.793,0,.133,.643,1.538,0,0,.163);
  for(const sign of [-1,1]){
    const k=sign*.418;
    box(fabric,.417,.527,k,.721,.211,.672);
    box(fabric,.106,.821,k,.149,.642,.681,0,0,.132);
    box(fabric,.024,1.238,k,.166,.224,.348,0,0,.107);
    box(fabric,-1.169,1.203,k,.145,.166,.352,0,0,.117);
    for(const o of [-.08,.08])pipe(bright,[.06,1.084,k+o],[.05,1.212,k+o],.011);
    box(rubber,.039,.74,k,.027,.283,.514,0,0,.152);
    box(dark,-.766,.675,.281*sign,.068,.045,.049);
    box(red,-.769,.704,.281*sign,.052,.016,.036);
    pipe(rubber,[1.108,.971,.184*sign],[.98,1.023,.66*sign],.012);
  }
  const wheel=new THREE.Mesh(new THREE.TorusGeometry(.171,.018,8,28),rubber);
  wheel.rotation.y=Math.PI/2;wheel.rotation.z=-.29;wheel.position.set(.584,1.006,-.371);body.add(wheel);
  box(dark,.618,.989,-.371,.082,.112,.289);
  box(dark,.343,.596,0,.532,.254,.146);
  box(rubber,.524,1.336,0,.055,.068,.247);
  // Rounded valances, lamp clusters, split grille, reflectors and badges.
  for(const sign of [-1,1]){
    const nose=sign>0,u=nose?2.367:-2.353;
    box(shell,sign*2.162,.443,0,.329,.296,1.601);
    box(rubber,sign*2.164,.295,0,.291,.088,1.449);
    box(shell,u*.97,nose?.641:.759,0,.144,nose?.199:.401,1.438);
    // Let the bumper strip and its shadow wrap around the body.
    // Continuous rounded bumper skin. The lamps and reflector inserts
    // follow the rounded corners instead of being stuck to square caps.
    const face=[[-1,.905,.474],[-.936,.944,.382],[-.773,.965,.314],
      [-.56,.994,.298],[0,1,.275],[.56,.994,.298],[.773,.965,.314],[.936,.944,.382],[1,.905,.474]];
    panel(body,shell,face.map(([t,k,base])=>[
      [sign*(2.367*k-.012),base,.916*t],
      [sign*2.416*k,.423,.927*t],
      [sign*2.419*k,.523,.912*t],
      [sign*2.376*k,.604,.889*t],
      [sign*2.358*k,nose?.757:.931,.879*t]
    ]));
    for(let j=1;j<face.length;j++){
      const [t,k]=face[j-1],[v,l]=face[j];
      pipe(bright,[sign*2.421*k,.466,t*.922],[sign*2.421*l,.466,v*.922],.009);
    }
    for(const side of [-1,1]){
      const h=nose?.699:.796,lens=nose?head:red;
      const bands=[[.374,2.411],[.581,2.397],[.728,2.365],[.847,2.301],[.901,2.19]];
      panel(body,black,bands.map(([t,u])=>[
        [(u-.105)*sign,h-.102,side*t],[u*sign,h-.103,side*t],
        [u*sign,h+.107,side*t],[(u-.108)*sign,h+.071,side*t]]));
      panel(body,shell,bands.map(([t,u])=>[
        [(u+.001)*sign,h+.113,side*t],[(u-.092)*sign,h+.128,side*t],
        [(u-.225)*sign,h+.075,side*t]]));
      panel(body,lens,bands.map(([t,u])=>[[(u+.009)*sign,h-.083,side*t],[(u+.019)*sign,h+.026,side*t],[(u+.006)*sign,h+.099,side*t]]));
      for(let j=0;j<bands.length-1;j++){
        const [u,x1]=bands[j],[v,x2]=bands[j+1];
        for(const line of [-.092,.103])pipe(dark,[sign*(x1+.013),h+line,u*side],[sign*(x2+.013),h+line,v*side],.008);
        if(!nose||j===3)pipe(amber,[sign*(x1+.021),h-.034,u*side],[sign*(x2+.021),h-.034,v*side],.016);
      }
      if(nose)for(const off of [.493,.684]){
        const bezel=new THREE.Mesh(new THREE.TorusGeometry(.064,.007,7,28),bright);
        const lensX=off<.6?2.424:2.396;
        bezel.position.set(lensX,h,side*off);
        bezel.rotation.y=Math.PI/2-side*(off<.6?.057:.227);body.add(bezel);
        // Recessed projectors, a prismatic edge and one point of reflected sky.
        const insert=new THREE.Mesh(new THREE.CircleGeometry(.059,28),dark);
        insert.position.copy(bezel.position);insert.position.x+=.003;insert.rotation.copy(bezel.rotation);body.add(insert);
        const bulb=new THREE.Mesh(new THREE.SphereGeometry(.04,12,9),head);
        bulb.position.copy(bezel.position);bulb.scale.x=.439;body.add(bulb);
        box(bright,lensX+.018,h+.013,side*off,.009,.014,.037);
      }
      box(black,sign*2.371,.402,side*.612,.047,.078,.169);
      box(nose?head:red,sign*2.396,.402,side*.612,.025,.046,.122);
    }
    box(black,sign*2.423,.525,0,.04,.159,.603);
    badge(body,'GE  ·  22',sign*2.449,.525,0,.51,.121,sign,'#d9d8c4','#32393c');
  }
  box(rubber,2.363,.709,0,.078,.188,.811);
  box(shell,2.318,.806,0,.164,.044,.809);
  box(bright,2.393,.806,0,.022,.018,.82);
  box(rubber,2.416,.355,0,.03,.092,1.022);
  for(let j=0;j<5;j++)box(bright,2.408,.639+j*.035,0,.017,.011,.789);
  box(bright,2.413,.71,0,.026,.171,.024);
  box(bright,-2.386,.774,0,.025,.031,1.023);
  box(red,-1.575,1.112,0,.04,.032,.296);
  // Wheels have a real rolled shoulder, inset rim, spokes and lug nuts.
  const tyreProfile=[[.199,-.098],[.267,-.106],[.317,-.091],[.343,-.063],[.348,.057],[.337,.085],[.296,.102],[.204,.098],[.198,.074]];
  const tyreG=new THREE.LatheGeometry(tyreProfile.map(([r,t])=>new THREE.Vector2(r,t)),38);
  tyreG.rotateX(Math.PI/2);
  const tyres=new THREE.MeshPhongMaterial({color:0x202023,shininess:4,side:THREE.DoubleSide});
  const wheels=[];
  for(const s of [-1,1])for(const u of [-1.531,1.487]){
    const hub=new THREE.Group();hub.position.set(u,.348,s*.832);body.add(hub);wheels.push(hub);
    hub.add(new THREE.Mesh(tyreG,tyres));
    const rim=new Fabrication();
    rim.cyl(black,0,0,0,.205,.148,0,Math.PI/2);
    rim.cyl(bright,0,0,s*.102,.061,.041,0,Math.PI/2);
    for(const [r,c,t] of [[.196,bright,.012],[.236,rubber,.004],[.306,rubber,.004]]){
      const disc=new THREE.Mesh(new THREE.TorusGeometry(r,t,6,32),c);
      disc.position.z=s*.099;hub.add(disc);
    }
    for(let i=0;i<10;i++){
      const ang=i*Math.PI/5,co=Math.cos(ang),si=Math.sin(ang);
      rim.box(bright,.113*co,.113*si,s*.093,.161,.032,.033,0,0,ang+.105);
      if(i%2===0)rim.cyl(dark,.043*co,.043*si,s*.125,.011,.014,0,Math.PI/2);
    }
    rim.flush(hub,{shadow:false,bevel:.004});
  }
  box(black,-.081,1.576,0,.31,.034,.532);
  box(amber,-.081,1.678,0,.244,.173,.476);
  for(const dir of [-1,1])badge(body,'TAXI',-.081+.124*dir,1.682,0,.439,.137,dir,'#f6bd49','#231f17');
  for(const s of [-1,1])for(let j=0;j<3;j++)for(let i=0;i<2;i++){
    box(black,-.143+j*.059,1.659+i*.046,s*.242,.046,.041,.008);
  }
  trim.flush(body,{bevel:.018});
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(6.64,3.52),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v; void main(){vec2 p=abs(v-.5)*2.;float d=length(max(vec2(0.),p-vec2(.46,.31)));gl_FragColor=vec4(.005,.008,.008,.91*(1.-smoothstep(.043,.575,d)));}'
  }));
  shade.rotation.x=-Math.PI/2;shade.position.y=.006;body.add(shade);
  world.phys.addBoxC(x,.792,z,4.89,1.619,1.964,{walk:false});
  return {body,door,wheels};
}
