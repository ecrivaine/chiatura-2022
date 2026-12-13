// Terrain v2: FLAT VALLEY FLOOR with the shallow braided Kvirila along the
// north edge only; steep forested walls rise directly from the floor.
// (v1's deep-gorge-terrace model contradicted the photos — see DELTA round 3.)
import * as THREE from 'three';
import { WORLD, RIVER_POINTS, ROAD_POINTS, RAIL_POINTS } from './config.js';
import { sampleSpline, fbm, ridged, smoothstep, clamp, lerp } from './util.js';
import { outside } from './hoops.js';
const courtBounds=outside.bounds;

const GRID = 288;
const SIZE = WORLD.size;
const HALF = SIZE / 2;

// Valley floor mask: soft boxes [cx, cz, halfX, halfZ, round]
const FLOOR_BOXES = [
  [-10, 15, 205, 88, 40],     // stadium belt (river bank -73 .. rail belt +103)
  [-300, 20, 175, 92, 50],    // plant yard (slightly wider)
  [185, -10, 95, 70, 40],     // gate / east approach, tilting NE with the road
  [280, -70, 80, 60, 40],     // NE exit corridor (road + river towards town)
  [-480, 30, 70, 75, 50],     // west tail of the yard
];

// Extra flatten pads (exact level for built structures)
const PADS = [
  [0, 8, 112, 72, 0, 18],        // stadium + aprons
  [-130, 0, 34, 16, 0, 10],      // sports building + wing
  [-90, -30, 15, 9, 0, 8],       // empty building
  [-132, 30, 24, 15, 0, 8],      // green court
  [(courtBounds.x0+courtBounds.x1)/2, (courtBounds.z0+courtBounds.z1)/2,
    (courtBounds.x1-courtBounds.x0)/2+1, (courtBounds.z1-courtBounds.z0)/2+1, 0, 8], // red court
  [178, 15, 40, 24, 0, 12],      // gate plaza
  [-310, 30, 130, 81, 0, 22],    // plant yard core
  [235, -35, 60, 45, 0.4, 16],
  [173, 17, 17, 17, 0, 7],   // apartments / NE road bend
  [-137.5, 0, 16.5, 8.4, -2.2, 1.2], // pool basin pit (hidden inside the wing)
];

export class Terrain {
  constructor() {
    this.river = sampleSpline(RIVER_POINTS, 12);
    this.road = sampleSpline(ROAD_POINTS, 10);
    this.rail = sampleSpline(RAIL_POINTS, 10);
    this._grid = null;
    this.mesh = null;
    this.water = null;
    this._buildHeightGrid();
    this._buildMesh();
    this._buildWater();
  }

  _distTo(samples, x, z) {
    let best = Infinity;
    for (let i = 0; i < samples.length - 1; i++) {
      const ax = samples[i][0], az = samples[i][1];
      const dx0 = x - ax, dz0 = z - az;
      const rough = dx0 * dx0 + dz0 * dz0;
      if (rough > best + 4200) continue;
      const bx = samples[i + 1][0], bz = samples[i + 1][1];
      const ex = bx - ax, ez = bz - az;
      const L2 = ex * ex + ez * ez || 1e-6;
      let t = (dx0 * ex + dz0 * ez) / L2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + ex * t, pz = az + ez * t;
      const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (d2 < best) best = d2;
    }
    return Math.sqrt(best);
  }

  _floorSDF(x, z) {
    let d = Infinity;
    for (const [cx, cz, hx, hz, r] of FLOOR_BOXES) {
      const qx = Math.abs(x - cx) - hx + r;
      const qz = Math.abs(z - cz) - hz + r;
      const out = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
      d = Math.min(d, out);
    }
    return d; // < 0 inside the valley floor
  }

