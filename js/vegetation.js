// Each region has its own seed. Changing one crown cannot move any
// other tree, and reducing detail keeps the landmark trees in place.
import * as THREE from 'three';
import { mulberry32, fbm } from './util.js';
import { shared } from './daylight.js';
import { Groves } from './groves.js';
import { TreeLine, groundCover, forestWalk } from './treeLine.js';

export function updateWind(t) { shared.uClock.value=t; }

function grassMap() {
  const rng=mulberry32(541);
  const can=document.createElement('canvas');can.width=can.height=256;
  const c=can.getContext('2d');c.scale(.5,.5);
  for(let i=0;i<150;i++){
    const u=rng()-.5,x=253+319*u,h=(1.-Math.abs(u))*(120+330*rng()),dx=(rng()-.5)*193+u*185;
    const tone=.34+rng()*.6;
    c.fillStyle='rgb('+[148*tone,151*tone,67*tone].map(Math.round).join(',')+')';
    c.beginPath();c.moveTo(x-4,512);c.quadraticCurveTo(x+dx*.31,512-h*.72,x+dx,512-h);
    c.quadraticCurveTo(x+dx*.34,512-h*.71,x+4,512);c.fill();
    if(i%12===0){
      c.fillStyle='#b6a062';c.beginPath();c.ellipse(x+dx,512-h,2.4,17,dx*.004,0,2*Math.PI);c.fill();
    }
  }
  const tex=new THREE.CanvasTexture(can);tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}
function grasses(list){
  const mat=new THREE.MeshBasicMaterial({map:grassMap(),side:THREE.DoubleSide,alphaTest:.33});
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uClock=shared.uClock;
    sh.vertexShader='uniform float uClock;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=dot(instanceMatrix[3].xz,vec2(.31,.22));
      float wind=sin(phase+uClock*1.3)+.3*sin(phase*3.+uClock*2.2);
      transformed.x+=wind*uv.y*uv.y*.104;
    `);
    sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb/=max(.43,diffuseColor.a);
      diffuseColor.rgb*=.38+smoothstep(.08,.89,vMapUv.y)*1.03;
      diffuseColor.rgb+=vec3(.016,.021,.014);
    `);
  };
  mat.customProgramCacheKey=()=>'blades';
  const geo=new THREE.PlaneGeometry(1,1,1,2);
  geo.translate(0,.5,0);
  const inst=new THREE.InstancedMesh(geo,mat,list.length);
  const o=new THREE.Object3D(), col=new THREE.Color();
  list.forEach(([x,y,z,w,h,a,tilt,tone],i)=>{
    o.position.set(x,y,z);o.scale.set(w,h,w);o.rotation.set(tilt,a,0,'YXZ');o.updateMatrix();
    inst.setMatrixAt(i,o.matrix);
    col.setRGB(tone*(.93+.12*Math.sin(x)),tone,tone*(.77+.2*Math.sin(z)));
    inst.setColorAt(i,col);
  });
  return inst;
}

