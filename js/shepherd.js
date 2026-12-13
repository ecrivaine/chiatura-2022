// Dark wolf-like silhouettes, reconstructed from the visitor's memory. Local +Z points from the hindquarters to
// the nose. A small per-dog matrix palette drives one draw, including fur.
// Dimensions in metres. Fur and all geometry are generated on site.
import * as THREE from 'three';
import { Legs, buildLegs } from './canineLegs.js';
import { buildFace } from './canineFace.js';
import { shared } from './daylight.js';
import { mulberry32, smoothstep, clamp } from './util.js';

const PI=Math.PI, TAU=PI*2;
const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

const furVS=`
attribute float part;
attribute float fibre;
attribute vec3 snarl,raisedNormal;
uniform float uTension;
attribute vec3 shade;
uniform mat4 joint[32];
varying vec3 vN,vWorld,vTint,vRest;
varying float vFibre,vHead;
void main(){
  int id=int(floor(part));
  float w=fract(part);
  mat4 skin=joint[id];
  if(w>0.){
    int next=(id-6)%5==4?id-4:id+1;
    skin=skin*(1.-w)+joint[next]*w;
  }
  mat4 m=modelMatrix*skin;
  vec4 wp=m*vec4(position+snarl*uTension,1.);
  vWorld=wp.xyz;
  vRest=position;
  vN=normalize(mat3(m)*(normal+uTension*raisedNormal));
  vTint=shade;
  vFibre=fibre;
  vHead=step(1.5,part)*step(part,5.5);
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const furFS=`
uniform vec3 uSun,uEye,uAim;
uniform sampler2D uNoise;
uniform float uTorch;
varying vec3 vN,vWorld,vTint,vRest;
varying float vFibre,vHead;
void main(){
  vec3 n=normalize(vN), eye=normalize(cameraPosition-vWorld);
  float light=clamp(dot(n,uSun)*.54+.475,.0,1.);
  float rim=pow(1.-max(.0,dot(eye,n)),3.4);
  float gloss=pow(max(0.,dot(n,normalize(uSun+eye))),59.);
  vec3 illumination=vec3(.47,.54,.643)*(.92+.36*n.y)+vec3(1.,.756,.508)*light*1.09;
  vec3 d=vWorld-uEye;
  illumination+=uTorch*max(0.,dot(eye,n))*smoothstep(.888,.968,dot(normalize(d),uAim))*5./(1.+dot(d,d)*.22);
  vec3 col=vTint*illumination;
  if(vFibre>.01){
    vec2 uv=vec2(vRest.x*4.3+vRest.z*1.7,vRest.y*1.71+vRest.z*.38);
    vec4 strand=texture2D(uNoise,uv);
    vec4 flow=texture2D(uNoise,vRest.xz*.97+vRest.y*.41);
    float fibres=texture2D(uNoise,vec2(vRest.x*8.8+vRest.z*6.12,vRest.y*.67)+flow.rb*.126).r;
    col*=.225+strand.r*.335+strand.g*.229+fibres*.924;
    col*=.83+.29*flow.r;
    // Directional guard hairs radiate out from the bridge towards the ruff.
    // Noise is attached to the rest position, so it follows lip retraction.
    // Broken charcoal patches and a few lighter guard hairs.
    vec4 under=texture2D(uNoise,vRest.xy*.81+vec2(.26,.61)*vRest.z);
    vec2 hair=vec2(5.1*vRest.x+2.1*vRest.z+.064*under.r+.018*strand.r,.71*vRest.y+.071*flow.b);
    float streak=texture2D(uNoise,hair).r;
    col*=.58+.24*under.b+.42*streak+.18*strand.g;
    col+=vec3(.021,.016,.012)*smoothstep(.47,.98,streak)*(.13+.8*flow.r)*(.15+.85*light)*vFibre;
    if(vHead>.5){
      vec2 p=vec2(abs(vRest.x),vRest.y)+vec2(.1,.24)*vRest.z;
      float splay=smoothstep(.034,.16,p.x);
      vec2 grainUV=vec2(p.x*2.7+p.y*splay*1.56,p.y*.63+vRest.z*.44);
      grainUV.x+=.017*(flow.b-.5)+.004*strand.b;
      vec4 guard=texture2D(uNoise,grainUV);
      float fine=texture2D(uNoise,grainUV*vec2(1.37,.45)).g;
      col*=.62+.34*guard.b+.40*fine;
      col+=.026*pow(max(0.,guard.b+fine*.39-.45),3.)*vec3(.83,.72,.58);
    }
    col+=rim*(.04+.44*pow(max(0.,dot(-eye,uSun)),4.))*vec3(.54,.37,.202)*vFibre;
  }else if(vFibre< -2.5){
    // The iris is under the brow. A diffuse sky reflection keeps a
    // sliver visible even when the dog stands between the sun and viewer.
    col=vTint*(vec3(.39,.36,.305)+illumination*.54)+vec3(.09)*gloss;
  }else if(vFibre< -1.5){
    col=vTint*(vec3(.16,.145,.116)+illumination*.5)+vec3(.13)*gloss;
  }else if(vFibre< -.5){
    float grain=texture2D(uNoise,19.*vRest.xy+vRest.z*5.).r;
    col*=.72+.5*grain;
    col+=vec3(.139,.15,.16)*(.79*gloss+.072*rim+.033*grain);
  }else{
    col+=vec3(.12,.109,.103)*(gloss+.18*rim);
  }
  gl_FragColor=vec4(col,1.);
}`;

function dogSkin(which,matrices,small){
  const rng=mulberry32(490+which);
  const pos=[],normal=[],shade=[],part=[],fibres=[],indices=[],snarl=[],raisedNormal=[];
  const color=s=>new THREE.Color(s);
  const deep=color(which?0x211d1a:0x161619),top=color(which?0x39302a:0x242323);
  const sides=color(which?0x48382c:0x393431);
  const tan=color(which?0x624b3a:0x544331),cream=color(which?0x6c5540:0x554c40);
  // The lip, nasal folds and adjacent fur share the same expression.
  const offset=vec(),normalOffset=vec();
  function push(bone,p,n,c,f){
    snarl.push(offset.x,offset.y,offset.z);
    raisedNormal.push(normalOffset.x,normalOffset.y,normalOffset.z);
    pos.push(p.x,p.y,p.z);normal.push(n.x,n.y,n.z);
    shade.push(c.r,c.g,c.b);part.push(typeof bone==='function'?bone(p):bone);fibres.push(f);
  }
  // Append smooth sections and small, directionally combed clumps. These
  // move in the same local space as their underlying coat, with no camera cards.
  function append(bone,geo,col,length=0,pitch=0,target=null){
    offset.setScalar(0);normalOffset.setScalar(0);
    const {position:p,normal:n}=geo.attributes;
    const furry=typeof length==='function'||length>0;
    const base=part.length, c=new THREE.Color(),a=vec(),b=vec();
    for(let i=0;i<p.count;i++){
      a.fromBufferAttribute(p,i);b.fromBufferAttribute(n,i);
      c.copy(typeof col==='function'?col(a,b):col);
      if(furry)c.multiplyScalar(.88+rng()*.21);
      if(target){
        offset.fromBufferAttribute(target.attributes.position,i).sub(a);
        normalOffset.fromBufferAttribute(target.attributes.normal,i).sub(b);
      }
      push(bone,a,b,c,furry?.85:length);
    }
    const ix=geo.index?.array;
    for(let i=0;i<(ix?ix.length:p.count);i++)indices.push(base+(ix?ix[i]:i));
    if(furry){
      const count=Math.floor(p.count*(small?.57:1.85));
      for(let j=0;j<count;j++){
        const k=Math.floor(rng()*ix.length/3)*3;
        const u=rng()*.67,v=rng()*(1.-u);
        a.setScalar(0);b.setScalar(0);offset.setScalar(0);normalOffset.setScalar(0);
        const cc=color(0);
        for(let t=0;t<3;t++){
          const id=ix[k+t],weight=t===0?u:t===1?v:1.-u-v;
          a.addScaledVector(vec().fromBufferAttribute(p,id),weight);
          b.addScaledVector(vec().fromBufferAttribute(n,id),weight);
          if(target){
            offset.addScaledVector(vec().fromArray(snarl,3*(base+id)),weight);
            normalOffset.addScaledVector(vec().fromArray(raisedNormal,3*(base+id)),weight);
          }
          cc.r+=weight*shade[(base+id)*3];cc.g+=weight*shade[(base+id)*3+1];cc.b+=weight*shade[(base+id)*3+2];
        }
        b.normalize();
        const l=(typeof length==='function'?length(a):length)*(.27+.78*rng());
        if(l<.001)continue;
        const dir=vec((rng()-.5)*.46,-.59-rng()*.38,pitch+(rng()-.5)*.32).addScaledVector(b,.47).normalize();
        const cross=vec().crossVectors(b,dir).normalize().multiplyScalar(l*(.021+.061*rng()));
        // Hair rooted just behind the ears lifts along the shoulder blades.
        const hackles=bone===0?smoothstep(.737,.88,a.y)*smoothstep(-.18,.2,a.z):
          bone===1?smoothstep(-.04,.09,a.y)*smoothstep(.34,.17,a.y)*smoothstep(-.053,-.128,a.z):0;
        const m=part.length;
        a.addScaledVector(b,-.002);
        push(bone,a.clone().add(cross),b,cc,.91);
        push(bone,a.clone().sub(cross),b,cc,.91);
        if(hackles>0)offset.addScaledVector(b,.013*hackles*(.66+rng()*.8));
        push(bone,a.clone().addScaledVector(dir,l),b,cc.multiplyScalar(1.21+rng()*.42),1.12);
        indices.push(m,m+1,m+2);
      }
    }
    geo.dispose();target?.dispose();
  }
  function oval(bone,at,scale,col,f=0,angle=0,segments=14){
    const geo=new THREE.SphereGeometry(1,segments,Math.max(7,Math.round(segments*.69)));
    geo.scale(...scale);geo.rotateX(angle);geo.translate(...at);
    append(bone,geo,col,f,-.42);
  }
  // Lofted along Z. Rows give longitudinal offset, vertical centre,
  // half width and depth. This contours chest, waist and stop of muzzle.
  function loft(bone,rows,col,len,comb,segments=22){
    const spline=new THREE.CatmullRomCurve3(rows.map(([z,y,w])=>vec(w,y,z)),false,'catmullrom',.34);
    const height=new THREE.CatmullRomCurve3(rows.map(([z,y,w,h])=>vec(0,h,z)),false,'catmullrom',.34);
    const vertices=[],tri=[],m=(rows.length-1)*3;
    for(let i=0;i<=m;i++){
      const p=spline.getPoint(i/m),h=height.getPoint(i/m).y;
      for(let j=0;j<segments;j++){
        const a=j*TAU/segments;
        vertices.push(p.x*Math.cos(a),p.y+h*Math.sin(a),p.z);
        if(i===m)continue;
        const k=i*segments+j,l=i*segments+(j+1)%segments;
        tri.push(k,l,k+segments,l,l+segments,k+segments);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setIndex(tri);geo.computeVertexNormals();
    if(bone===1)geo.rotateX(-PI/2);
    append(bone,geo,col,len,comb);
  }
  // Pelvis through the rib cage, tuck and muscular shoulder.
  const coat=(p,n)=>{
    const pattern=.02*Math.sin(p.z*32.)+.011*Math.cos(51*p.x);
    return top.clone().lerp(sides,.2+.76*smoothstep(.75,.44,p.y+pattern))
      .lerp(cream,smoothstep(.41,.22,p.y+pattern)*smoothstep(.05,.34,p.z))
      .lerp(deep,.81*smoothstep(.521,.839,p.y+pattern));
  };
  loft(0,[[-.674,.65,.004,.008],[-.588,.665,.137,.147],[-.448,.671,.16,.164],
    [-.244,.659,.139,.159],[-.052,.633,.148,.175],[.13,.602,.174,.227],
    [.29,.626,.185,.247],[.423,.653,.16,.216],[.518,.635,.084,.141],[.553,.631,.003,.007]],coat,.048,-.85,32);
  // Cross-sections run up the neck from the withers to the skull.
  const mane=(p,n)=>sides.clone().lerp(deep,smoothstep(.032,-.122,p.z)).lerp(top,smoothstep(.169,.016,p.y)).lerp(cream,
    smoothstep(.063,.196,p.z)*smoothstep(.083,.161,p.y)*smoothstep(.315,.166,p.y+.12*Math.abs(n.x)));
  loft(1,[[-.222,.01,.032,.03],[-.11,.002,.128,.149],[.018,.003,.158,.163],
    [.125,-.001,.168,.174],[.221,.003,.16,.165],[.32,.014,.145,.14],
    [.409,.022,.115,.113],[.455,.005,.038,.042],[.47,.003,.004,.004]],mane,.063,-.112,26);
  buildFace({which,append,oval,loft,deep,top,sides,tan,small});
  buildLegs({append,coat,sides,top,tan,deep,small});
  for(let k=0;k<6;k++){
    const w=.063-k*.0038;
    oval(26+k,[0,0,-.061],[w,w*1.17,.12],k===5?(which?sides:top):top,.061,-.11,13);
  }
  const geo=new THREE.BufferGeometry();
  for(const [name,data] of Object.entries({position:pos,normal,shade,part,fibre:fibres,snarl,raisedNormal})){
    geo.setAttribute(name,new THREE.Float32BufferAttribute(data,['fibre','part'].includes(name)?1:3));
  }
  const mat=new THREE.ShaderMaterial({
    uniforms:{...shared,joint:{value:matrices},uTension:{value:0}},side:THREE.DoubleSide,
    vertexShader:furVS,fragmentShader:furFS
  });
  geo.setIndex(indices);
  const mesh=new THREE.Mesh(geo,mat);
  mesh.frustumCulled=false;
  return mesh;
}

function contact(){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{},side:THREE.DoubleSide,
    vertexShader:`varying vec2 v;void main(){v=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){float a=max(0.,1.-dot(v,v));gl_FragColor=vec4(.007,.006,.006,.71*a*a);}`
  }));
  mesh.rotation.x=-PI/2;mesh.renderOrder=2;
  return mesh;
}

export class Shepherd {
  constructor(index,small) {
    this.index=index;
    this.size=index===0?1.305:1.268;
    this.root=new THREE.Group();
    this.root.name=index?'umber shepherd':'charcoal shepherd';
    this.bones=Array.from({length:32},()=>new THREE.Matrix4());
    this.legs=new Legs(this.bones);
    this.mesh=dogSkin(index,this.legs.palette,small);
    this.mesh.scale.setScalar(this.size);this.root.add(this.mesh);
    this.shadows=Array.from({length:5},()=>contact());
    for(const blob of this.shadows)this.root.add(blob);
    this.phase=index*PI;
    this.working=new THREE.Object3D();
    this.headDirection=0;
    this.activity=0;
    this.tension=0;this.warningAt=-Infinity;
  }

  pose(t,dt,speed,attention,look,heightAt,standing=1,threat=0,trackTop=null,caution=0,check=0,stairs=null,drive=0,hit=0) {
    const v=this.working, bones=this.bones,index=this.index;
    const root=this.root,p=root.position,yaw=root.rotation.y;
    const sin=Math.sin(yaw),cos=Math.cos(yaw),s=this.size;
    function ground(x,z){
      return (heightAt(p.x+s*(x*cos+z*sin),p.z+s*(z*cos-x*sin))-p.y)/s;
    }
    const bound=smoothstep(4.65,8.66,speed);
    function support(x,z){
      if(!trackTop||p.x> -220)return -Infinity;
      const wx=p.x+s*(x*cos+z*sin),wz=p.z+s*(z*cos-x*sin);
      return (Math.max(trackTop(wx,wz),trackTop(wx+.095*sin,wz+.095*cos))-p.y)/s;
    }
    const move=clamp(speed/1.25,0,1);
    this.phase+=TAU*this.legs.advance(p,yaw,speed,dt,caution);
    this.activity+=(attention-this.activity)*Math.min(1,dt*4.16);
    const awake=this.activity;
    this.tension+=(threat-this.tension)*(1-Math.exp(-dt*(threat>this.tension?8.4:4.8)));
    const snarlTime=t-this.warningAt;
    const warning=snarlTime<1.34?Math.sin(Math.PI*snarlTime/1.34):0;
    const alarm=Math.min(1,this.tension+.1*warning);
    const exhale=Math.pow(.5+.5*Math.sin(t*3.28+index),3);
    // Eyes stay fixed. Show the teeth most clearly during a warning
    // or a rush and let the lip cover the jaw between those moments.
    const flick=smoothstep(.63,.97,alarm)*(.5+.5*Math.sin(t*1.31+.4))**4;
    const curl=clamp(.721*smoothstep(.24,1,alarm)+.118*flick+.029*exhale*alarm+.36*warning+.17*bound,0,1);
    this.mesh.material.uniforms.uTension.value=curl;
    const breathing=.007*Math.sin(t*2.09+index);
    // Read the slope between both pairs of feet. On a convex ore bank
    // the point under the belly can sit well above the four contacts.
    const backAt=z=>stairs?(stairs.back(p.x+s*z*sin,p.z+s*z*cos)-p.y)/s:ground(0,z);
    const frontY=backAt(.357),rearY=backAt(-.539);
    const slope=Math.atan2(frontY-rearY,.896);
    const level=clamp((frontY*.539+rearY*.357)/.896,-.125,.104)*standing;
    const rest=1.-standing;
    const crossing=Math.max(0,support(0,.35),support(0,-.54));
    this.legs.crossing+=(crossing-this.legs.crossing)*(1-Math.exp(-dt*13));
    const bob=level-drive*(.115-.081*move)-.083*hit-.032*caution-.011*check+.295*this.legs.crossing+breathing+(.017-.008*alarm)*Math.sin(this.phase*2-.53)*move-.348*rest+.033*bound*Math.sin(this.phase);
    const brace=alarm*(1-move);
    const lean=.026*Math.cos(this.phase)*move*(1-.54*alarm)+.138*hit-.047*drive;
    const torso=vec(0,.61,0);
    const local=(x,y,z)=>vec(x,y-.61,z).applyAxisAngle(vec(1,0,0),-slope).add(torso).add(vec(0,bob,.033*brace-.079*drive*(1-move)-.048*hit));
    const joint=(id,a,rx=0,ry=0,rz=0)=>{
      v.position.copy(a);v.rotation.set(rx,ry,rz,'YXZ');v.scale.setScalar(1);v.updateMatrix();
      bones[id].copy(v.matrix);
    };

    joint(0,local(0,0,0),-slope,0,lean);
    // Briefly check the next foothold, then look back up at the walker.
    const sniff=.215*drive+.28*hit+.094*caution+.166*check+rest*.707+(1-awake)*(.068+.243*Math.pow(.5+.5*Math.cos(.69*t+index*2.7),2.));
    const curious=Math.sin(.62*t+index)*.024*(1-alarm);
    this.headDirection+=(clamp(look,-.94,.94)-this.headDirection)*Math.min(1,dt*6.6);
    const turn=this.headDirection*awake+curious;
    const pivot=local(0,.703,.32);
    const neckAngle=.848+sniff*1.047-.317*hit-.061*awake+.185*alarm+.146*bound;
    const mount=pivot.clone().add(vec(.365*Math.sin(neckAngle)*Math.sin(turn*.6),.414*Math.cos(neckAngle),.433*Math.sin(neckAngle)*Math.cos(turn*.6)));
    joint(1,pivot,neckAngle,turn*.56,lean);
    // Reach forward from the shoulders. Keep the eyes on the observer
    // and lift the end of the muzzle slightly as the upper lip draws back.
    joint(2,mount,.027+.34*sniff+.026*Math.sin(t*1.45+index)*(1-.85*alarm)-.084*awake-.017*alarm+.035*move-.095*curl*curl-.015*warning+.158*bound+.16*drive-.147*hit,turn+hit*.203,curious*.3+.022*curl-.114*hit);
    bones[2].scale(vec(index?.89:.875,.89,.924));
    const gape=.006*alarm+curl*(.072+.019*Math.sin(t*3.28+index)+.008*Math.cos(t*9.7)+warning*(.097+.012*Math.sin(69*t))+.057*bound);
    joint(3,vec(0,-.084,.088),gape);
    bones[3].premultiply(bones[2]);
    for(let i=4;i<6;i++){
      const k=i===4?-1:1;
      const fold=alarm*(i===4?.23:.166)+.046*Math.sin(2.58*t+i*2.91)+.18*warning;
      joint(i,vec(k*.094,.088,-.045),-.46*rest-.135+.128*awake-fold+.036*move*Math.cos(this.phase),
        k*(.205+fold*.64)+turn*.23,-k*(.096+.188*rest+fold*.86));
      bones[i].premultiply(bones[2]);
    }
    this.legs.pose(this,{phase:this.phase/TAU,caution,stairs,speed,local,ground,support,standing,alarm,move,brace,slope,lean});
    let tail=local(0,.724,-.55);
    for(let k=0;k<6;k++){
      const angle=-1.169+.11*k+awake*.014+move*.233+rest*.68;
      const wag=(.076*Math.sin(t*1.43-k*.202+index)+.118*move*Math.cos(this.phase*.5))*(1-.84*alarm);
      joint(26+k,tail,angle,wag);
      tail=vec(0,0,-.102).applyMatrix4(bones[26+k]);
    }
    this.shadows[0].position.set(.069,.038,.055);
    this.shadows[0].scale.set(1.29,2.26,1);
    this.shadows[0].rotation.x=-PI/2-slope;
  }
}