  _height(x, z, dRiver) {
    const fSDF = this._floorSDF(x, z);

    // valley walls: rise steeply just beyond the floor edge
    let m = 0;
    if (fSDF > 0) {
      const n = ridged(x * 0.004 + 7.3, z * 0.004 - 2.1, 4);
      const rise = smoothstep(2, 40, fSDF);                 // fast take-off
      const tall = smoothstep(20, 240, fSDF);
      m = rise * 14 + tall * (55 + n * 95);
      if (z > 60) m *= 1.12;                                // south wall a bit taller
      m += smoothstep(8, 120, fSDF) * fbm(x * 0.02, z * 0.02, 3) * 10;
    }
    // gentle undulation on the floor itself
    const und = fbm(x * 0.015 + 3, z * 0.015, 3) * 1.0 - 0.5;
    let h = (fSDF < 0 ? und * smoothstep(-4, -20, fSDF) : und * 0.2) + m;

    // exact pads for structures (release on real slopes)
    for (const [cx, cz, hx, hz, padY, feather] of PADS) {
      const qx = Math.abs(x - cx) - hx;
      const qz = Math.abs(z - cz) - hz;
      const sdf = Math.max(qx, qz);
      if (sdf < feather) {
        const t = smoothstep(0, feather, Math.max(sdf, 0));
        const grip = smoothstep(12, 5, Math.abs(h - padY));
        h = lerp(h, lerp(padY, h, t), grip);
      }
    }

    // the river carves a SHALLOW braided bed (3-4.6 m below the bank)
    const rHW = WORLD.riverHalfWidth, rOut = WORLD.bankOuter;
    if (dRiver < rOut) {
      const braid = fbm(x * 0.045, z * 0.045, 3);
      const bed = WORLD.riverBedY + braid * 1.5 + smoothstep(rHW * 0.5, 0, dRiver) * -0.7;
      if (dRiver < rHW) {
        h = Math.min(h, bed);
      } else {
        const t = smoothstep(rHW, rOut, dRiver);
        h = lerp(Math.min(h, bed + 0.6), h, Math.pow(t, 0.8));
      }
    }
    return h;
  }

  _buildHeightGrid() {
    const N = GRID + 1;
    const g = new Float32Array(N * N);
    for (let iz = 0; iz < N; iz++) {
      const z = (iz / GRID) * SIZE - HALF;
      for (let ix = 0; ix < N; ix++) {
        const x = (ix / GRID) * SIZE - HALF;
        const dR = this._distTo(this.river, x, z);
        g[iz * N + ix] = this._height(x, z, dR);
      }
    }
    this._grid = g;
  }

  heightAt(x, z) {
    const N = GRID + 1;
    const fx = clamp((x + HALF) / SIZE, 0, 1) * GRID;
    const fz = clamp((z + HALF) / SIZE, 0, 1) * GRID;
    const ix = Math.min(GRID - 1, Math.floor(fx));
    const iz = Math.min(GRID - 1, Math.floor(fz));
    const tx = fx - ix, tz = fz - iz;
    const g = this._grid;
    const a = g[iz * N + ix], b = g[iz * N + ix + 1];
    const c = g[(iz + 1) * N + ix], d = g[(iz + 1) * N + ix + 1];
    return lerp(lerp(a, b, tx), lerp(c, d, tx), tz);
  }

  _buildMesh() {
    const N = GRID + 1;
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, GRID, GRID);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cGrass = new THREE.Color(0x66894b), cGrassDry = new THREE.Color(0x8a9455);
    const cForest = new THREE.Color(0x3f5d33), cRock = new THREE.Color(0x83806c);
    const cOre = new THREE.Color(0x33302c), cGravel = new THREE.Color(0x9a8f78);
    const cBar = new THREE.Color(0xb9b2a2), cBed = new THREE.Color(0x6a655c);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const iz = Math.round((z + HALF) / SIZE * GRID);
      const ix = Math.round((x + HALF) / SIZE * GRID);
      const y = this._grid[iz * N + ix];
      pos.setY(i, y);

