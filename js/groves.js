// Close and middle distance trees. Geometry is collected by district, so
// stems, exposed roots and smaller boughs share draw calls and culling.
import * as THREE from 'three';
import { mulberry32, smoothstep as ease, clamp } from './util.js';
import { shared, sun } from './daylight.js';
import { makeSprays } from './leafAtlas.js';

const vec=(...p)=>new THREE.Vector3(...p), tau=2*Math.PI;
const up=vec(0,1,0);
// A tile of bark ridges. Each fissure tapers at the ends, wanders a
// little across the grain, and has a light lip on just one side.
function barkSurface(){
  const rng=mulberry32(67825);
  const can=document.createElement('canvas');
  const w=can.width=512,h=can.height=1024,c=can.getContext('2d');
  c.fillStyle='#909090';c.fillRect(0,0,w,h);
  c.lineJoin='round';c.lineCap='round';
  function tint(k,amount){
    k=Math.floor(k);return 'rgba('+k+','+k+','+k+','+amount+')';
  }
  for(let i=0;i<4000;i++){
    const x=rng()*w,y=rng()*h,r=.6+rng()**2*13;
    c.fillStyle=tint(rng()>.52?203:77,.08+rng()*.24);
    c.beginPath();c.ellipse(x,y,r,r*(1.24+2.5*rng()),(rng()-.5)*.48,0,2*Math.PI);c.fill();
  }
  for(let i=0;i<1820;i++){
    let x=rng()*w,y=rng()*h;
    const scale=i<455?1:.38;
    const len=(9+138*rng()**2)*scale;
    const width=scale*(.86+4.77*rng()**2);
    const slant=(rng()-.5)*.26;
    const N=4+Math.ceil(len/13),points=[];
    for(let j=0;j<N;j++){
      const u=j/(N-1);
      points.push([x,y,Math.sin(Math.PI*u)*width*(.37+.97*rng())]);
      x+=slant*len/N+(rng()-.52)*width*1.83;
      y+=len/N;
    }
    for(const [dx,mul,colour] of [[.98,1.19,tint(231,.39)],[-.64,1.3,tint(42,.23)],[0,.75,tint(21,.51+rng()*.31)]]){
      c.fillStyle=colour;c.beginPath();
      for(const [a,b,r] of points)c.lineTo(a+r*(dx-mul*.5),b);
      for(let j=points.length-1;j>=0;j--){
        const [a,b,r]=points[j];c.lineTo(a+r*(dx+mul*.5),b);
      }
      c.fill();
    }
  }
  const texture=new THREE.CanvasTexture(can);
  texture.wrapS=texture.wrapT=THREE.MirroredRepeatWrapping;
  texture.anisotropy=4;
  return texture;
}

