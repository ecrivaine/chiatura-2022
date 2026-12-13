// Shared geometry helpers: instanced-box builder, ribbon extruder, lattice tower.
import * as THREE from 'three';

const _dummy = new THREE.Object3D();

// Millimetre-scale bevels need a constant physical radius, even on long,
// thin bars. Bake the batch into a single indexed mesh using the same local
// axes as BoxBatch. Keep section coordinates for paint wear near cut edges.
const profile = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3);
function roundedSections(items, material, bevel, shadow) {
  const src=profile.attributes.position, idx=profile.index.array;
  const count=src.count*items.length;
  const pos=new Float32Array(count*3), normal=new Float32Array(count*3);
  const local=new Float32Array(count*3), extent=new Float32Array(count*3);
  const uv=new Float32Array(count*2);
  const indices=count>65535?new Uint32Array(idx.length*items.length):new Uint16Array(idx.length*items.length);
  const p=new THREE.Vector3(), dir=new THREE.Vector3(), center=new THREE.Vector3();
  const rotation=new THREE.Euler(), q=new THREE.Quaternion();
  const axis = t => Math.abs(t)>.9 ? Math.sign(t) : 0;
  items.forEach(([x,y,z,sx,sy,sz,ry,rx,rz],j)=>{
    center.set(x,y,z);
    q.setFromEuler(rotation.set(rx,ry,rz));
    const r=Math.min(bevel,Math.min(sx,sy,sz)*.39);
    const start=j*src.count;
    for(let i=0;i<src.count;i++){
      const a=src.getX(i),b=src.getY(i),c=src.getZ(i);
      dir.set(axis(a),axis(b),axis(c)).normalize();
      p.set(Math.sign(a)*(sx/2-r),Math.sign(b)*(sy/2-r),Math.sign(c)*(sz/2-r)).addScaledVector(dir,r);
      const k=(start+i)*3;
      p.toArray(local,k);
      extent[k]=sx/2;extent[k+1]=sy/2;extent[k+2]=sz/2;
      p.applyQuaternion(q).add(center).toArray(pos,k);
      dir.applyQuaternion(q).toArray(normal,k);
      const nx=profile.attributes.normal.getX(i),ny=profile.attributes.normal.getY(i),nz=profile.attributes.normal.getZ(i);
      uv[(start+i)*2]=.5+(nx?-nx*local[k+2]/sz:(nz||1)*local[k]/sx);
      uv[(start+i)*2+1]=.5+(ny?-ny*local[k+2]/sz:local[k+1]/sy);
    }
    for(let i=0;i<idx.length;i++)indices[j*idx.length+i]=idx[i]+start;
  });
  const geo=new THREE.BufferGeometry();
  for(const [name,values] of Object.entries({position:pos,normal,sectionPoint:local,sectionHalf:extent,uv})){
    geo.setAttribute(name,new THREE.BufferAttribute(values,name==='uv'?2:3));
  }
  geo.setIndex(new THREE.BufferAttribute(indices,1));
  const mesh=new THREE.Mesh(geo,material);
  mesh.castShadow=shadow;
  mesh.receiveShadow=true;
  return mesh;
}