      const yE = this.heightAt(x + 4, z), yN = this.heightAt(x, z + 4);
      const slope = Math.abs(yE - y) + Math.abs(yN - y);

      const dRiver = this._distTo(this.river, x, z);
      const dRoad = this._distTo(this.road, x, z);
      const dRail = this._distTo(this.rail, x, z);
      const n = fbm(x * 0.03, z * 0.03, 3);

      if (dRiver < WORLD.bankOuter && y < WORLD.riverWaterY + 2.2) {
        // braided bed: pale gravel bars vs wet silt
        const bar = fbm(x * 0.05 + 9, z * 0.05, 3);
        col.copy(y > WORLD.riverWaterY + 0.4 ? cBar : cBed).lerp(cBar, clamp(bar - 0.3, 0, 0.6));
      } else if (slope > 5.4) col.copy(cRock).lerp(cForest, clamp(0.25 + n * 0.55, 0, 0.75));
      else if (y > 12) col.copy(cForest).lerp(cGrass, 0.25 + n * 0.45);
      else col.copy(cGrass).lerp(cGrassDry, n * 0.8);

      // ore-blackened plant yard
      const oreAmt = smoothstep(-175, -215, x) * smoothstep(95, 60, Math.abs(z - 18) + Math.abs(x + 310) * 0.14) *
        smoothstep(3.4, 0.4, slope) * (y > -1.5 ? 1 : 0);
      if (oreAmt > 0) col.lerp(cOre, clamp(oreAmt * (0.7 + n * 0.4), 0, 0.92));
      const roadAmt = smoothstep(7.5, 3.5, dRoad) * smoothstep(3.2, 0.6, slope);
      if (roadAmt > 0) col.lerp(cGravel, roadAmt * 0.9);
      const railAmt = smoothstep(5.5, 2.2, dRail) * smoothstep(3.2, 0.6, slope);
      if (railAmt > 0) col.lerp(cOre, railAmt * 0.5);

      colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.name = 'terrain';
  }

  _buildWater() {
    const pts = this.river;
    const segs = pts.length - 1;
    const geo = new THREE.PlaneGeometry(1, 1, segs, 1);
    const pos = geo.attributes.position;
    const w = WORLD.riverHalfWidth + 6;
    for (let i = 0; i <= segs; i++) {
      const p = pts[i];
      const pPrev = pts[Math.max(0, i - 1)], pNext = pts[Math.min(segs, i + 1)];
      let nx = -(pNext[1] - pPrev[1]), nz = pNext[0] - pPrev[0];
      const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
      pos.setXYZ(i, p[0] + nx * w, WORLD.riverWaterY, p[1] + nz * w);
      pos.setXYZ(i + segs + 1, p[0] - nx * w, WORLD.riverWaterY, p[1] - nz * w);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x5c6b60, roughness: 0.46, metalness: 0.05,
      transparent: true, opacity: 0.9, side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = { value: 0 };
      this._waterShader = sh;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec2 vWPos;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 wp4 = modelMatrix * vec4(position, 1.0);
          vWPos = wp4.xz;
          transformed.y += sin(wp4.x * 0.14 + uTime * 1.1) * 0.035 + cos(wp4.z * 0.16 + uTime * 1.4) * 0.03;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec2 vWPos;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float rip = sin(vWPos.x * 0.8 + uTime * 1.6) * sin(vWPos.y * 0.6 - uTime * 1.2);
          diffuseColor.rgb += rip * 0.02;
          float silt = sin(vWPos.x * 0.05 + vWPos.y * 0.07 + uTime * 0.12);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.31, 0.33, 0.30), 0.28 + silt * 0.07);`);
    };
    this.water = new THREE.Mesh(geo, mat);
    this.water.name = 'kvirila';
  }

  update(t) {
    if (this._waterShader) this._waterShader.uniforms.uTime.value = t;
  }
}