export function plantForest(scene,terrain,quality,isClear){
  const group=new THREE.Group();group.name='forest';scene.add(group);
  const groves=new Groves(terrain,quality),wall=new TreeLine(terrain,quality);
  const wild=mulberry32(86739),rng=mulberry32(8118),grass=[];
  let seed=16123;
  const tree=(x,z,h,k,level=1)=>groves.plant(x,z,h,k,level,++seed);
  const allowed=(x,z,y)=>!isClear(x,z)&&y> -1.7&&
    (y>=8||terrain._distTo(terrain.rail,x,z)>4.8&&terrain._distTo(terrain.road,x,z)>5.6);
  // Group broadleaf and conifer stands, leaving pockets of younger growth
  // and exposed cliff. Never plant across the clearing for the cableway.
  let count=0;
  const size=Math.floor(19300*quality.treeScale);
  for(let i=0;i<64000&&count<size;i++){
    const x=(wild()-.56)*1300,z=(wild()-.5)*(wild()<.82?779:1420),y=terrain.heightAt(x,z);
    if(!allowed(x,z,y))continue;
    const slope=Math.abs(terrain.heightAt(x,z+3)-y);
    const grove=fbm(x*.013,z*.013,3),patch=fbm(x*.038,z*.038,2);
    if(slope>7.5||grove<.284&&wild()>.22)continue;
    const k=wild(),type=k<.14&&grove>.34?1:k<.23?3:k>.88||patch<.23?4:0;
    const height=(type===4?2.9+wild()*5.3:6.7+wild()*10.3)*(.69+grove*.58+patch*.18);
    if(y<7.6&&x<291&&x> -478&&Math.abs(z)<146)tree(x,z,height,type,0);
    else wall.plant(x,z,height,type,++seed);
    count++;
  }
  // Low, irregular belts of secondary growth along the rock/forest margin.
  for(let j=0;j<Math.floor(6500*quality.treeScale);j++){
    const x=wild()*966-574,z=(47+wild()*211)*(wild()>.5?1:-1),y=terrain.heightAt(x,z);
    if(y<7||!allowed(x,z,y)||fbm(.043*x,.043*z,3)<.29)continue;
    wall.plant(x,z,3.4+7.7*wild(),wild()<.71?4:0,++seed);
  }
  // The floodplain breaks the slope just behind the north stand. Cover
  // its banks with small multi-stem groups, leaving the riverbed open.
  for(let i=0;i<Math.floor(4000*quality.treeScale);i++){
    const x=wild()*615-420,z=-124-wild()*106,y=terrain.heightAt(x,z);
    if(!allowed(x,z,y)||y<1.3)continue;
    const vigour=fbm(.027*x,.027*z,3);
    if(vigour<.315||wild()>.42+vigour)continue;
    wall.plant(x,z,3.1+(3.9+wild()*8.2)*vigour,wild()>.34?4:0,++seed);
  }
  // Small saplings on inclines have shorter crowns than those on the
  // valley floor. Sample exposed riverbank slopes more densely than ridges.
  const bankSeed=mulberry32(63206);
  for(let j=0;j<Math.floor(15500*quality.treeScale);j++){
    const x=bankSeed()*832-495,z=(88+bankSeed()*156)*(bankSeed()<.69?-1:1);
    const y=terrain.heightAt(x,z);
    if(y<.1||y>72||!allowed(x,z,y))continue;
    const cliff=Math.abs(y-terrain.heightAt(x,z+2.8));
    if(cliff<.72||cliff>13)continue;
    const shade=fbm(.021*x,.039*z,3);
    if(shade<.325&&bankSeed()<.91)continue;
    const h=(1.85+bankSeed()*5.37)*(cliff>7?.73:1);
    wall.plant(x,z,h,4,175400+j);
    if(shade>.47){
      const a=x+3.4*(bankSeed()-.5),b=z+2.91*(bankSeed()-.5),c=terrain.heightAt(a,b);
      if(c>.04&&allowed(a,b,c))wall.plant(a,b,h*(.76+bankSeed()*.46),4,252436+j);
    }
  }
  seed=97632;
  // The dark spires frame the sports hall. Keep the covered walk open.
  for(const t of [[-94.29,-12.42,17,1],[-94.2,12.2,15,1],[-95.14,-6.37,13,2],[-95.12,6.27,14,2],
    [-111,19.1,17,1],[-117,-13.88,15,2],[-154.5,15.96,16,1],[-166.42,6,18,1],
    [181,4,17,0],[187,30,13,0],[169.8,7.1,15,0],[151,35,16,0],[116,14,14,0],
    [132,4,18,3],[199,2,16,0],[168,-6,14,3],[215,18,19,0],[142,14,14,1],
    [169.6,28.1,17,0],[-274,26,15,3],[-254,40,12,3],[-299,17,15,0]])tree(...t,2);
  // Seeded clumps leave open lines between the gate, pavilion and pitch.
  const planted=[];
  for(let i=0;i<53;i++){
    const x=102+rng()*61,z=rng()*76-52;
    if(terrain._distTo(terrain.road,x,z)<6||planted.some(p=>Math.hypot(p[0]-x,p[1]-z)<4.5))continue;
    tree(x,z,8+rng()*10,rng()<.72?0:1);planted.push([x,z]);
  }
  for(let i=0;i<32;i++){
    const x=-111+7.71*i+rng()*4;
    tree(x,-82-rng()*9,5+rng()*10,i%3?0:1);
  }
  // Coppice beside the hall, below the taller cypress seen past the windows.
  tree(-94.15,-8.31,5.11,4,2);
  tree(-95.76,-9.07,3.85,4,1);
  tree(-94.92,-7.44,1.21,4,1);
  const tuft=(x,y,z,h)=>{
    const a=rng()*Math.PI,tone=.79+rng()*1.03;
    for(let j=0;j<2;j++)grass.push([x,y-.036,z,h*1.55,h,a+j*Math.PI/2,j?.19:-.19,tone]);
  };
  for(let i=0;i<Math.round(10600*quality.treeScale);i++){
    let x,z;
    if(i%3===0){
      x=-427+rng()*252;z=41+rng()*74;
      if(terrain._distTo(terrain.rail,x,z)<1.2)continue;
    }else if(i%3===1){
      x=92+rng()*138;z=rng()*91-33;
      if(terrain._distTo(terrain.road,x,z)<4)continue;
    }else{
      x=-168+rng()*335;z=(rng()>.5?1:-1)*(77+rng()*42);
      if(terrain._distTo(terrain.road,x,z)<3.7||terrain._distTo(terrain.rail,x,z)<1.3)continue;
    }
    const y=terrain.heightAt(x,z);
    if(x< -221&&x> -410&&z>34&&z<107)continue;
    if(y< -1.8)continue;
    const cluster=fbm(x*.066,z*.066,3);
    if(cluster>.28)tuft(x,y,z,.23+cluster*rng()*1.04);
    if(cluster>.57&&i%6===0)tree(x,z,1.05+rng()*2.22,4,0);
  }
  for(let i=0;i<1600;i++){
    const isNorth=rng()>.22,row=Math.floor(rng()*(isNorth?20:22)),x=rng()*144-72;
    const z=(isNorth?-1:1)*(46+(row+.86)*(isNorth?1.32:1.36));
    if(fbm(x*.3,z*.34,2)>.52)tuft(x,.356+(row+.5)*(isNorth?.4:.42),z,.12+rng()*.67);
  }
  for(let i=0;i<1250;i++){
    const x=rng()*146-73,z=(rng()>.5?1:-1)*(43+rng()*2.37);
    tuft(x,.108,z,.12+rng()*.54);
  }
  // Low shoots, new saplings and wiry grass use a separate stream so
  // each tree keeps its silhouette regardless of the grass budget.
  const lowGrowth=mulberry32(4931);
  for(const [x,y,z,girth,seed] of groves.bases){
    if(y>4||girth<.105||x< -185&&z>35||x< -93&&x> -166&&Math.abs(z)<14)continue;
    const a=lowGrowth()*Math.PI*2;
    for(let j=0;j<(quality.lowPower?9:17);j++){
      const angle=a+(lowGrowth()-.5)*(lowGrowth()<.76?2.6:6.28);
      const r=girth*1.13+.28+lowGrowth()**1.5*2.81;
      const u=x+r*Math.cos(angle),v=z+r*Math.sin(angle);
      if(terrain._distTo(terrain.road,u,v)<4.86||terrain._distTo(terrain.rail,u,v)<2.15)continue;
      const at=terrain.heightAt(u,v);
      if(Math.abs(at-y)>.54)continue;
      tuft(u,at,v,.185+lowGrowth()**1.7*.41);
    }
    if(lowGrowth()>.46){
      const u=x+Math.cos(a)*1.21,v=z+Math.sin(a)*1.21;
      if(terrain._distTo(terrain.road,u,v)>6.6&&terrain._distTo(terrain.rail,u,v)>3){
        groves.plant(u,v,.6+lowGrowth()*1.3,4,0,121292+seed);
      }
    }
  }
  porticoBeds(group,tuft);
  litter(group,terrain,groves.bases,quality.lowPower);
  groundCover(terrain,groves,wall);
  groves.finish(group);wall.finish(group);
  group.add(grasses(grass));
  group.userData.trees={near:groves.count,far:wall.crowns.length};
  group.twigs=groves.materials.leaves.mat.map;
  group.updateForView=forestWalk(group,groves,wall,quality);
  return group;
}

