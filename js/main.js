// PROJECT CHIATURA — boot & main loop.
import { local, t, nameOf, onLanguage } from './language.js';
import { Journey } from './journey.js';
import { buildWayOut } from './buildings/wayOut.js';
import { YardDogs } from './yardDogs.js';
import { Cinema } from './cinema.js';
import { SPAWN, ZONES, MINE, VIEWPOINTS } from './config.js';
import { dressSurfaces } from './surfaces.js';
import * as THREE from 'three';
import { makeTextures } from './textures.js';
import { initSharedMaterials } from './helpers.js';
import { Terrain } from './terrain.js';
import { Sky } from './sky.js';
import { plantForest, updateWind } from './vegetation.js';
import { Physics } from './physics.js';
import { Player } from './player.js';
import { ZoneSystem } from './zones.js';
import { Collectibles } from './collectibles.js';
import { Shooting } from './basketball.js';
import { Balls } from './balls.js';
import { GameMap } from './map.js';
import { Minimap } from './minimap.js';
import { Ambience } from './audio.js';
import { UI } from './ui.js';
import { buildStadium } from './buildings/stadium.js';
import { buildSportsBuilding } from './buildings/sports.js';
import { buildEmptyBuilding } from './buildings/empty.js';
import { buildGate } from './buildings/gate.js';
import { buildIndustrial } from './buildings/industrial.js';
import { buildRopeway } from './buildings/ropeway.js';

const canvas = document.getElementById('c');
const loadBar = document.getElementById('loadBar');
const loadMsg = document.getElementById('loadMsg');

const isTouch = matchMedia('(pointer: coarse)').matches;
const lowPower = isTouch || navigator.hardwareConcurrency <= 4;
const quality = {
  lowPower,
  pixelRatio: lowPower ? 1 : Math.min(devicePixelRatio, 1.5),
  shadowSize: lowPower ? 1024 : 3072,
  treeScale: lowPower ? 0.55 : 1,
  treeShadows: !lowPower,
};

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(quality.pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
// Tone mapping and sRGB output happen once, in the final cinema pass.

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(61, innerWidth / innerHeight, 0.08, 3000);
const cinema = new Cinema(renderer, camera, quality);
function updateLens() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? Math.min(84, 61 + (1 - camera.aspect) * 45) : 61;
  camera.updateProjectionMatrix();
}
updateLens();
function titleView() {
  const openings = {
    '#arcade':['G','arcade','走進長廊','Arcade'],
    '#empty':['H','empty','走向空樓','Empty building'],
    '#stadium':['B','stadium','走進操場','Stadium'],
    '#gym':['C','gym','進入球館','Gym'],
    '#mine':['F','mine','走向礦堆','Ore yard'],
    '#ropeway':['R','ropeway','走到索道下','Ropeway'],
    '#pool':['D','pool','進入泳池','Enter the pool'],
    '#gate':['A','gate','自由探索 · 泳池','Explore the pool']
  };
  const spot=VIEWPOINTS[location.hash];
  const [id,key,label,english]=spot?[spot.id,location.hash,spot.label,spot.english]:openings[location.hash]||openings['#gate'];
  const zone=ZONES.find(z=>z.id===id);
  const gate=id==='A'&&!spot;
  document.getElementById('primaryLabel').textContent=gate?t('freePool'):local(label,english);
  document.getElementById('poolBtn').dataset.startZone=gate?'D':id;
  document.getElementById('titleCard').classList.toggle('gate',gate);
  const intro=document.getElementById('memoryIntro');
  intro.hidden=!gate&&(id!=='F'||!!spot);
  intro.textContent=t(gate?'intro':'mineIntro');
  document.querySelector('.frameNote').innerHTML='<span>'+id+'</span> '+nameOf(zone);
  return key;
}
const gym = ZONES.find(z => z.id === 'C');
let opening = titleView();
onLanguage(()=>{opening=titleView();});
addEventListener('hashchange', () => { opening = titleView(); });

const steps = [];
onLanguage(()=>{if(loadMsg.dataset.key)loadMsg.textContent=t(loadMsg.dataset.key);});
function step(msg, fn) { steps.push([msg, fn]); }

const world = {
  scene, camera, renderer, quality,
  T: null, terrain: null, phys: null, updaters: [],
};

let sky, player, zones, collect, balls, gameMap, minimap, ui, amb;