function bark(){
  const ridges=barkSurface();
  const mat=new THREE.MeshLambertMaterial({vertexColors:true});
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uNoise=shared.uNoise;
    sh.uniforms.uBark={value:ridges};
    sh.vertexShader='varying vec2 barkUV; varying vec3 P;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      barkUV=uv;
      P=position;
    `);
    sh.fragmentShader='uniform sampler2D uNoise,uBark; varying vec2 barkUV; varying vec3 P;\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`
      #include <color_fragment>
      if(barkUV.y<0.){
        float f=smoothstep(26.,46.,distance(cameraPosition,P));
        if(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<=f)discard;
      }
      vec2 st=abs(barkUV);
      vec4 broad=texture2D(uNoise,P.xz*.32+P.y*vec2(.16,.077));
      st.x+=.038*(broad.r-.5)+.008*broad.b;
      vec4 flake=texture2D(uNoise,st*vec2(1.66,.387));
      vec4 grain=texture2D(uNoise,st*vec2(4.7,1.1)+.021*flake.rb);
      float fine=texture2D(uNoise,st*vec2(6.1,2.65)).g;
      float fissure=1.-smoothstep(.18,.41,.47*grain.b+.53*flake.b);
      float plate=smoothstep(.57,.635,.63*broad.b+.23*flake.r+.14*grain.b);
      float lichen=smoothstep(.71,.84,broad.a*.47+flake.a*.28+grain.r*.25);
      vec2 q=st*vec2(.73,.36)+.023*flake.rb;
      float furrow=texture2D(uBark,q).r;
      float split=texture2D(uBark,q*2.61+.079*broad.aa).r;
      float raw=.64*furrow+.36*split;
      vec3 wood=diffuseColor.rgb;
      wood=mix(wood,vec3(.234,.186,.124),plate*.21);
      wood=mix(wood,vec3(.163,.179,.106),lichen*.65);
      diffuseColor.rgb=wood*(.4+.51*grain.r+.33*flake.r+.41*fine)*(1.-.48*fissure);
      diffuseColor.rgb*=clamp(-.61+2.97*raw,.19,1.58);
      float seam=smoothstep(.4,.56,furrow+.14*split);
      diffuseColor.rgb*=.63+.37*seam;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 gx=dFdx(P),gy=dFdy(P),wn=inverseTransformDirection(normal,viewMatrix);
      vec3 cx=cross(gy,wn),cy=cross(wn,gx);
      float det=dot(cx,gx);
      float relief=(.0025*flake.b+.0025*grain.r-.0036*fissure+.001*fine+.015*furrow+.004*split);
      vec3 ds=sign(det)*(dFdx(relief)*cx+dFdy(relief)*cy);
      vec3 bump=normalize(wn-ds/max(abs(det),.0000001));
      normal=normalize(normal+mat3(viewMatrix)*(bump-wn)*.76);
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=vec3(.084,.092,.125)*diffuseColor.rgb;
      #include <opaque_fragment>
    `);
  };
  mat.customProgramCacheKey=()=> 'grove-bark';
  return mat;
}

function leafMaterials(map){
  const mat=new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,alphaTest:.32});
  const depth=new THREE.MeshDepthMaterial({map,depthPacking:THREE.RGBADepthPacking,alphaTest:.4,side:THREE.DoubleSide});
  for(const m of [mat,depth]){
    m.onBeforeCompile=sh=>{
      sh.uniforms.uClock=shared.uClock;
      sh.uniforms.uSun=shared.uSun;
      sh.vertexShader='uniform float uClock; attribute vec4 spray; varying float vLight; varying vec3 vLeaf;\n'+sh.vertexShader
        .replace('#include <uv_vertex>',`
          #include <uv_vertex>
          vMapUv=(spray.xy+.011+.978*uv)*.25;
          vLight=spray.z;
        `)
        .replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec3 origin=instanceMatrix[3].xyz;
          vec3 rest=(instanceMatrix*vec4(position,1.)).xyz;
          float phase=dot(rest.xz,vec2(.265,.198));
          float breeze=sin(phase+1.13*uClock)+.38*sin(.83*rest.y+1.87*uClock);
          float flicker=sin(dot(rest,vec3(2.43,1.05,.51))+uClock*3.71);
          float sway=uv.y*spray.w*(.053*breeze+.015*flicker);
          transformed.x+=sway;
          transformed.y+=.35*sway*uv.x;
          transformed.z+=.61*sway;
          vLeaf=rest;
        `);
      if(m===depth)return;
      sh.fragmentShader='uniform vec3 uSun; varying float vLight; varying vec3 vLeaf;\n'+sh.fragmentShader
        .replace('#include <alphatest_fragment>',`
          float range=distance(cameraPosition,vLeaf);
          if(vLight<0.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<=smoothstep(26.,46.,range))discard;
          // Thin twig silhouettes survive mip selection without solid sheets.
          if(diffuseColor.a<.36-.18*smoothstep(9.,55.,range))discard;
          diffuseColor.rgb/=max(.38,diffuseColor.a);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.28,.61,.11))),.13);
        `).replace('#include <opaque_fragment>',`
          // Warm transmission through backlit leaves and dark interstices.
          float back=pow(max(0.,dot(normalize(vLeaf-cameraPosition),uSun)),3.);
          float lift=abs(vLight)*(.16+back*.61);
          outgoingLight=outgoingLight*(.42+.65*abs(vLight));
          outgoingLight+=diffuseColor.rgb*(vec3(.166,.186,.226)+vec3(1.,.86,.45)*lift)+vec3(.004,.006,.007);
          // The cool ambient component gradually takes over on the far bank.
          float inland=smoothstep(38.,160.,range);
          outgoingLight=mix(outgoingLight,outgoingLight*vec3(.75,.73,.81)+vec3(.011,.014,.014),inland);
          #include <opaque_fragment>
        `);
    };
    m.customProgramCacheKey=()=>m===mat?'leaf-spray':'leaf-shadow';
  }
  return {mat,depth};
}

