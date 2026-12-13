// Zone A v2: gate + fence + red lattice tower + level crossing + apartments,
// plus Zone E: the fenced green turf pitch AND the faded red basketball court.
import { buildEntrance } from './entrance.js';
import { outside } from '../hoops.js';
import { Fabrication,paint } from './fabrication.js';
import { mulberry32 } from '../util.js';
import {lime} from '../masonry.js';
import * as THREE from 'three';
import { BoxBatch, CylBatch, latticeTower, MAT } from '../helpers.js';

export function buildGate(world) {
  const { scene, phys, terrain, T } = world;
  const g = new THREE.Group();
  g.name = 'gate';

  buildEntrance(world, g);

  // ---- red lattice tower just south of the gate (street view A_85) ----
  const tB = new BoxBatch();
  latticeTower(tB, 158, 42, 0, 24, 1.9, {});
  tB.add(158, 25.3, 42, 0.14, 2.6, 0.14);
  g.add(tB.build(MAT.redLattice));
  phys.addBoxC(158, 12, 42, 2.4, 24, 2.4, { walk: false });

  // ---- guard hut ----
  const hut = new THREE.Mesh(new THREE.BoxGeometry(3, 2.6, 3), lime());
  hut.position.set(176.5, 1.3, 27.5);
  hut.castShadow=hut.receiveShadow=true;
  g.add(hut);
  const hutRoof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 3.6), MAT.rustDark);
  hutRoof.position.set(176.5, 2.7, 27.5);
  g.add(hutRoof);
  phys.addBoxC(176.5, 1.5, 27.5, 3, 3, 3);

  const trim=new BoxBatch(), glass=new BoxBatch();
  for(const z of [26.95,28.05]){
    glass.add(178.015,1.538,z,.05,1.15,.938);
    for(const k of [-1,0,1])trim.add(178.058,1.539,z+k*.471,.063,1.18,.055);
  }
  for(const y of [.95,1.74,2.103])trim.add(178.071,y,27.5,.092,.059,2.19);
  glass.add(176.6,1.127,25.98,1.03,2.24,.065);
  // Window sill, door jambs, stone threshold and zinc downpipe.
  const coping=new BoxBatch(),fittings=new CylBatch(1,1,10);
  coping.add(178.104,.916,27.5,.282,.095,2.35);
  coping.add(176.6,.083,25.69,1.43,.166,.639);
  coping.add(176.6,.163,25.85,1.26,.072,.316);
  for(const s of [-1,1]){
    trim.add(176.6+s*.553,1.125,25.928,.081,2.25,.138);
    trim.add(176.165,1.07+s*.72,25.927,.139,.079,.071);
    trim.add(178.061,1.023,27.5+s*.944,.16,.192,.045);
  }
  trim.add(176.6,2.27,25.949,1.187,.091,.178);
  trim.add(176.6,.248,25.943,.971,.152,.029);
  trim.add(176.986,1.065,25.911,.078,.221,.044);
  fittings.add(176.977,1.09,25.861,.019,.115,0,Math.PI/2);
  fittings.add(176.921,1.09,25.812,.016,.138,0,0,Math.PI/2);
  fittings.add(177.89,1.401,25.82,.051,2.542);
  for(const y of [.374,1.64,2.37]){
    fittings.add(177.89,y,25.82,.058,.036);
    trim.add(177.89,y,25.913,.138,.028,.189);
  }
  trim.add(176.5,2.638,25.812,3.655,.129,.129);
  g.add(coping.build(MAT.concrete,{bevel:.015}),fittings.build(MAT.rustDark,{shadow:false}),
    trim.build(MAT.rustDark,{bevel:.007}),glass.build(MAT.glassDark));
  // ---- level crossing NE of the gate (Merseburg: "unbeschrankter Bahnübergang") ----
  {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(7, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: 0x6a5a44, roughness: 1 }));
    const cy = terrain.heightAt(248, -1);
    deck.position.set(248, cy + 0.22, -1);
    deck.rotation.y = 0.75;
    g.add(deck);
    // St Andrew's cross sign
    const signB = new BoxBatch();
    signB.add(243, 1.5, 4.5, 0.09, 3.0, 0.09);
    signB.add(243, 2.75, 4.5, 1.2, 0.18, 0.05, 0, 0, 0.6);
    signB.add(243, 2.75, 4.5, 1.2, 0.18, 0.05, 0, 0, -0.6);
    g.add(signB.build(MAT.whitePipe, { shadow: false }));
  }

  // ---- apartment blocks outside the gate ----
  const aptMat = new THREE.MeshStandardMaterial({ map: T.apartment, roughness: 0.95 });
  for (const [ax, az, ry, len] of [[225, -48, 0.5, 34], [258, -14, 0.75, 30]]) {
    const y0 = terrain.heightAt(ax, az);
    const apt = new THREE.Mesh(new THREE.BoxGeometry(len, 15.5, 11), aptMat);
    apt.position.set(ax, y0 + 7.75, az);
    apt.rotation.y = ry;
    apt.castShadow = true; apt.receiveShadow = true;
    g.add(apt);
    const roofA = new THREE.Mesh(new THREE.BoxGeometry(len + 1, 0.4, 12), MAT.concrete);
    roofA.position.set(ax, y0 + 15.7, az);
    roofA.rotation.y = ry;
    g.add(roofA);
    phys.addBoxC(ax, y0 + 7.75, az, len, 15.5, 11, { walk: false });
  }
  // small pale service building at the stadium's east end (photo 171921)
  {
    const svc = new THREE.Mesh(new THREE.BoxGeometry(12, 5.4, 8), MAT.plaster);
    const y0 = terrain.heightAt(120, -34);
    svc.position.set(120, y0 + 2.7, -34);
    svc.rotation.y = 0.1;
    svc.castShadow = true;
    g.add(svc);
    const svcRoof = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.25, 8.8), MAT.rustDark);
    svcRoof.position.set(120, y0 + 5.5, -34);
    svcRoof.rotation.y = 0.1;
    g.add(svcRoof);
    phys.addBoxC(120, y0 + 2.7, -34, 12, 5.4, 8, { walk: false });
  }

  // ================= Zone E: the two outdoor courts =================
  // --- green turf mini pitch in red cage (SSW of the sports building) ---
  const E = { x0: -152, x1: -112, z0: 18, z1: 42 };
  const turfCan = document.createElement('canvas');
  turfCan.width = 256; turfCan.height = 256;
  const tc = turfCan.getContext('2d');
  tc.fillStyle = '#4a9a52'; tc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    tc.fillStyle = `rgba(${40 + Math.random() * 40 | 0},${130 + Math.random() * 50 | 0},${60 + Math.random() * 30 | 0},0.4)`;
    tc.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const turfTex = new THREE.CanvasTexture(turfCan);
  turfTex.colorSpace = THREE.SRGBColorSpace;
  turfTex.wrapS = turfTex.wrapT = THREE.RepeatWrapping;
  turfTex.repeat.set(6, 4);
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(E.x1 - E.x0, E.z1 - E.z0),
    new THREE.MeshStandardMaterial({ map: turfTex, roughness: 1 }));
  turf.rotation.x = -Math.PI / 2;
  turf.position.set((E.x0 + E.x1) / 2, 0.14, (E.z0 + E.z1) / 2);
  turf.receiveShadow = true;
  g.add(turf);
  const lineB = new BoxBatch();
  lineB.add((E.x0 + E.x1) / 2, 0.16, E.z0 + 2, E.x1 - E.x0 - 4, 0.01, 0.12);
  lineB.add((E.x0 + E.x1) / 2, 0.16, E.z1 - 2, E.x1 - E.x0 - 4, 0.01, 0.12);
  lineB.add(E.x0 + 2, 0.16, (E.z0 + E.z1) / 2, 0.12, 0.01, E.z1 - E.z0 - 4);
  lineB.add(E.x1 - 2, 0.16, (E.z0 + E.z1) / 2, 0.12, 0.01, E.z1 - E.z0 - 4);
  g.add(lineB.build(MAT.whitePipe, { shadow: false }));

  const redMat = new THREE.MeshStandardMaterial({ color: 0xa03a2e, roughness: 0.6, metalness: 0.3 });
  const postB = new CylBatch(1, 1, 6);
  const frameB = new BoxBatch();
  const FH = 3.2;
  const clMat = new THREE.MeshStandardMaterial({
    map: T.chainlink, transparent: true, side: THREE.DoubleSide, alphaTest: 0.15, roughness: 0.8, metalness: 0.4,
  });
  const mkFence = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ang = Math.atan2(z1 - z0, x1 - x0);
    const n = Math.round(len / 4);
    for (let i = 0; i <= n; i++) {
      postB.add(x0 + (x1 - x0) * (i / n), FH / 2 + 0.1, z0 + (z1 - z0) * (i / n), 0.05, FH);
    }
    frameB.add((x0 + x1) / 2, FH + 0.05, (z0 + z1) / 2, len, 0.09, 0.09, -ang);
    frameB.add((x0 + x1) / 2, 0.35, (z0 + z1) / 2, len, 0.09, 0.09, -ang);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, FH - 0.3), clMat);
    mesh.position.set((x0 + x1) / 2, FH / 2 + 0.05, (z0 + z1) / 2);
    mesh.rotation.y = -ang;
    g.add(mesh);
    phys.addBoxC((x0 + x1) / 2, FH / 2, (z0 + z1) / 2, Math.max(Math.abs(x1 - x0), 0.25), FH, Math.max(Math.abs(z1 - z0), 0.25), { walk: false });
  };
  mkFence(E.x0, E.z0, E.x1, E.z0);
  mkFence(E.x0, E.z1, E.x1, E.z1);
  mkFence(E.x0, E.z0, E.x0, E.z1);
  mkFence(E.x1, E.z0, E.x1, 26);      // entrance gap on the east side z 26..32
  mkFence(E.x1, 32, E.x1, E.z1);
  g.add(postB.build(redMat, { shadow: false }));
  g.add(frameB.build(redMat, { shadow: false }));

  const goalB = new CylBatch(1, 1, 6);
  for (const gx of [E.x0 + 4, E.x1 - 4]) {
    goalB.add(gx, 1.0, 27, 0.05, 2.0);
    goalB.add(gx, 1.0, 33, 0.05, 2.0);
    goalB.add(gx, 2.0, 30, 0.05, 6.2, 0, Math.PI / 2, 0);
  }
  g.add(goalB.build(MAT.whitePipe, { shadow: false }));

  // --- faded red basketball court (towards the river, NE of the head bldg) ---
  {
    const R=outside.bounds,rand=mulberry32(320040);
    const structure=new Fabrication(),bracket=paint(0x533f33,'STEEL'),stripe=paint(0x773c2b,'ENAMEL');
    const plank=paint(0xd2ceaf,'ENAMEL');
    const box=(...a)=>structure.box(...a);
    const can = document.createElement('canvas');
    can.width=1152;can.height=768;
    const c=can.getContext('2d');
    c.fillStyle='#915044';c.fillRect(0,0,1152,768);
    c.scale(48,48);
    c.lineWidth=.068;c.strokeStyle='rgba(237,223,195,.77)';
    c.strokeRect(.69,1,22.62,14);
    c.beginPath();c.moveTo(12,1);c.lineTo(12,15);c.stroke();
    c.beginPath();c.arc(12,8,1.79,0,Math.PI*2);c.stroke();
    for(const start of [0,24]){
      c.save();c.translate(start,8);if(start)c.scale(-1,1);
      c.fillStyle='rgba(99,45,39,.32)';c.fillRect(.69,-2.36,5.13,4.72);
      c.strokeRect(.69,-2.36,5.13,4.72);
      c.beginPath();c.arc(5.82,0,1.72,-Math.PI/2,Math.PI/2);c.stroke();
      c.setLineDash([.284,.23]);
      c.beginPath();c.arc(5.82,0,1.72,Math.PI/2,Math.PI*1.5);c.stroke();c.setLineDash([]);
      const basket=1.85*24/(R.x1-R.x0);
      c.beginPath();c.moveTo(.69,-6.22);c.lineTo(basket,-6.22);
      c.arc(basket,0,6.22,-Math.PI/2,Math.PI/2);c.lineTo(.69,6.22);c.stroke();
      c.restore();
    }
    c.setTransform(1,0,0,1,0,0);
    for(let i=0;i<4317;i++){
      c.fillStyle=i%3?'rgba(94,55,39,.081)':'rgba(206,155,126,.061)';
      c.beginPath();c.ellipse(1152*rand(),768*rand(),8+rand()*17,2+rand()*5,rand()*1.23,0,7);c.fill();
    }
    for(let i=0;i<68564;i++){
      c.fillStyle=i%4?'rgba(74,42,29,.245)':'rgba(236,192,144,.283)';
      c.fillRect(rand()*1152,rand()*768,rand()*2.3+.3,rand()*2.1+.4);
    }
    const tex = new THREE.CanvasTexture(can);tex.anisotropy=8;
    tex.colorSpace = THREE.SRGBColorSpace;
    const court = new THREE.Mesh(new THREE.PlaneGeometry(R.x1 - R.x0, R.z1 - R.z0),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
    court.rotation.x = -Math.PI / 2;
    court.position.set((R.x0 + R.x1) / 2, outside.floor, (R.z0 + R.z1) / 2);
    phys.addBoxC(court.position.x,.052,court.position.z,R.x1-R.x0,.156,R.z1-R.z0,{solid:false});
    court.receiveShadow = true;
    g.add(court);
    // The riverside hoops are lower and have bare rims.
    for(const goal of outside.goals){
      const {pole:hx,side:s,board,halfWidth:w,z,y}=goal;
      structure.cyl(bracket,hx,1.8,z,.083,3.6);
      box(bracket,hx,.174,z,.346,.088,.348);
      box(plank,board,(goal.low+goal.high)/2,z,2*goal.halfDepth,goal.high-goal.low,2*w);
      const face=board+s*.044;
      for(const k of [-1,1]){
        structure.link(bracket,[hx,2.38,z],[board-s*.065,2.783,z+k*.45],.022);
        box(bracket,board-s*.055,3,z+k*.47,.048,.926,.05);
        box(bracket,hx+s*.151,3+k*.321,z,.326,.051,.062);
        box(bracket,board-s*.068,3+k*.321,z,.053,.059,1.03);
        box(stripe,face,y+.222,z+k*.283,.011,.458,.034);
        box(stripe,face,y+.222+k*.216,z,.012,.031,.594);
        box(bracket,face,y+.301,z+k*.704,.024,.042,.042);
      }
      box(bracket,face,y-.018,z,.077,.169,.191);
      box(bracket,board+.102*s,y-.007,z,.207,.04,.096);
      const hoop=new THREE.Mesh(new THREE.TorusGeometry(goal.radius,goal.tube,8,32),stripe);
      hoop.rotation.x=Math.PI/2;hoop.position.set(goal.x,y,z);g.add(hoop);
      phys.addBoxC(hx,1.8,z,.26,3.6,.26,{walk:false});
    }
    structure.flush(g,{bevel:.006,shadow:false});
  }

  scene.add(g);
  return g;
}