// A handful of dry, folded leaves in the lee of each trunk. Root litter
// lies on the terrain; it doesn't move with the overhead canopy.
function litter(group,terrain,bases,small){
  const geometry=new THREE.BufferGeometry(),coords=[],colours=[],indices=[];
  const palette=[0x7f652e,0x725035,0x998049,0x73502d,0x423520,0x6a6231,0x534325];
  for(const [x,y,z,girth,seed] of bases){
    if(y>2.3||girth<.1||x< -182&&z>34)continue;
    if(x< -94&&x> -167&&Math.abs(z)<15)continue;
    const rng=mulberry32(seed+7242),count=(small?26:67)*(girth/.28);
    const a0=6.28*rng();
    for(let j=0;j<count;j++){
      const r=girth*(1.3+Math.pow(rng(),1.55)*11.3);
      const a=j%4===0?6.28*rng():a0+(rng()-.5)*4.45;
      const px=x+r*Math.cos(a),pz=z+r*Math.sin(a),py=terrain.heightAt(px,pz);
      if(py< -1.4||Math.abs(py-y)>.39||terrain._distTo(terrain.road,px,pz)<3.16)continue;
      const size=.053+rng()*.083;
      const hue=new THREE.Color(palette[Math.floor(palette.length*rng())]).multiplyScalar(.37+.72*rng());
      const base=coords.length/3,yaw=rng()*6.28;
      const s=Math.sin(yaw)*size,c=Math.cos(yaw)*size;
      for(const [u,v,h,tone] of [[-.5,0,.06,.51],[-.063,-.25,.112,.92],[.095,0,0,.86],[.52,.07,.154,1.17],[0,.23,.168,.64]]){
        const wx=px+c*u+s*v,wz=pz-s*u+c*v;
        coords.push(wx,terrain.heightAt(wx,wz)+.012+size*h,wz);
        colours.push(hue.r*tone,hue.g*tone,hue.b*tone);
      }
      for(const n of [0,2,1,1,2,3,3,2,4,4,2,0])indices.push(base+n);
    }
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const leaves=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  leaves.name='fallen leaves';leaves.receiveShadow=true;group.add(leaves);
}
// A few trees grow through breaks in the paved apron in front of the
// sports hall. Set the flared bases in earth, above the paving surface.
function porticoBeds(group,tuft){
  const rng=mulberry32(84151),P=[],C=[],I=[];
  const soil=new THREE.Color(0x65513a);
  for(const [cx,cz,w,d] of [[-94.29,-12.42,1.56,1.8],[-94.2,12.2,1.4,1.64],
    [-94.67,-7.9,2.26,2.39],[-95.12,6.27,1.06,1.28]]){
    const base=P.length/3;
    P.push(cx,.164,cz);C.push(.029,.024,.019);
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16,r=.854+.16*rng();
      const x=cx+w*Math.cos(a)*r,z=cz+d*Math.sin(a)*r;
      const m=.55+.65*rng();
      P.push(x,.106,z);C.push(m*soil.r,m*soil.g,m*soil.b);
      I.push(base,base+1+(j+1)%32,base+1+j);
      if(j%2===0&&rng()<.85)tuft(cx+.83*(x-cx),.14,cz+.83*(z-cz),.17+.29*rng());
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  geo.setIndex(I);geo.computeVertexNormals();
  const soilBeds=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true}));
  soilBeds.name='porch tree beds';soilBeds.receiveShadow=true;group.add(soilBeds);
}