class Wood {
  constructor(fine){this.fine=fine;this.p=[];this.uv=[];this.n=[];this.rgb=[];this.ix=[];this.sprays=[];}
  // Follow the axis without twisting the cross sections. UVs use real
  // distances around and along a limb so bark retains its grain at forks.
  tube(points,radii,tint,sides,seed=0){
    let tangent=null,distance=seed;
    const basis=vec(),radial=vec(),v=vec();
    const uvScale=Math.max(.089,radii[0]*tau);
    for(let i=0;i<points.length;i++){
      const p=points[i],r=radii[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      const axis=basis.subVectors(b,a).normalize();
      if(i>0)distance+=p.distanceTo(a);
      if(!tangent)tangent=vec().crossVectors(axis,Math.abs(axis.y)<.91?up:vec(0,0,1)).normalize();
      else tangent.addScaledVector(axis,-tangent.dot(axis)).normalize();
      const cross=v.crossVectors(axis,tangent);
      const base=this.p.length/3;
      for(let j=0;j<=sides;j++){
        const t=j*tau/sides;
        radial.copy(tangent).multiplyScalar(Math.cos(t)).addScaledVector(cross,Math.sin(t));
        const ridge=Math.sin(3*t+seed+i*.12)*.079+.05*Math.cos(t*5.-seed)+
          (sides>=9&&i<3?.087*Math.sin(t*7+seed)*(1-i*.29):0);
        const size=r*(1+ridge),light=(1+ridge*.74)*(i===0?.71:1);
        this.p.push(p.x+radial.x*size,p.y+radial.y*size,p.z+radial.z*size);
        this.n.push(radial.x,radial.y,radial.z);this.uv.push(seed+j/sides*uvScale,distance);
        this.rgb.push(tint.r*light,tint.g*light,tint.b*light);
        if(i>0&&j<sides){
          const k=base+j,l=k-sides-1;
          this.ix.push(l,l+1,k,l+1,k+1,k);
        }
      }
    }
  }
  finish(group,wood,mats,small,slope){
    if(!this.p.length)return;
    const geo=new THREE.BufferGeometry();
    if(slope)for(let i=1;i<this.uv.length;i+=2)this.uv[i]=-this.uv[i];
    for(const [attr,data,n] of [['position',this.p,3],['normal',this.n,3],['color',this.rgb,3],['uv',this.uv,2]])
      geo.setAttribute(attr,new THREE.Float32BufferAttribute(data,n));
    geo.setIndex(this.ix);
    const trunks=new THREE.Mesh(geo,wood);
    trunks.castShadow=trunks.receiveShadow=true;
    trunks.name='branching wood';group.add(trunks);
    if(!this.sprays.length)return;
    const g=new THREE.PlaneGeometry(1,1,this.fine&&!small?2:1,this.fine?2:1);
    g.translate(0,.5,0);
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i);
      pos.setZ(i,-.14*Math.abs(x)+.098*Math.sin(Math.PI*y)+.089*x*y);
    }
    g.computeVertexNormals();
    const mesh=new THREE.InstancedMesh(g,mats.mat,this.sprays.length);
    const meta=[],matrix=new THREE.Matrix4();
    this.sprays.forEach(({p,across,dir,out,tint,tile,light,flex},i)=>{
      mesh.setMatrixAt(i,matrix.makeBasis(across,dir,out).setPosition(p));mesh.setColorAt(i,tint);
      meta.push(tile%4,3-Math.floor(tile/4),slope?-light:light,flex);
    });
    g.setAttribute('spray',new THREE.InstancedBufferAttribute(new Float32Array(meta),4));
    mesh.name='leafy twigs';mesh.castShadow=true;mesh.receiveShadow=!small;
    mesh.customDepthMaterial=mats.depth;
    mesh.computeBoundingSphere();mesh.boundingSphere.radius+=1.2;
    group.add(mesh);
  }
}

const radial=(angle,run,rise)=>vec(Math.cos(angle)*run,rise,Math.sin(angle)*run);
const woodColours=[0x65594c,0x5b5042,0x534d3e,0x675f51,0x504a39];
const greens=[0x93867f,0x888179,0x798079,0x929285,0x9b9978];

