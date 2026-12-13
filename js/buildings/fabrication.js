// Static ironwork, rolling stock and cable-car hardware. World-space parts
// with the same finish share one draw, even on the articulated carriers.
import * as THREE from 'three';
import { BoxBatch, CylBatch } from '../helpers.js';

const up = new THREE.Vector3(0,1,0), delta = new THREE.Vector3();
const rotation = new THREE.Quaternion(), angles = new THREE.Euler();

export function paint(color,finish='STEEL',roughness=.81) {
  const m=new THREE.MeshStandardMaterial({color,roughness,metalness:finish==='MASONRY'||finish==='SILO'||finish==='ORE'?0:.21});
  m.userData.finish=finish;
  return m;
}

export class Fabrication {
  constructor() {
    this.boxes=new Map();
    this.round=new Map();
  }
  box(m,...args) {
    if(!this.boxes.has(m))this.boxes.set(m,new BoxBatch());
    this.boxes.get(m).add(...args);
  }
  cyl(m,...args) {
    if(!this.round.has(m))this.round.set(m,new CylBatch(1,1,10));
    this.round.get(m).add(...args);
  }
  link(m,a,b,size,depth=0) {
    delta.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=delta.length();
    if(length<.0001)return;
    rotation.setFromUnitVectors(up,delta.normalize());
    angles.setFromQuaternion(rotation);
    const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5,z=(a[2]+b[2])*.5;
    if(depth)this.box(m,x,y,z,size,length+.006,depth,angles.y,angles.x,angles.z);
    else this.cyl(m,x,y,z,size,length+.004,angles.y,angles.x,angles.z);
  }
  flush(group,{shadow=true,bevel=0}={}) {
    for(const [m,b] of this.boxes)group.add(b.build(m,{shadow,bevel}));
    for(const [m,b] of this.round)group.add(b.build(m,{shadow}));
  }
}

// Combine small moving assemblies into one indexed, vertex-coloured mesh.
// A separate transform is kept for the carrier carriage and hanging skip.
export function collapse(parts,material) {
  const pos=[],normal=[],color=[],indices=[];
  const vp=new THREE.Vector3(),vn=new THREE.Vector3(),nm=new THREE.Matrix3();
  parts.updateMatrixWorld(true);
  const mat=new THREE.Matrix4(), inst=new THREE.Matrix4(), tint=new THREE.Color();
  parts.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {position:p,normal:n,color:c}=mesh.geometry.attributes;
    const index=mesh.geometry.index;
    for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
      mat.copy(mesh.matrixWorld);
      tint.copy(mesh.material.color);
      if(mesh.isInstancedMesh) {
        mesh.getMatrixAt(i,inst);mat.multiply(inst);
        if(mesh.instanceColor)tint.multiply(new THREE.Color().fromBufferAttribute(mesh.instanceColor,i));
      }
      nm.getNormalMatrix(mat);
      const base=pos.length/3;
      for(let j=0;j<p.count;j++){
        vp.fromBufferAttribute(p,j).applyMatrix4(mat);
        vn.fromBufferAttribute(n,j).applyNormalMatrix(nm);
        pos.push(vp.x,vp.y,vp.z);normal.push(vn.x,vn.y,vn.z);
        color.push(tint.r*(c?c.getX(j):1),tint.g*(c?c.getY(j):1),tint.b*(c?c.getZ(j):1));
      }
      for(let k=0;k<(index?index.count:p.count);k++)indices.push(base+(index?index.getX(k):k));
    }
  });
  const geo=new THREE.BufferGeometry();
  for(const [key,values] of Object.entries({position:pos,normal,color}))
    geo.setAttribute(key,new THREE.Float32BufferAttribute(values,3));
  geo.setIndex(indices);
  material.vertexColors=true;
  return new THREE.Mesh(geo,material);
}