step('textures', () => {
  world.T = makeTextures();
  initSharedMaterials(world.T);
});
step('terrain', () => {
  world.terrain = new Terrain();
  scene.add(world.terrain.mesh);
  scene.add(world.terrain.water);
  world.phys = new Physics(world.terrain);
});
step('sky', () => {
  sky = new Sky(scene, quality);
});
step('stadium', () => {
  buildStadium(world);
});
step('pool', () => {
  buildSportsBuilding(world);
  primeInterior();
  buildEmptyBuilding(world);
});
step('entrance', () => {
  buildGate(world);
});
step('rail', () => {
  buildIndustrial(world);
});
step('ropeway', () => {
  buildRopeway(world);
});
step('forest', () => {
  const clear = (x, z) =>
    // Trees on the ridge must not grow through the haul lines or station.
    (z< -130 && MINE.flyways.some(({from,to})=>{
      const u=(z-from[1])/(to[1]-from[1]);
      return u<1.044 && Math.abs(x-from[0]-u*(to[0]-from[0]))<(u>.916?14:8.2);
    })) ||
    (x > -105 && x < 215 && z > -76 && z < 92) ||        // stadium + gate belt
    (x > -170 && x < -45 && z > -46 && z < 50) ||        // buildings + courts
    (x > -455 && x < -165 && z > -70 && z < 112) ||      // plant yard
    (x > 205 && x < 305 && z > -85 && z < 40);           // NE road corridor
  const forest=plantForest(scene,world.terrain,quality,clear);
  world.hallFoliage.value=forest.twigs;
  world.updaters.push(()=>forest.updateForView(camera.position));
});
step('wake', () => {
  player = new Player(camera, world.phys, canvas);
  zones = new ZoneSystem(world);
  collect = new Collectibles(world);
  balls = new Balls(world);
  world.way = buildWayOut(world);
  world.dogs = new YardDogs(world);
  world.sun = sky.sun;
  world.exterior = scene.children.filter(o=>['terrain','kvirila','stadium','gate','forest','ropeway','industrial','emptyBuilding'].includes(o.name));
  dressSurfaces(world);
  amb = new Ambience();
  gameMap = new GameMap(document.getElementById('mapSvg'), player, collect);
  minimap = new Minimap(document.getElementById('minimap'), player);
  ui = new UI(player, gameMap, amb);
  world.journey = new Journey(world,player,ui,amb,cinema);
  world.shooting=new Shooting(world,balls,player,ui);
  if (isTouch) player.bindTouch(
    document.getElementById('joystick'),
    document.getElementById('lookPad'),
    document.getElementById('jumpBtn'),
  );
});

// run steps with progress UI. Yield via rAF when visible; when the tab is
// hidden (rAF paused, timers throttled) fall back to a microtask so boot
// still completes at full speed.
const yieldFrame = () => new Promise((r) => {
  if (document.hidden) { queueMicrotask(r); return; }
  const t = setTimeout(r, 120);
  requestAnimationFrame(() => { clearTimeout(t); r(); });
});

// Start compiling the main post passes and the requested interior as
// early as possible, while the terrain and foliage are being built.
function primePrograms(){
  if(!renderer.extensions.has('KHR_parallel_shader_compile'))return;
  const group=new THREE.Group();
  for(const pass of [cinema.volumePass,cinema.downPass,cinema.outputPass]){
    group.add(new THREE.Mesh(cinema.quad.geometry,pass));
  }
  renderer.compileAsync(group,cinema.ortho);
}
function primeInterior(){
  if(!renderer.extensions.has('KHR_parallel_shader_compile'))return;
  if(opening!=='pool'&&opening!=='gym')return;
  renderer.setRenderTarget(cinema.main);
  try {
    renderer.compileAsync(opening==='pool'?world.poolGroup:world.hallGroup,camera,scene);
  }finally{
    renderer.setRenderTarget(null);
  }
}

// Link every program in parallel while the loading screen is still up. The
// first render would otherwise link them one by one and freeze the page.
async function warmPrograms(){
  // Use the same output colour space as the main pass to reuse programs.
  renderer.setRenderTarget(cinema.main);
  let ready;
  try {
    ready=renderer.compileAsync(scene,camera);
  } finally {
    renderer.setRenderTarget(null);
  }
  // Never hold the title card back for good, e.g. after a lost context.
  await Promise.race([ready,new Promise(r=>setTimeout(r,30000))]);
}

async function boot() {
  primePrograms();
  for (let i = 0; i < steps.length; i++) {
    const [msg, fn] = steps[i];
    loadMsg.dataset.key=msg;loadMsg.textContent=t(msg);
    await yieldFrame();
    fn();
    loadBar.style.width = `${((i + 1) / steps.length) * 100}%`;
  }
  await warmPrograms();
  console.log('[chiatura] boot complete');
  document.getElementById('loading').classList.add('hidden');
  document.getElementById('titleCard').classList.remove('hidden');
  requestAnimationFrame(loop);
}

