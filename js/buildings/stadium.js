// Temur Maghradze Stadium v2 — evidence-corrected orientation:
//   SOUTH = main stand: arched passage (arcade) at ground level, 22 rows above,
//           concrete shell roof + clerestory band + hanging ruined press box.
//   NORTH = open terracing "im Berghang": 20 grassy ruined rows, five
//           stair aisles, steel frame along the crest, hut at the west end.
//   4 rust-red lattice floodlight towers with big rectangular panel heads.
//   Georgian flag near the SE corner. Dugouts on the south touchline.
import { commentaryBox, crossingArches, terraceEnds, crest, highWindows, openStand, rows, touchline, weathered } from './stands.js';
import { terraceGrowth } from '../pioneers.js';
import { passage } from '../passage.js';
import { undercroft } from './undercroft.js';
import { buildGallery } from './gallery.js';
import { goals, dugouts } from './pitchSide.js';
import { lime,paving,fallenRender } from '../masonry.js';
import { scatterOnSteps } from './terraceDebris.js';
import { shortGrass, apronSurface } from '../turf.js';
import * as THREE from 'three';
import { BoxBatch, CylBatch, ribbonGeometry, latticeTower, MAT } from '../helpers.js';

// Solid slabs have a visible edge, with a worn shallow approach at
// either end instead of an abrupt cut from gravel to the arcade.
function arcadeThresholds(g,phys,surface,render){
  const concrete=new BoxBatch(),rims=new BoxBatch(),channels=new BoxBatch();
  concrete.add(0,.048,71.8,150,.344,7.6);
  for(const sign of [-1,1]){
    const angle=-sign*Math.atan2(.236,2.496);
    const span=Math.hypot(.236,2.496);
    phys.addRamp(sign*74.985,71.8,sign*77.48,71.8,1.958,.22,0);
    for(let i=-1;i<=1;i++){
      concrete.add(sign*76.22,-.019,71.8+i*1.299,span+.027,.244,1.295,0,0,angle);
    }
    for(const d of [-1,1]){
      rims.add(sign*75.67,.011,71.8+d*2.016,1.44,.298,.169,0,0,angle);
      rims.add(sign*75.038,.104,71.8+d*2.899,.151,.326,1.695);
      rims.add(sign*74.989,1.59,67.956,.101,3.18,.167);
    }
    // Recessed drain at the toe, flush with the gravel.
    channels.add(sign*77.293,.012,71.8,.162,.018,3.765);
    for(let i=-32;i<=32;i++)channels.add(sign*77.293,.029,71.8+.057*i,.17,.011,.018);
  }
  g.add(concrete.build(surface,{bevel:.009,shadow:false}),
    rims.build(render,{bevel:.015}),channels.build(MAT.darkSteel,{shadow:false}));
}

