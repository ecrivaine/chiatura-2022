// Field equipment, after 17:10:11, 17:10:16 and 17:19:21.
// Local Y is always the actual level of the playing surface, in metres.
import * as THREE from 'three';
import { BoxBatch, CylBatch, MAT } from '../helpers.js';
import { shared } from '../daylight.js';

const steel=(colour,rough=.73)=>new THREE.MeshStandardMaterial({color:colour,roughness:rough,metalness:.21});
const originY=.16;
const frame=steel(0xe5e2d2),aluminium=steel(0xa6a498),enamel=steel(0x3976a3);
const ropeMaterial=()=>new THREE.ShaderMaterial({
  uniforms:shared,side:THREE.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  vertexShader:`
    varying vec2 knot;
    varying vec3 P;
    uniform float uClock;
    uniform vec3 uFootball;
    void main(){
      knot=uv;P=position;
      P.x+=.027*sin(uClock*.87+P.z*1.94+P.x)*sin(uv.y*3.141593/25.)*max(0.,1.-pow(abs(P.z)/3.66,2.));
      float push=1.-smoothstep(.07,.43,distance(P,uFootball));
      P.x+=.063*sign(P.x)*push*smoothstep(.13,.38,abs(P.x)-52.5);
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
  fragmentShader:`
    varying vec2 knot;
    varying vec3 P;
    void main(){
      vec2 cell=abs(fract(knot+.5)-.5);
      vec2 blur=max(vec2(.006),fwidth(knot)*.61);
      vec2 cover=(1.-smoothstep(max(vec2(0.),vec2(.021)-blur),.021+blur,cell))*min(vec2(1.),.044/blur);
      float thread=max(cover.x,cover.y);
      float point=1.-smoothstep(.025,.048+min(.088,blur.x),length(cell));
      float a=max(thread,point*min(1.,.06/blur.x));
      a=mix(a,.085,smoothstep(.54,1.32,max(blur.x,blur.y)));
      if(a<.012)discard;
      vec3 col=mix(vec3(.013,.114,.064),vec3(.061,.293,.143),.48+.33*sin(P.y*2.74)+.19*cos(P.z*12.));
      col*=.53+.52*smoothstep(.11,.72,P.y);
      gl_FragColor=vec4(col,.94*a);
    }`
});

// A curved rear net joins two triangular returns. The rear corners
// share the same edge samples, so the mesh stays tied to its frame.
function net(s){
  const positions=[],uv=[],index=[];
  function surface(cols,rows,fn){
    const start=positions.length/3;
    for(let i=0;i<=rows;i++){
      for(let j=0;j<=cols;j++){
        const u=j/cols,v=i/rows;
        const [x,y,z,w]=fn(u,v);
        positions.push(s*x,originY+y-.046*(1-y/2.44),z);
        uv.push(w,i);
        if(i<rows&&j<cols){
          const k=start+i*(cols+1)+j;
          index.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);
        }
      }
    }
  }
  const depth=v=>1.97*v+.32*Math.sin(Math.PI*v);
  const edge=v=>3.66+.07*v;
  surface(58,25,(u,v)=>{
    const centre=Math.sin(Math.PI*u),loose=centre*Math.sin(v*Math.PI);
    const sag=.108*loose+.033*loose*Math.sin(u*18.);
    return [52.5+depth(v)+.22*loose,2.44*(1-v)-sag,(2*u-1)*edge(v),u*58];
  });
  for(const k of [-1,1]){
    surface(18,25,(u,v)=>[52.5+u*depth(v),2.44*(1-v),
      k*(3.66+.07*v*u+.034*Math.sin(Math.PI*u)*v*(1-v)),u*depth(v)*7.82]);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  return geometry;
}

const axis=new THREE.Vector3(0,1,0),delta=new THREE.Vector3(),quat=new THREE.Quaternion(),angle=new THREE.Euler();
export function beam(batch,a,b,r){
  delta.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  const h=delta.length();quat.setFromUnitVectors(axis,delta.normalize());angle.setFromQuaternion(quat);
  batch.add((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,h+.002,angle.y,angle.x,angle.z);
}

export function goals(group){
  const posts=new CylBatch(1,1,18),braces=new CylBatch(1,1,8),bolts=new BoxBatch(),ties=new CylBatch(1,1,10);
  const rope=ropeMaterial();
  for(const s of [-1,1]){
    const x=s*52.5,y=originY+2.44;
    for(const k of [-1,1]){
      const z=k*3.66;
      posts.add(x,originY+1.22,z,.059,2.44);
      braces.add(x,.241,z,.073,.185);
      bolts.add(x,.168,z,.238,.023,.227);
      for(const dx of [-.081,.081])for(const dz of [-.079,.079])braces.add(x+dx,.184,z+dz,.014,.013);
      // The separate slim tie-off poles extend past the edge of the net.
      posts.add(x+2.09*s,1.391,4.18*k,.024,2.55);
      beam(braces,[x,.152,z],[x+1.97*s,.116,3.73*k],.018);
      for(let j=0;j<12;j++)ties.add(x,originY+.079+j*.202,z,.061,.013);
      for(const t of [.148,.96])beam(braces,[x+1.97*s*t+.32*s*Math.sin(t*Math.PI),y-2.44*t,z+.07*t*k],
        [x+2.09*s,y-2.43*t,4.18*k],.005);
    }
    beam(posts,[x,y,-3.72],[x,y,3.72],.06);
    beam(braces,[x+1.97*s,.116,-3.73],[x+1.97*s,.116,3.73],.019);
    for(let j=0;j<=29;j++)ties.add(x,y,-3.66+j*7.32/29,.062,.015,0,Math.PI/2);
    const yarn=new THREE.Mesh(net(s),rope);
    yarn.name=s>0?'east goal net':'west goal net';
    group.add(yarn);
  }
  group.add(posts.build(frame),braces.build(aluminium),bolts.build(MAT.rustDark,{shadow:false}),
    ties.build(steel(0x507453),{shadow:false}));
}

export function dugouts(group,phys){
  const tubes=new CylBatch(),struts=new BoxBatch(),wood=new BoxBatch(),joints=new CylBatch();
  const shell=new THREE.MeshStandardMaterial({color:0x3f83bb,roughness:.58,metalness:.18,side:THREE.DoubleSide});
  shell.userData.finish='ENAMEL';
  const screens=new THREE.MeshPhysicalMaterial({color:0x5988ab,roughness:.79,transparent:true,opacity:.47,
    side:THREE.DoubleSide,depthWrite:false});
  const profile=[[43.48,.135],[43.48,1.07],[43.431,1.42],[43.19,1.87],[42.86,2.19],
    [42.44,2.43],[41.9,2.527],[41.32,2.539],[40.92,2.485]];
  for(const cx of [-16,16]){
    const p=[],ix=[];
    for(let i=0;i<profile.length;i++){
      const [z,y]=profile[i];
      p.push(cx-3,y,z,cx+3,y,z);
      const k=i*2;
      if(i)ix.push(k-2,k,k-1,k-1,k,k+1);
      if([0,1,4,6,8].includes(i))struts.add(cx,y-.022,z,6.12,.055,.06);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();
    const awning=new THREE.Mesh(g,shell);awning.name='team shelter';awning.castShadow=true;awning.receiveShadow=true;
    group.add(awning);
    for(let r=0;r<7;r++){
      const x=cx-3+r;
      for(let j=1;j<profile.length;j++){
        const [z,y]=profile[j],[z0,y0]=profile[j-1];
        beam(tubes,[x,y0,z0],[x,y,z],r%3?.023:.039);
        if(j%2===0)joints.add(x,y+.018,z,.014,.058);
      }
      if(r%3===0){
        struts.add(x,1.267,41.021,.063,2.31,.063);
        struts.add(x,.48,42.14,.05,.05,2.59);
        struts.add(x,.147,42.14,.069,.08,2.65);
        struts.add(x,.349,42.71,.07,.49,.065);
        struts.add(x,.71,43.02,.055,1.08,.066,0,.196);
        for(const z of [41.02,43.46])struts.add(x,.122,z,.192,.05,.173);
      }
    }
    const end=new THREE.Shape();
    end.moveTo(40.992,.174);
    for(const [z,y] of profile)end.lineTo(z,y);
    end.closePath();
    for(const s of [-1,1]){
      const panel=new THREE.Mesh(new THREE.ShapeGeometry(end),screens);
      panel.rotation.y=-Math.PI/2;panel.position.x=cx+3*s;
      group.add(panel);
    }
    for(let l=0;l<4;l++)wood.add(cx,.563,42.29+.14*l,5.84,.062,.128);
    for(let l=0;l<3;l++)wood.add(cx,.792+.158*l,42.946+.032*l,5.84,.135,.062,0,.19);
    phys.addBoxC(cx,1.2,42.6,6,2.4,2.4,{walk:false});
  }
  group.add(tubes.build(aluminium),struts.build(enamel,{bevel:.008}),wood.build(MAT.wood,{bevel:.009}),
    joints.build(MAT.rustDark,{shadow:false}));
}