addEventListener('resize', () => {
  updateLens();
  renderer.setSize(innerWidth, innerHeight);
});

let last = performance.now();
let fps = 60, minimapTick = 0, frameNo = 0, lastFrameAt = 0, rafQueued = false;
function loop(now) {
  if (!rafQueued) {
    rafQueued = true;
    requestAnimationFrame((n) => { rafQueued = false; loop(n); });
  }
  if (now - lastFrameAt < 8) return;
  if (!player.enabled && frameNo && now - lastFrameAt < 31) return;
  lastFrameAt = now;
  frameNo++;
  const elapsed = (now - last) / 1000;
  const dt = Math.min(0.05, elapsed);
  last = now;
  fps = fps * 0.95 + (1 / Math.max(elapsed, 1e-3)) * 0.05;
  const t = now / 1000;

  player.update(dt);
  if (!player.enabled) {
    const spot=VIEWPOINTS[opening];
    if(spot){
      const {tp:[x,z],floor,tpLook:[dx,pitch,dz]}=spot;
      const y=floor+player.eyeH;
      camera.position.set(x,y,z);
      camera.lookAt(x+dx,y+Math.tan(pitch)*Math.hypot(dx,dz),z+dz);
    } else if (opening === 'mine') {
      camera.position.set(-282.4,1.82,66.23);
      camera.lookAt(-331,8.83,61.12);
    } else if (opening === 'ropeway') {
      camera.position.set(-341.32,20.66,42.89);
      camera.lookAt(-355.4,21.65,65.1);
    } else if (opening === 'arcade') {
      camera.position.set(53,1.90,71.75);camera.lookAt(18,2.26,72.81);
    } else if (opening === 'empty') {
      camera.position.set(-83.87,1.78,-28.27);camera.lookAt(-97.96,2.35,-33.66);
    } else if (opening === 'stadium') {
      camera.position.set(48.7,7.11,62.49);
      camera.lookAt(14.08,8.13,59.17);
    } else if (opening === 'gym') {
      camera.position.set(gym.tp[0], gym.floor+player.eyeH, gym.tp[1]);
      camera.lookAt(-151, 11.34, .25);
    } else if (opening === 'gate') {
      camera.position.set(SPAWN.pos[0], player.eyeH, SPAWN.pos[2]);
      camera.lookAt(172, 2.07, 17.28);
    } else {
      camera.position.set(-123.35, 1.57, -1.35);
      camera.lookAt(-144, 2.8, camera.aspect < 1 ? 6.4 : .4);
    }
  }
  if (player.enabled) {
    zones.update(t, player.pos, ui.clean || world.dogs.engaged);
    if(!ui.story)collect.update(t,dt,player.pos);
  }
  for(const item of collect.items) item.grp.visible=player.enabled&&!ui.story&&!ui.clean&&!item.taken;
  balls.update(dt);
  world.terrain.update(t);
  sky.update(dt, camera.position);
  updateWind(t);
  for (const u of world.updaters) u(t,dt);
  world.dogs.update(dt, player, camera.position);
  world.journey.update(dt);

  minimapTick += dt;
  if (minimapTick > 0.08) { minimap.update(); minimapTick = 0; }
  gameMap.update();

  if (amb.ctx && minimapTick === 0) {
    const d = world.terrain._distTo(world.terrain.river, player.pos.x, player.pos.z);
    amb.setRiverProximity(Math.max(0, d - 13));
  }

  ui.updateDebug(renderer, fps);
  if (frameNo === 1) console.log('[chiatura] first render begin', performance.now().toFixed(0));
  const r0 = performance.now();
  cinema.render(world, t, player.torch);
  const r1 = performance.now();
  if (frameNo === 1) console.log('[chiatura] first render done', r1.toFixed(0));
  window.__stats = {
    frameNo, fps: Math.round(fps), renderMs: +(r1 - r0).toFixed(1),
    hidden: document.hidden,
    calls: renderer.info.render.calls,
    tris: renderer.info.render.triangles,
  };
}

boot().then(() => {
  // Test entry point for local rendering and camera checks.
  window.__debug = {
    player, canvas, loop
  };
}).catch(error=>{
  loadMsg.dataset.key='loadFail';loadMsg.textContent=t('loadFail');
  document.getElementById('loading').classList.remove('hidden');
  console.error(error);
});
