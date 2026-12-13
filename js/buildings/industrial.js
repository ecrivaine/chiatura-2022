// Photo survey, 17:31–17:38. Sorting plant, rail loading bins and haulage.
import { buildYardFloor } from './yardFloor.js';
import { buildLoader } from './loader.js';
import { buildWagons, permanentWay } from './wagons.js';
import * as THREE from 'three';
import { BoxBatch, CylBatch, MAT } from '../helpers.js';
import { mulberry32 } from '../util.js';
import { MINE } from '../config.js';
import { buildTracks } from './tracks.js';

import { buildTEM2, platformSteps } from './shunter.js';

export function buildIndustrial(world) {
  const { scene, phys, terrain, T } = world;
  const g = new THREE.Group();
  g.name = 'industrial';
  const rng = mulberry32(1717);

  // ---- rails ----
  buildTracks(g,world);
  const detail=new THREE.Group();
  detail.name='mine yard';
  g.add(detail);
  world.updaters.push(()=>{
    const p=world.camera.position;
    detail.visible=Math.abs(p.x+323)<242&&Math.abs(p.z-45)<270;
  });
  buildYardFloor(world,detail);
  buildWagons(world,detail);
  permanentWay(world,detail);
  buildLoader(world,detail);

  // ---- locomotives ----
  MINE.locomotives.forEach(([x,z],i)=>{
    const locomotive=buildTEM2(T,i===0);
    const base=terrain.heightAt(x,z)+.232;
    locomotive.position.set(x,base,z);
    locomotive.rotation.y=i===0?Math.PI:0;
    detail.add(locomotive);
    phys.addBoxC(x,base+2.2,z,17,4.4,3.4);
  });
  // Side steps up to the walkable footplate.
  platformSteps(detail,phys);

  // ================= WASHING PLANT MAIN BUILDING =================
  // The processing block is inland of the rail-side loading house.
  const P = { x0: -368, x1: -334, z0: -18, z1: 4, top: 16 };
  {
    const mat = new THREE.MeshStandardMaterial({ map: T.emptyFacade, roughness: 1, color: 0xb2ac9e });
    const body = new THREE.Mesh(new THREE.BoxGeometry(P.x1 - P.x0, P.top, P.z1 - P.z0), mat);
    body.position.set((P.x0 + P.x1) / 2, P.top / 2, (P.z0 + P.z1) / 2);
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    phys.addBoxC((P.x0 + P.x1) / 2, P.top / 2, (P.z0 + P.z1) / 2, P.x1 - P.x0, P.top, P.z1 - P.z0);
    // lower annex
    const annex = new THREE.Mesh(new THREE.BoxGeometry(18, 8, 14), mat);
    annex.position.set(P.x0 - 9, 4, -4);
    annex.castShadow = true;
    g.add(annex);
    phys.addBoxC(P.x0 - 9, 4, -4, 18, 8, 14, { walk: false });
    const gantry=new BoxBatch();
    for(const side of [-1,1]){
      const z=side<0?P.z0:P.z1;
      gantry.add(-351,16.99,z,34.1,.07,.072);
      for(let x=P.x0;x<=P.x1;x+=2)gantry.add(x,16.5,z,.064,1,.072);
    }
    g.add(gantry.build(MAT.rustDark,{shadow:false}));
  }

  // ---- twin thickener rings (thumbnail) ----
  for (const [tx, tz, r] of [[-310, -42, 10], [-336, -52, 9]]) {
    const y0 = terrain.heightAt(tx, tz);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.4, 26, 1, true), MAT.concrete);
    ring.material = ring.material.clone();
    ring.material.side = THREE.DoubleSide;
    ring.position.set(tx, y0 + 1.2, tz);
    ring.castShadow = true;
    g.add(ring);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 3.2, 10), MAT.concrete);
    pillar.position.set(tx, y0 + 1.6, tz);
    g.add(pillar);
    // walkway beam across
    const beam = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.2, 0.8), MAT.rustDark);
    beam.position.set(tx, y0 + 2.5, tz);
    beam.rotation.y = rng() * 3;
    g.add(beam);
    phys.addBoxC(tx, y0 + 1.2, tz - r, r * 2, 2.4, 0.5, { walk: false });
    phys.addBoxC(tx, y0 + 1.2, tz + r, r * 2, 2.4, 0.5, { walk: false });
    phys.addBoxC(tx - r, y0 + 1.2, tz, 0.5, 2.4, r * 2, { walk: false });
    phys.addBoxC(tx + r, y0 + 1.2, tz, 0.5, 2.4, r * 2, { walk: false });
  }

  // ---- steel skeleton hall (rusty frame, roofless — thumbnail) ----
  {
    const sx = -398, sz = -12, L = 24, D = 14, H = 13;
    const y0 = terrain.heightAt(sx, sz);
    const skel = new BoxBatch();
    for (let ix = 0; ix <= 4; ix++) {
      for (const dz of [-D / 2, D / 2]) {
        skel.add(sx - L / 2 + (ix * L) / 4, y0 + H / 2, sz + dz, 0.35, H, 0.35);
      }
      skel.add(sx - L / 2 + (ix * L) / 4, y0 + H, sz, 0.3, 0.3, D);
    }
    for (const dy of [H * 0.5, H]) {
      skel.add(sx, y0 + dy, sz - D / 2, L, 0.3, 0.3);
      skel.add(sx, y0 + dy, sz + D / 2, L, 0.3, 0.3);
    }
    g.add(skel.build(MAT.rust));
    phys.addBoxC(sx, y0 + H / 2, sz - D / 2, L, H, 0.5, { walk: false });
    phys.addBoxC(sx, y0 + H / 2, sz + D / 2, L, H, 0.5, { walk: false });
  }

  // ---- hollow 3-storey ruin (window voids) ----
  {
    const rx = -288, rz = -30;
    const y0 = terrain.heightAt(rx, rz);
    const ruin = new THREE.Mesh(new THREE.BoxGeometry(26, 9.5, 11),
      new THREE.MeshStandardMaterial({ map: T.emptyFacade, roughness: 1 }));
    ruin.position.set(rx, y0 + 4.75, rz);
    ruin.rotation.y = 0.06;
    ruin.castShadow = true; ruin.receiveShadow = true;
    g.add(ruin);
    phys.addBoxC(rx, y0 + 4.75, rz, 26, 9.5, 11, { walk: false });
  }

  // ---- long barracks ruin with rusty roof (photo 173348 left) ----
  {
    const bx2 = -430, bz2 = 40;
    const y0 = terrain.heightAt(bx2, bz2);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(40, 7, 11),
      new THREE.MeshStandardMaterial({ map: T.emptyFacade, roughness: 1, color: 0xb5b0a4 }));
    bar.position.set(bx2, y0 + 3.5, bz2);
    bar.rotation.y = 0.12;
    bar.castShadow = true;
    g.add(bar);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(41, 0.3, 12), MAT.rust);
    roof.position.set(bx2, y0 + 7.2, bz2);
    roof.rotation.y = 0.12;
    g.add(roof);
    phys.addBoxC(bx2, y0 + 3.5, bz2, 40, 7, 12, { walk: false });
  }

  // ---- warehouses (white sheds, satellite) ----
  for (const [wx, wz, len, wid, hh, ry] of [[-238, -8, 26, 11, 6, 0.05], [-262, -42, 22, 10, 5.6, -0.15]]) {
    const grp = new THREE.Group();
    const y0 = terrain.heightAt(wx, wz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(len, hh, wid), MAT.whiteMetal);
    body.position.y = hh / 2;
    body.castShadow = true; body.receiveShadow = true;
    grp.add(body);
    for (const s of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(len + 0.8, 0.18, wid * 0.58), MAT.whiteMetal);
      slope.position.set(0, hh + wid * 0.14, s * wid * 0.25);
      slope.rotation.x = -s * 0.5;
      slope.castShadow = true;
      grp.add(slope);
    }
    grp.position.set(wx, y0, wz);
    grp.rotation.y = ry;
    g.add(grp);
    phys.addBoxC(wx, y0 + hh / 2, wz, len, hh, wid, { walk: false });
  }

  // ---- scattered debris + barrels ----
  const debB = new BoxBatch();
  for (let i = 0; i < 24; i++) {
    const dx = -430 + rng() * 200, dz = -60 + rng() * 82;
    if (Math.hypot(dx + 296, dz - 72) < 14 || Math.hypot(dx + 322, dz - 100) < 14) continue;
    debB.add(dx, terrain.heightAt(dx, dz) + 0.3, dz, 0.7 + rng() * 1.8, 0.4 + rng() * 0.8, 0.6 + rng() * 1.2, rng() * 3);
  }
  g.add(debB.build(MAT.concrete));
  const barB = new CylBatch(1, 1, 9);
  for (let i = 0; i < 12; i++) {
    const dx = -420 + rng() * 180, dz = -60 + rng() * 82;
    barB.add(dx, terrain.heightAt(dx, dz) + 0.45, dz, 0.32, 0.9, 0, (rng() < 0.3 ? Math.PI / 2 : 0), 0);
  }
  g.add(barB.build(MAT.rust, { shadow: false }));

  scene.add(g);
  return g;
}
