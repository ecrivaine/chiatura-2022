// Sports building v2 — faces the pitch from the WEST apron (photos BG1/BG3,
// thumbnail). HEAD building (east, portico towards the goal) + long WING:
// 1F swimming pool (murals on BOTH end walls, glass-brick gallery on the
// north side — photo 172816) and 2F basketball hall. Still in use.
import { lime,paving } from '../masonry.js';
import { hallFront,innerWalls } from './portico.js';
import { porter } from './reception.js';
import { buildGym } from './gym.js';
import { buildPool } from './pool.js';
import { HALL_Y } from '../config.js';
import * as THREE from 'three';
import { BoxBatch, CylBatch, MAT } from '../helpers.js';

export function buildSportsBuilding(world) {
  const { scene, phys, T } = world;
  const g = new THREE.Group();
  g.name = 'sportsBuilding';

  // head building
  const H = { x0: -114, x1: -100, z0: -13, z1: 13, top: 13.5 };
  // wing (pool 1F / hall 2F)
  const W = { x0: -160, x1: -114, z0: -10, z1: 10, top: HALL_Y + 7.4 };
  const F1 = 0.15, F2 = HALL_Y, WT = 0.35;

  const render=lime(),walking=paving();
  const facade = new THREE.MeshStandardMaterial({ map: T.sportsFacade, roughness: 0.9 });
  const facadeSide = new THREE.MeshStandardMaterial({map:T.sportsFacade.clone(),roughness:.9});
  facadeSide.map.needsUpdate=true;
  facadeSide.map.repeat.set(.5,1);
  const solidWall = (cx, cy, cz, sx, sy, sz, m) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh);
    phys.addBoxC(cx, cy, cz, sx, sy, sz);
    return mesh;
  };

  // ================= HEAD BUILDING =================
  hallFront(g,phys,H);innerWalls(g,H);
  porter(g,phys);
  // north / south walls of head building
  solidWall((H.x0 + H.x1) / 2, H.top / 2, H.z0, H.x1 - H.x0, H.top, WT, facade);
  solidWall((H.x0 + H.x1) / 2, H.top / 2, H.z1, H.x1 - H.x0, H.top, WT, facade);
  // Close the two returns where the narrower wing meets the entrance.
  for(const side of [-1,1])solidWall(H.x0,H.top/2,side*11.5,WT,H.top,3,render);
  // head roof
  const headRoof = new THREE.Mesh(new THREE.BoxGeometry(H.x1 - H.x0 + 0.8, 0.35, H.z1 - H.z0 + 0.8), MAT.concrete);
  headRoof.position.set((H.x0 + H.x1) / 2, H.top + 0.18, 0);
  headRoof.castShadow = true;
  g.add(headRoof);
  phys.addBoxC((H.x0 + H.x1) / 2, H.top + 0.18, 0, H.x1 - H.x0 + 0.8, 0.35, H.z1 - H.z0 + 0.8);

  // portico: two columns + slab + steps (photo BG3)
  {
    for (const s of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 3.6, 28), render);
      col.position.set(H.x1 + 3.0, F1 + 1.8, s * 2.6);
      col.castShadow = true;
      g.add(col);
      phys.addBoxC(H.x1 + 3.0, 1.8, s * 2.6, 0.8, 3.6, 0.8, { walk: false });
    }
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.4, 8.2), render);
    slab.position.set(H.x1 + 2.2, 3.9, 0);
    slab.castShadow = true;
    g.add(slab);
    phys.addBoxC(H.x1 + 2.2, 3.9, 0, 4.4, 0.4, 8.2);
    const steps = new THREE.Mesh(new THREE.BoxGeometry(3.69, 0.5, 6.8), walking);
    steps.position.set(H.x1 + 1.845, 0.0, 0);
    steps.receiveShadow = true;
    g.add(steps);
    phys.addRamp(H.x1 + 4.4, 0, H.x1 + 0.4, 0, 3.4, -0.05, F1 + 0.05);

  }

  // lobby interior: floor + stairs to 2F
  {
    const lobbyFloor = new THREE.Mesh(new THREE.PlaneGeometry(H.x1 - H.x0, H.z1 - H.z0), walking);
    lobbyFloor.rotation.x = -Math.PI / 2;
    lobbyFloor.position.set((H.x0 + H.x1) / 2, F1, 0);
    lobbyFloor.receiveShadow = true;
    g.add(lobbyFloor);
    phys.addBox(H.x0, H.x1, 0, F1, H.z0, H.z1, { solid: false });
    // two flights along the north side
    const stairMat=walking;
    const f1m = new THREE.Mesh(new THREE.BoxGeometry(7.68, 0.3, 2.2), stairMat);
    f1m.position.set(-105.3, (F1 + 4.05) / 2 - .206, -8.4);
    f1m.rotation.z = -Math.atan2(4.05 - F1, 6.6);
    g.add(f1m);
    phys.addRamp(-102.0, -8.4, -108.6, -8.4, 1.15, F1, 4.05);
    const land = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 5.4), stairMat);
    land.position.set(-109.9, 4.05, -8.3);
    g.add(land);
    phys.addBox(-111.1, -108.7, 0, 4.05, -11.0, -5.6, { solid: false });
    const f2m = new THREE.Mesh(new THREE.BoxGeometry(7.68, 0.3, 2.2), stairMat);
    f2m.position.set(-105.3, (4.05 + F2) / 2 - .206, -5.8);
    f2m.rotation.z = Math.atan2(F2 - 4.05, 6.6);
    g.add(f2m);
    phys.addRamp(-108.6, -5.8, -102.0, -5.8, 1.15, 4.05, F2 + 0.05);
    // 2F lobby floor connecting into the hall (hole over the stair)
    const plates = [
      [H.x0, H.x1, -4.69, H.z1],
      [-102.08, H.x1, -6.92, -4.69],
      [H.x0, -111.6, H.z0, -4.69],
    ];
    for (const [x0, x1, z0, z1] of plates) {
      const p=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,z1-z0),walking);
      p.rotation.x=-Math.PI/2;
      p.position.set((x0 + x1) / 2, F2, (z0 + z1) / 2);
      p.receiveShadow = true;
      g.add(p);
      phys.addBox(x0, x1, 0, F2, z0, z1, { solid: false });
    }

  }

  // Entry vestibule. The two signs and matching stair nosings connect
  // the ground floor to the upper gym without covering either doorway.
  {
    const plaster = new BoxBatch(), frame=new BoxBatch(), teal=new BoxBatch(), wood=new BoxBatch();
    for (const y of [F1,F2]) {
      for(const s of [-1,1]){
        frame.add(-113.72,y+1.42,s*1.54,.22,2.84,.16);
        teal.add(-113.776,y+.685,s*5.74,.12,1.37,8.18);
        frame.add(-113.68,y+1.4,s*5.74,.098,.073,8.24);
        for(let j=0;j<(s<0&&y===F1?3:0);j++){
          const z=s*(2.49+1.62*j);
          // old numbered locker doors
          teal.add(-113.349,y+1.05,z,.51,2.1,1.52);
          for(let k=0;k<3;k++){
            const a=z+(k-1)*.496;
            frame.add(-113.07,y+1.054,a+.24,.065,2.03,.022);
            frame.add(-112.991,y+1.022,a+.153,.096,.178,.03);
            for(let r=0;r<5;r++)frame.add(-113.067,y+1.74+r*.046,a,.047,.019,.269);
          }
        }
      }
      frame.add(-113.68,y+2.817,0,.26,.19,3.28);
      const c=document.createElement('canvas');c.width=768;c.height=144;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#144746';ctx.fillRect(0,0,768,144);
      ctx.lineWidth=3;ctx.strokeStyle='#e0c991';ctx.strokeRect(7,7,754,130);
      ctx.textAlign='center';ctx.fillStyle='#eadcb1';ctx.font='bold 64px Georgia,serif';
      ctx.fillText(y===F1?'01    /    POOL':'02    /    GYM',384,96);
      const sign=new THREE.CanvasTexture(c);sign.colorSpace=THREE.SRGBColorSpace;
      const board=new THREE.Mesh(new THREE.PlaneGeometry(2.82,.529),new THREE.MeshBasicMaterial({map:sign,color:0xafa489}));
      board.position.set(-113.75,y+3.44,0);board.rotation.y=Math.PI/2;g.add(board);
      for(let j=0;j<3;j++){
        const x=-112.35+j*5.68;
        plaster.add(x,y+4.95,2.12,.37,.51,20.);
        if(j===0)continue;
        for(let s of [-1,1]){
          const head=y===F1?F2:H.top;
          plaster.add(x,(y+head)/2,s*10.97,.48,head-y,.54);
          plaster.add(x,head-.134,s*10.97,.655,.263,.697);
          teal.add(x,y+.904,s*10.97,.52,1.81,.58);
        }
      }
      for(let j=0;j<3;j++){
        const z=4.82+j*2;
        for(const d of [-1,1]){
          frame.add(-111.7,y+.221,z+d*.68,.51,.442,.075);
          wood.add(-111.7+d*.125,y+.482,z,.223,.06,1.84);
        }
      }
    }
    for(let j=0;j<22;j++){
      const t=(j+.5)/22;
      for(const s of [-1,1]){
        const x=-105.3+s*(t-.5)*6.6,z=s<0?-8.4:-5.8,y=s<0?F1+3.9*t:4.05+3.95*t;
        plaster.add(x,y-.028,z,.31,.243,2.19);
        frame.add(x-.131*s,y+.098,z,.036,.027,2.1);
        if(j%3===0)frame.add(x,y+.57,z-1.06,.038,1.028,.038);
      }
    }
    frame.add(-105.3,3.18,-9.46,7.7,.06,.06,0,0,-.534);
    frame.add(-105.3,7.10,-6.86,7.7,.06,.06,0,0,.539);
    g.add(plaster.build(walking,{shadow:false}),frame.build(MAT.darkSteel,{shadow:false}),
      teal.build(new THREE.MeshStandardMaterial({color:0x528c87}),{shadow:false}),wood.build(MAT.wood,{shadow:false}));
    phys.addBoxC(-113.45,1.17,-4.08,.84,2.258,4.858,{walk:false});
  }

  // ================= WING =================
  const wingFacadeN = new THREE.MeshStandardMaterial({ map: T.sportsFacade.clone(), roughness: 0.9 });
  wingFacadeN.map.needsUpdate = true;
  wingFacadeN.map.repeat.set(1.6, 1);
  // north & south long walls, west end wall
  solidWall((W.x0 + W.x1) / 2, W.top / 2, W.z0, W.x1 - W.x0, W.top, WT, wingFacadeN);
  solidWall((W.x0 + W.x1) / 2, W.top / 2, W.z1, W.x1 - W.x0, W.top, WT, wingFacadeN);
  solidWall(W.x0, W.top / 2, 0, WT, W.top, W.z1 - W.z0, facadeSide);
  // party wall between wing and head building, with doorways on both floors
  {
    const mk = (cz, sz, y0, y1) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(WT, y1 - y0, sz), new THREE.MeshStandardMaterial({ color: 0x9fc0da, roughness: 0.92 }));
      m.position.set(W.x1, (y0 + y1) / 2, cz);
      g.add(m);
      phys.addBoxC(W.x1, (y0 + y1) / 2, cz, WT, y1 - y0, sz);
    };
    // 1F: door gap z -1.5..1.5
    mk((W.z0 - 1.5) / 2 + 0, ( -1.5) - W.z0, 0, F2 - 0.3);   // z0..-1.5
    mk((1.5 + W.z1) / 2, W.z1 - 1.5, 0, F2 - 0.3);
    mk(0, 3, 3.0, F2 - 0.3);                                  // lintel
    // 2F: door gap z -1.5..1.5
    mk((W.z0 - 1.5) / 2, (-1.5) - W.z0, F2 - 0.3, W.top);
    mk((1.5 + W.z1) / 2, W.z1 - 1.5, F2 - 0.3, W.top);
    mk(0, 3, F2 + 2.8, W.top);
  }

  // ---------- 1F POOL ----------
  buildPool(world, g);

  // ---------- 2F BASKETBALL HALL ----------
  buildGym(world, g, W);

  // ---------- wing roof: white metal with faded colour stripes ----------
  {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W.x1 - W.x0 + 1, 0.35, W.z1 - W.z0 + 1),
      new THREE.MeshStandardMaterial({ map: T.roofStripes, roughness: 0.8, metalness: 0.1 }));
    roof.position.set((W.x0 + W.x1) / 2, W.top + 0.18, 0);
    roof.castShadow = true;
    g.add(roof);
    phys.addBoxC((W.x0 + W.x1) / 2, W.top + 0.18, 0, W.x1 - W.x0 + 1, 0.35, W.z1 - W.z0 + 1);
  }

  scene.add(g);
  return g;
}