export class Groves{
  constructor(terrain,quality,walkableSlope=false){
    this.walkableSlope=walkableSlope;
    this.terrain=terrain;this.small=quality.lowPower;
    this.sectors=new Map();this.count=0;this.bases=[];
  }
  plant(x,z,h,kind,detail,seed){
    const rng=mulberry32(seed),R=(lo,hi)=>lo+rng()*(hi-lo);
    const paving=x> -98&&x< -89&&Math.abs(z)<16?.112:0;
    const y=this.terrain.heightAt(x,z)+paving,origin=vec(x,y-.075,z);
    const sector=Math.floor(x/112)+','+Math.floor(z/122)+(detail?'a':'b');
    if(!this.sectors.has(sector))this.sectors.set(sector,new Wood(detail>0));
    const log=this.sectors.get(sector),small=this.small;
    const hero=detail>1,mid=detail===1,shrub=kind===4;
    const conifer=kind===1||kind===2,pop=kind===3;
    this.count++;
    const girth=h*[.021,.018,.012,.013,.027][kind]*R(.83,1.27);
    const width=h*[.353,.209,.065,.13,.412][kind]*R(.85,1.21);
    const stemColour=new THREE.Color(woodColours[kind]).multiplyScalar(R(.84,1.29));
    const leafColour=new THREE.Color(greens[kind]).multiplyScalar(1/.334);
    const tone=R(.78,1.19)*(detail===0?.77:1);
    leafColour.r*=R(.83,1.31)*tone;leafColour.g*=tone;leafColour.b*=R(.76,1.33)*tone;
    const direction=rng()*tau,drift=radial(direction,h*R(.014,shrub?.21:conifer?.04:.087),0);
    const off=R(0,4),twist=R(-.7,.7);
    const nodes=[],radii=[],m=hero?12:mid?9:6;
    for(let i=0;i<=m;i++){
      const t=i/m;
      const point=origin.clone().addScaledVector(drift,t*t);
      point.y+=h*t*(conifer||pop?.928:.805);
      const curve=(conifer?.12:.62)*girth*t;
      point.x+=curve*Math.sin(off+t*8.2);point.z+=curve*Math.cos(off+t*11.2);
      if(i===0)point.y-=shrub?.22:.68;
      if(i===1)point.y=origin.y+.043;
      if(hero&&i===2)point.y=origin.y+h*(conifer?.137:.067);
      if(hero&&i===3&&!conifer)point.y=origin.y+h*.158;
      nodes.push(point);
      radii.push(girth*(i<2?1.48:(1.114-t*.996)*R(.93,1.088)));
    }
    log.tube(nodes,radii,stemColour,hero?17:mid||this.walkableSlope?9:6,off);
    if(!shrub&&(detail||this.walkableSlope)){
      // The lower flutes run into asymmetric roots that follow the bank.
      this.bases.push([x,y,z,girth,seed]);
      for(let j=0;j<(hero?7:mid?4:3);j++){
        const a=j*2.399+direction+R(-.43,.43);
        const length=R(3.1,6.93)*girth;
        const at=(u,top)=>{
          const q=origin.clone().add(radial(a+.11*Math.sin(u*7),length*u,0));
          q.y=this.terrain.heightAt(q.x,q.z)+paving+girth*top;return q;
        };
        log.tube([at(.039,R(1.46,3.48)),at(.225,.257),at(.56,.023),at(1,-.26)],
          [girth*.49,girth*R(.38,.74),girth*.255,.012],stemColour,hero?6:4,off+j);
      }
    }
    const wood=(p,q,w,end,steps)=>{
      const run=q.clone().sub(p),length=run.length(),points=[p],rs=[w];
      const wobble=R(-.093,.093);
      for(let j=1;j<steps;j++){
        const t=j/steps,f=Math.sin(Math.PI*t),v=p.clone().lerp(q,t);
        v.x+=run.z*wobble*f;v.z-=run.x*wobble*f;
        v.y-=f*length*(conifer?.031:R(.037,.145));points.push(v);
        rs.push(w+(end-w)*t);
      }
      points.push(q);rs.push(end);
      log.tube(points,rs,stemColour,w>.092?7:w>.046?5:3,R(0,4));
      return points;
    };
    const spray=(p,angle,slope,length,thin=false)=>{
      const d=radial(angle,Math.cos(slope),Math.sin(slope));
      const across=radial(angle+Math.PI*.5,1,0).applyAxisAngle(d,R(-1.31,1.31));
      const out=vec().crossVectors(across,d);
      const centre=p.clone().addScaledVector(d,length*.55).sub(origin);
      const aspect=clamp((centre.x*sun.x+centre.z*sun.z)/width,-1,1);
      const exposure=clamp(.29+.59*ease(.18,.94,centre.y/h)+.29*aspect+R(-.12,.12),.12,1);
      const tint=leafColour.clone().multiplyScalar((.49+exposure*.68)*R(.8,1.25));
      const tile=conifer?9+Math.floor(rng()*4):thin?13+Math.floor(rng()*3):
        pop?6+Math.floor(rng()*3):Math.floor(rng()*6);
      log.sprays.push({p,across:across.multiplyScalar(length*R(.72,1.19)),dir:d.multiplyScalar(length),
        out:out.multiplyScalar(length),tint,tile,light:exposure,flex:R(.31,.76)*(conifer?.52:1)});
    };
    // Scaffold limbs start at actual trunk rings. Forks share endpoints
    // with the next order of wood; the last leafy shoots bend outwards.
    const count=(hero?(conifer?31:16):mid?(conifer?21:12):(conifer?13:8))-(small?2:0);
    const whorl=shrub?.04:conifer?(kind===2?.21:.205):pop?.21:R(.228,.362);
    const crown=R(.78,1.12);
    for(let j=0;j<count;j++){
      const t=(j+.55)/count;
      const a=direction+j*2.39996+twist*t+R(-.24,.24);
      const height=(whorl+t*(.92-whorl))*m;
      const at=Math.min(m-1,Math.max(1,Math.floor(height)));
      const p=nodes[at].clone().lerp(nodes[at+1],Math.max(0,height-at));
      const sideways=.91+.16*Math.cos(2*a+direction);
      const silhouette=conifer?(kind===2?.55+.49*Math.sin(Math.PI*t):1.-.79*t):
        pop?.51+.58*Math.sin(Math.PI*t):.43+.66*Math.sin((.1+t*.88)*Math.PI);
      const run=width*silhouette*sideways*R(.61,1.02);
      const rise=conifer?h*R(-.017,.050):h*(1-(p.y-y)/h)*R(.215,.627)*crown;
      const end=p.clone().add(radial(a,run*.833,rise));
      const thick=girth*(1.-.72*t)*R(.29,.59)*(conifer?.47:1);
      const parts=hero?4:mid?3:2;
      const limb=wood(p,end,thick,thick*.19,parts);
      const forks=hero?(conifer?3:5):mid?3:2;
      for(let k=0;k<forks;k++){
        const joint=limb[Math.min(parts,1+Math.floor(k*parts/forks))];
        const angle=a+(k%2?1:-1)*R(.24,1.29);
        const along=width*R(.14,.39)*(conifer?silhouette:1);
        const dy=h*(conifer?R(.006,.056):R(.033,.147))*(1-.46*t);
        const tip=joint.clone().add(radial(angle,along,dy));
        const split=wood(joint,tip,thick*R(.16,.34),Math.min(thick*.081,.015),hero?2:1);
        const shoots=hero?(small?4:6):mid?(small?3:5):(small?2:3);
        const size=h*(conifer?kind===2?.071:.13:pop?.124:shrub?.238:.141)*
          (hero?1:mid?1.23:1.65)*(small?1.13:1)*(conifer?1.-.39*t:1);
        for(let l=0;l<shoots;l++){
          const theta=angle+R(-1.78,1.78);
          const pitch=conifer?kind===2?R(.46,1.59):R(-.56,.61):
            pop?R(.23,1.74):R(-.71,1.45);
          const base=l%3===0?split[Math.floor(split.length/2)]:tip;
          const len=size*R(.73,1.28);
          if(hero&&l<2&&!small){
            const tail=base.clone().add(radial(theta,len*.29,Math.sin(pitch)*len*.27));
            wood(base,tail,.015,.006,1);
            spray(tail,theta,pitch,len*.87,l===0);
          }else spray(base,theta,pitch,len);
        }
      }
      if((hero||mid)&&rng()<.26&&!shrub){
        // A few shaded or broken branch ends extend beyond the green.
        const cut=limb[1].clone().add(radial(a+.87,run*.43,-.048*h));
        wood(limb[1],cut,thick*.25,.012,2);
      }
    }
    const tip=nodes[m];
    for(let i=0;i<7;i++)spray(tip,i*2.4,R(.29,1.7),h*R(.084,.166)*(conifer?.56:1));
  }
  finish(group,sharedMaterials=null){
    this.materials=sharedMaterials||{wood:bark(),leaves:leafMaterials(makeSprays(this.small))};
    const {wood,leaves}=this.materials;
    for(const batch of this.sectors.values())batch.finish(group,wood,leaves,this.small,!!sharedMaterials);
    this.sectors.clear();
  }
}