// Collect many oriented boxes -> one InstancedMesh (1 draw call).
export class BoxBatch {
  constructor() { this.items = []; }
  add(cx, cy, cz, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    this.items.push([cx, cy, cz, sx, sy, sz, ry, rx, rz]);
  }
  build(material, { shadow = true, bevel = 0 } = {}) {
    if(bevel>0)return roundedSections(this.items,material,bevel,shadow);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mesh = new THREE.InstancedMesh(geo, material, this.items.length);
    this.items.forEach((it, i) => {
      _dummy.position.set(it[0], it[1], it[2]);
      _dummy.rotation.set(it[7], it[6], it[8]);
      _dummy.scale.set(it[3], it[4], it[5]);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return mesh;
  }
}

// Same idea for cylinders (posts, pipes).
export class CylBatch {
  constructor(rTop = 1, rBot = 1, seg = 6) { this.items = []; this.rTop = rTop; this.rBot = rBot; this.seg = seg; }
  add(cx, cy, cz, r, h, ry = 0, rx = 0, rz = 0) {
    this.items.push([cx, cy, cz, r, h, ry, rx, rz]);
  }
  build(material, { shadow = true } = {}) {
    const geo = new THREE.CylinderGeometry(this.rTop, this.rBot, 1, this.seg);
    const mesh = new THREE.InstancedMesh(geo, material, this.items.length);
    this.items.forEach((it, i) => {
      _dummy.position.set(it[0], it[1], it[2]);
      _dummy.rotation.set(it[6], it[5], it[7]);
      _dummy.scale.set(it[3], it[4], it[3]);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return mesh;
  }
}

// Ribbon: extrude a 2D cross-section polyline (in local z/y) along +x.
export function ribbonGeometry(curve, xLen, xSegs = 1) {
  const pts = curve; // [[z, y], ...]
  const rows = pts.length;
  const cols = xSegs + 1;
  const positions = [];
  const indices = [];
  for (let c = 0; c < cols; c++) {
    const x = (c / xSegs) * xLen - xLen / 2;
    for (let r = 0; r < rows; r++) positions.push(x, pts[r][1], pts[r][0]);
  }
  for (let c = 0; c < xSegs; c++) {
    for (let r = 0; r < rows - 1; r++) {
      const a = c * rows + r, b = a + rows;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Lattice tower members appended into an existing BoxBatch.
export function latticeTower(batch, cx, cz, baseY, h, w, opts = {}) {
  const seg = opts.segH || 3.5;
  const n = Math.max(2, Math.round(h / seg));
  const t = opts.member || 0.16;
  // 4 legs
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    batch.add(cx + sx * w / 2, baseY + h / 2, cz + sz * w / 2, t, h, t);
  }
  for (let i = 0; i <= n; i++) {
    const y = baseY + (i / n) * h;
    // horizontal braces (4 sides)
    batch.add(cx, y, cz - w / 2, w, t, t);
    batch.add(cx, y, cz + w / 2, w, t, t);
    batch.add(cx - w / 2, y, cz, t, t, w);
    batch.add(cx + w / 2, y, cz, t, t, w);
    if (i < n) {
      const y2 = baseY + ((i + 0.5) / n) * h;
      const diagL = Math.hypot(w, h / n);
      const ang = Math.atan2(h / n, w) * (i % 2 ? 1 : -1);
      // X diagonals on the two z faces and two x faces (single diagonal per panel, alternating)
      batch.add(cx, y2, cz - w / 2, diagL, t * 0.9, t * 0.9, 0, 0, ang);
      batch.add(cx, y2, cz + w / 2, diagL, t * 0.9, t * 0.9, 0, 0, -ang);
      batch.add(cx - w / 2, y2, cz, t * 0.9, t * 0.9, diagL, 0, ang, 0);
      batch.add(cx + w / 2, y2, cz, t * 0.9, t * 0.9, diagL, 0, -ang, 0);
    }
  }
  if (opts.platform) {
    batch.add(cx, baseY + h + 0.15, cz, w * 1.7, 0.22, w * 1.7);
  }
}

export const MAT = {};
export function initSharedMaterials(T) {
  MAT.concrete = new THREE.MeshStandardMaterial({ map: T.concrete, roughness: 0.96 });
  MAT.plaster = new THREE.MeshStandardMaterial({ map: T.plaster, roughness: 0.94 });
  MAT.standRow = new THREE.MeshStandardMaterial({ map: T.standRow, roughness: 0.97 });
  MAT.rust = new THREE.MeshStandardMaterial({ map: T.rust, roughness: 0.88, metalness: 0.22 });
  MAT.rustDark = new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: 0.9, metalness: 0.25 });
  MAT.redLattice = new THREE.MeshStandardMaterial({ color: 0x8a3b26, roughness: 0.85, metalness: 0.3 });
  MAT.whiteMetal = new THREE.MeshStandardMaterial({ map: T.corrugated, roughness: 0.75, metalness: 0.15 });
  MAT.bluePipe = new THREE.MeshStandardMaterial({ color: 0x3a6da8, roughness: 0.6, metalness: 0.35 });
  MAT.whitePipe = new THREE.MeshStandardMaterial({ color: 0xd8d8d2, roughness: 0.6, metalness: 0.2 });
  MAT.darkSteel = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.7, metalness: 0.45 });
  MAT.glassDark = new THREE.MeshStandardMaterial({ color: 0x2a3238, roughness: 0.25, metalness: 0.6 });
  MAT.wood = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 });
}