export function buildStadium(world) {
  const { scene, phys, T } = world;
  const g = new THREE.Group();
  g.name = 'stadium';

  const mkMat = (texture, rx, ry, extra = {}) => {
    const t = texture.clone();
    t.needsUpdate = true;
    t.repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, ...extra });
  };

  // ---------- pitch + apron ----------
  apronSurface(world,g);

  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(105, 70),
    new THREE.MeshStandardMaterial({ roughness: 1 })
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.set(0, 0.16, 0);
  pitch.receiveShadow = true;
  pitch.material.userData.finish='TURF';
  g.add(pitch);
  shortGrass(world,g);

  phys.addBox(-52.5,52.5,0,.16,-35,35,{solid:false});
  phys.addBox(-98,89,0,.1,-46,46,{solid:false});
  goals(g);

  // ---------- perimeter fence (rusty posts + pipe rails, gaps at corners) ----------
  const postBatch = new CylBatch(1, 1, 6);
  const railBatch = new BoxBatch();
  const fx = 57, fz = 40, GAP = 3.2;
  for (let x = -fx; x <= fx; x += 4) {
    if (Math.abs(x) > GAP) {
      postBatch.add(x, 0.75, -fz, 0.05, 1.3);
      postBatch.add(x, 0.75, fz, 0.05, 1.3);
    }
  }
  for (let z = -fz; z <= fz; z += 4) {
    if (Math.abs(z) > GAP) {
      postBatch.add(-fx, 0.75, z, 0.05, 1.3);
      postBatch.add(fx, 0.75, z, 0.05, 1.3);
    }
  }
  const segLenX = fx - GAP, segCX = GAP + segLenX / 2;
  const segLenZ = fz - GAP, segCZ = GAP + segLenZ / 2;
  for (const y of [0.7, 1.25]) {
    for (const s of [-1, 1]) {
      railBatch.add(s * segCX, y, -fz, segLenX, 0.09, 0.09);
      railBatch.add(s * segCX, y, fz, segLenX, 0.09, 0.09);
      railBatch.add(-fx, y, s * segCZ, 0.09, 0.09, segLenZ);
      railBatch.add(fx, y, s * segCZ, 0.09, 0.09, segLenZ);
    }
  }
  g.add(postBatch.build(MAT.rustDark, { shadow: false }));
  g.add(railBatch.build(MAT.bluePipe, { shadow: false }));
  for (const s of [-1, 1]) {
    phys.addBoxC(s * segCX, 0.65, -fz, segLenX, 1.3, 0.3, { walk: false });
    phys.addBoxC(s * segCX, 0.65, fz, segLenX, 1.3, 0.3, { walk: false });
    phys.addBoxC(-fx, 0.65, s * segCZ, 0.3, 1.3, segLenZ, { walk: false });
    phys.addBoxC(fx, 0.65, s * segCZ, 0.3, 1.3, segLenZ, { walk: false });
  }

  dugouts(g,phys);

  // ================= SOUTH main stand =================
  const S = { z0: 46, rows: 22, depth: 1.36, rise: 0.42, len: 150 };
  const south=rows(g,phys,1,S);
  terraceGrowth(world,g,S,1);
  terraceEnds(g,S,1);
  const sBack = S.z0 + S.rows * S.depth;                  // ≈ 75.9

  // front wall + rusty rail at the stand's foot
  const sFront = new THREE.Mesh(new THREE.BoxGeometry(S.len-9, 1.7, 0.5), MAT.concrete);
  sFront.position.set(0, 0.85, S.z0 - 0.4);
  sFront.material=weathered(0x847c70);sFront.receiveShadow=true;g.add(sFront);
  touchline(g,S.z0-.399);
  phys.addBoxC(0, 0.85, S.z0 - 0.4, S.len-9, 1.7, 0.5);

  // ---- ARCADE: arched passage under the stand (research: wander-lush/Merseburg) ----
  const AR = { z0: 68, z1: 75.6, y: 4.6, len: 150 };
  const plasterLong=lime(),plasterArch=lime(),floorLong=paving();

  arcadeThresholds(g,phys,floorLong,plasterArch);
  phys.addBox(-AR.len / 2, AR.len / 2, 0, 0.22, AR.z0, AR.z1, { solid: false });

  // inner (north) wall: plaster + oculi + timber shutters + VIP box partitions
  // Under-stand rooms. Two openings in each bay permit a genuine detour
  // out of sight of the arcade. There are no dead-end teleport triggers.
  const rooms=new BoxBatch(),roomFloors=new BoxBatch(),frames=new BoxBatch();
  const thickness=.45;
  const doorAxis=[];
  const bayLen=AR.len/22;
  for(const start of [0,4,8,12,16]){
    const first=-75+(start+.5)*bayLen,second=first+2*bayLen;
    doorAxis.push(first,second);
    const cx=(first+second)*.5,w=second-first+5.74;
    const roomWall=(x,y,z,sx,sy,sz)=>{
      rooms.add(x,y,z,sx,sy,sz);phys.addBoxC(x,y,z,sx,sy,sz,{walk:false});
    };
    if(start===12){
      const roofEdge=passage.sky+.02;
      for(const [lo,hi] of [[cx-w/2,passage.x-passage.half],[passage.x+passage.half,cx+w/2]]){
        roomWall((lo+hi)/2,1.87,60.58,hi-lo,3.74,.41);
        rooms.add((lo+hi)/2,3.796,64.08,hi-lo,.24,7.32);
      }
      rooms.add(passage.x,3.796,(67.74+roofEdge)/2,passage.half*2,.24,67.74-roofEdge);
    }else{
      roomWall(cx,1.87,60.58,w,3.74,.41);
      rooms.add(cx,3.796,64.08,w,.24,7.32);
    }
    roomFloors.add(cx,.104,64.08,w,.222,7.34);
    phys.addBoxC(cx,.103,64.08,w,.217,7.34,{solid:false});
    roomWall(cx,1.78,65.94,.33,3.56,3.37);
    for(const k of [-1,1]){
      roomWall(cx+k*(w/2-.185),1.86,64.16,.37,3.7,7.46);
    }
  }
  let cursor=-75;
  const solid=(x0,x1)=>{
    if(x1<=x0)return;
    phys.addBox(x0,x1,0,4.6,67.55,68,{walk:false});
  };
  for(const cx of doorAxis){
    solid(cursor,cx-1.26);
    cursor=cx+1.26;
    phys.addBoxC(cx,3.75,67.775,2.52,1.7,thickness,{walk:false});
    for(const k of [-1,1])frames.add(cx+1.251*k,1.522,67.791,.117,2.84,.527);
    frames.add(cx,2.89,67.791,2.67,.092,.534);
  }
  solid(cursor,75);
  g.add(roomFloors.build(floorLong,{shadow:false}),rooms.build(plasterLong,{bevel:.015,shadow:false}),frames.build(MAT.rustDark,{shadow:false}));
  const nArch=22,archW=bayLen;
  crossingArches(g,plasterArch,archW);
  buildGallery(g,plasterArch,archW,doorAxis);
  undercroft(world,g,plasterLong,floorLong);
  const trim=new BoxBatch();
  for(let i=0;i<22;i++){
    const x=-75+archW*i;
    trim.add(x,2.22,68.165,.52,4.44,.36);
    trim.add(x,4.374,71.81,.38,.44,7.5);
    for(const z of [68.33,74.82]){
      trim.add(x,3.91,z,.57,.49,.76);
      trim.add(x,4.08,z,.67,.16,.93);
      trim.add(x,.44,z,.66,.46,.76);
    }
  }
  g.add(trim.build(plasterArch,{shadow:false,bevel:.021}));
  // VIP box partitions (concrete stubs into the corridor)
  {
    const vip = new BoxBatch();
    for (let x = -45; x <= 45; x += 15) {
      if(doorAxis.some(a=>Math.abs(a-x)<2.1))continue;
      vip.add(x,.9,AR.z0+1.2,.3,1.8,2.4);
      phys.addBoxC(x,.9,AR.z0+1.2,.3,1.8,2.4,{walk:false});
    }
    g.add(vip.build(plasterArch,{bevel:.029}));
  }

  // outer (south) arch wall with real openings, facing road + railway
  {
    const shape = new THREE.Shape();
    shape.moveTo(-archW / 2, 0); shape.lineTo(archW / 2, 0);
    shape.lineTo(archW / 2, AR.y); shape.lineTo(-archW / 2, AR.y);
    shape.closePath();
    const hole = new THREE.Path();
    const aw = archW * 0.6, spring = 2.4, r = aw / 2;
    hole.moveTo(-aw / 2, 0); hole.lineTo(-aw / 2, spring);
    hole.absarc(0, spring, r, Math.PI, 0, true);
    hole.lineTo(aw / 2, 0);
    hole.closePath();
    shape.holes.push(hole);
    const archGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false });
    const archMesh = new THREE.InstancedMesh(archGeo, plasterArch, nArch);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < nArch; i++) {
      dummy.position.set(-AR.len / 2 + archW * (i + 0.5), 0, AR.z1 - 0.6);
      dummy.updateMatrix();
      archMesh.setMatrixAt(i, dummy.matrix);
      phys.addBoxC(-AR.len / 2 + archW * i, AR.y / 2, AR.z1 - 0.3, archW - aw, AR.y, 0.6);
    }
    phys.addBoxC(AR.len / 2, AR.y / 2, AR.z1 - 0.3, archW - aw, AR.y, 0.6);
    phys.addBoxC(0, spring + r + (AR.y - spring - r) / 2, AR.z1 - 0.3, AR.len, AR.y - spring - r, 0.6, { walk: false });
    archMesh.castShadow = true; archMesh.receiveShadow = true;
    g.add(archMesh);
  }
  // arcade ceiling (slab under the seating) + fill lights
  const arcCeil = new THREE.Mesh(new THREE.BoxGeometry(AR.len, 0.4, AR.z1 - AR.z0 + 0.8), plasterLong);
  arcCeil.position.set(0, AR.y + 0.2, (AR.z0 + AR.z1) / 2);
  g.add(arcCeil);
  // Through passage at both ends, large enough to walk side by side.
  const returns=new BoxBatch();
  for(const sx of [-1,1]){
    const x=sx*74.75;
    for(const z of [68.936,74.664]){
      returns.add(x,2.299,z,.52,4.6,1.872);
      phys.addBoxC(x,2.299,z,.52,4.6,1.872,{walk:false});
    }
    returns.add(x,3.918,71.8,.52,1.364,3.856);
  }
  g.add(returns.build(plasterArch,{bevel:.02,shadow:false}));
  fallenRender(g,world.quality.lowPower);
  // ---- back wall above the arcade, with clerestory band (photo 170949) ----
  {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(S.len, 3.6, 0.7), MAT.concrete);
    wall.position.set(0, AR.y + 1.8, sBack + 0.35);
    wall.castShadow = true; wall.receiveShadow = true;
    g.add(wall);
    phys.addBoxC(0, AR.y + 1.8, sBack + 0.35, S.len, 3.6, 0.7);
  }

  // ---- shell roof (curved ribbon + ribs) over the south stand ----
  {
    // pronounced swoop (photos 171011/171016): springs at the back wall,
    // crests high over the mid rows, dips at the leading edge
    const prof = (t) => 12.6 + Math.sin(t * Math.PI * 0.86) * 3.35 - t * 1.56;
    highWindows(g,sBack,prof);
    commentaryBox(g,phys,prof,sBack);
    const curve = [];
    const N = 13;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      curve.push([sBack + 0.8 - t * 27, prof(t)]);
    }
    const roof = new THREE.Mesh(ribbonGeometry(curve, S.len, 20),
      weathered(0xb1a896,'OLD_ROOF'));
    roof.castShadow = true;roof.receiveShadow=true;
    g.add(roof);
    const ribBatch = new BoxBatch();
    for (let x = -72; x <= 72; x += 8) {
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N;
        const z0 = sBack + 0.8 - t0 * 27, z1 = sBack + 0.8 - t1 * 27;
        const y0 = prof(t0) - 0.26, y1 = prof(t1) - 0.26;
        const len = Math.hypot(z1 - z0, y1 - y0);
        ribBatch.add(x, (y0 + y1) / 2, (z0 + z1) / 2, 0.329, 0.536, len + 0.082, 0, -Math.atan2(y1 - y0, z1 - z0), 0);
      }
    }
    g.add(ribBatch.build(weathered(0xb4ad9d),{bevel:.026}));
  }

  // ================= NORTH open stand =================
  const NN = { z0: 46, rows: 20, depth: 1.32, rise: 0.40, len: 146 };
  const north=rows(g,phys,-1,NN);
  scatterOnSteps(world,g,[[1,S,south],[-1,NN,north]]);
  terraceGrowth(world,g,NN,-1);
  terraceEnds(g,NN,-1);
  const nTop = 0.35 + NN.rows * NN.rise;                  // ≈ 8.35
  const nBack = -(NN.z0 + NN.rows * NN.depth);            // ≈ -72.4

  openStand(g,phys,NN);
  crest(g,nTop,nBack);
  for (const side of [-1,1]){
    for(const dir of [-1,1]){
      const cx=dir*(side<0?70.5:72.5);
      phys.addRamp(cx,43.8*side,cx,46.12*side,1.85,.1,.59);
      world.terraceFooting.ramps.push(phys.ramps[phys.ramps.length-1]);
      const ramp=new THREE.Mesh(new THREE.BoxGeometry(3.72,.16,2.38),MAT.concrete);
      ramp.rotation.x=-side*.206;ramp.position.set(cx,.271,side*44.97);
      ramp.receiveShadow=true;g.add(ramp);
    }
  }
  // skeletal steel frame along the crest (photos 171921/171143)
  {
    const skel = new BoxBatch();
    for (let x = -NN.len / 2 + 2; x <= NN.len / 2 - 2; x += 4.2) {
      skel.add(x, nTop + 1.5, nBack + 0.9, 0.14, 3.0, 0.14);
    }
    skel.add(0, nTop + 2.95, nBack + 0.9, NN.len - 4, 0.14, 0.14);
    skel.add(0, nTop + 1.7, nBack + 0.9, NN.len - 4, 0.1, 0.1);
    g.add(skel.build(MAT.rustDark, { shadow: false }));
  }
  // back retaining wall + end slopes
  const nBackWall = new THREE.Mesh(new THREE.BoxGeometry(NN.len, nTop + 0.6, 0.7), MAT.concrete);
  nBackWall.position.set(0, (nTop + 0.6) / 2, nBack - 0.35);
  g.add(nBackWall);
  phys.addBoxC(0, (nTop + 0.6) / 2, nBack - 0.35, NN.len, nTop + 0.6, 0.7);
  // small hut at the west end of the crest
  {
    const hut = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 3), mkMat(T.plaster, 1, 1));
    hut.position.set(-NN.len / 2 + 4, nTop + 1.2, nBack + 2.6);
    hut.castShadow = true;
    g.add(hut);
    const hutRoof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 3.6), MAT.rustDark);
    hutRoof.position.set(-NN.len / 2 + 4, nTop + 2.5, nBack + 2.6);
    g.add(hutRoof);
    phys.addBoxC(-NN.len / 2 + 4, nTop + 1.2, nBack + 2.6, 4, 2.4, 3, { walk: false });
  }

  // ---------- 4 floodlight towers with rectangular panel heads ----------
  const towerBatch = new BoxBatch();
  const panelBatch = new BoxBatch();
  for (const [tx, tz] of [[-88, -40], [88, -40], [-90, 42], [90, 42]]) {
    latticeTower(towerBatch, tx, tz, 0, 27, 2.2, {});
    const face = Math.atan2(-tx,-tz);
    // big rectangular lattice panel (photo 171016)
    const pw = 6.4, ph = 3.8;
    for (let row = 0; row <= 3; row++) {
      panelBatch.add(tx, 27.5 + (row * ph) / 3, tz, pw, 0.16, 0.16, face);
    }
    for (let k = -3; k <= 3; k++) {
      panelBatch.add(
        tx + Math.cos(face) * k * (pw / 6), 27.5 + ph / 2, tz - Math.sin(face) * k * (pw / 6),
        0.14, ph, 0.14, face
      );
    }
    // Real cantilever brackets tie the upper grid to the tower.
    const at=(u,h,v)=>new THREE.Vector3(tx+u*Math.cos(face)+v*Math.sin(face),h,
        tz-u*Math.sin(face)+v*Math.cos(face));
    const support=(p,r,w)=>{
      const dir=r.clone().sub(p);
      const rot=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize()));
      const mid=p.clone().lerp(r,.5);
      panelBatch.add(mid.x,mid.y,mid.z,w,dir.length(),w,rot.y,rot.x,rot.z);
    };
    for(const sign of [-1,1]){
      support(at(.88*sign,26.54,0),at(2.596*sign,27.5,0),.093);
      support(at(.72*sign,26.91,.35),at(.72*sign,31.25,-.021),.11);
      support(at(2.86*sign,27.48,-.76),at(2.84*sign,30.07,0),.069);
      const p=at(sign*2.847,27.39,-.399);
      panelBatch.add(p.x,p.y,p.z,.131,.104,1.063,face);
      const v=at(sign*.195,13.47,-1.22);
      towerBatch.add(v.x,v.y,v.z,.048,26.92,.048);
    }
    for(let rung=0;rung<66;rung++){
      const a=at(0,.53+rung*.404,-1.22);
      towerBatch.add(a.x,a.y,a.z,.428,.033,.034,face);
    }
    for(let j=0;j<9;j++){
      const a=at(0,27.427,-.752+j*.095);
      panelBatch.add(a.x,a.y,a.z,5.83,.038,.031,face);
    }
    for(let j=0;j<5;j++){
      const a=at(0,27.5+(j+.5)*ph/5,.004);
      panelBatch.add(a.x,a.y,a.z,pw,.043,.05,face);
    }
    for(let j=0;j<6;j++){
      const a=at((j-2.5)*pw/6,29.4,-.03);
      panelBatch.add(a.x,a.y,a.z,.038,ph,.051,face);
    }
    phys.addBoxC(tx, 14, tz, 2.8, 28, 2.8, { walk: false });
  }
  g.add(towerBatch.build(MAT.redLattice));
  g.add(panelBatch.build(MAT.redLattice, { shadow: false }));

  // ---------- Georgian flag near the SE corner (photo 171016) ----------
  {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 9, 8), MAT.whitePipe);
    pole.position.set(84, 4.5, 44);
    g.add(pole);
    const can = document.createElement('canvas');
    can.width = 128; can.height = 86;
    const c = can.getContext('2d');
    c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, 128, 86);
    c.fillStyle = '#c0392b';
    c.fillRect(56, 0, 16, 86); c.fillRect(0, 35, 128, 16);
    const bc = (bx, by) => {
      c.fillRect(bx - 7, by - 2.5, 14, 5); c.fillRect(bx - 2.5, by - 7, 5, 14);
    };
    bc(28, 18); bc(100, 18); bc(28, 68); bc(100, 68);
    const flagTex = new THREE.CanvasTexture(can);
    flagTex.colorSpace = THREE.SRGBColorSpace;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.45, 24, 12),
      new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.9 }));
    flag.position.set(84.045,8.89,44);
    g.add(flag);
    const {position:cloth,uv}=flag.geometry.attributes;
    world.updaters.push(t=>{
      for(let i=0;i<cloth.count;i++){
        const u=uv.getX(i),v=uv.getY(i);
        const wave=.134*Math.sin(u*9.76-t*3.45+v*.837)+.047*Math.cos(t*4.86-u*16.-v*2.);
        cloth.setXYZ(i,u*(2.168+.05*wave),1.45*(v-1)-u*u*.204+u*.32*wave,u*(.18+.17*Math.cos(t*.72)+wave));
      }
      cloth.needsUpdate=true;flag.geometry.computeVertexNormals();
    });
    phys.addBoxC(84, 4.5, 44, 0.4, 9, 0.4, { walk: false });
  }

  scene.add(g);
  return g;
}
