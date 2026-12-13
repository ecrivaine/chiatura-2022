// Minimal collision world: solid AABBs (wall push-out + walkable tops),
// ramps (sloped ground), sampled slopes (climbable stockpiles).
import { clamp } from './util.js';

export class Physics {
  constructor(terrain) {
    this.terrain = terrain;
    this.boxes = [];   // {minX,maxX,minY,maxY,minZ,maxZ, walk:bool, solid:bool}
    this.barriers = [];
    this.ramps = [];   // {x0,z0,x1,z1,halfW,y0,y1}
    this.surfaces = [];   // bounds and exact height samplers for the yard
  }

  addBox(minX, maxX, minY, maxY, minZ, maxZ, { walk = true, solid = true } = {}) {
    this.boxes.push({ minX, maxX, minY, maxY, minZ, maxZ, walk, solid });
  }
  // convenience: centred box
  addBoxC(cx, cy, cz, sx, sy, sz, opts) {
    this.addBox(cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, cz - sz / 2, cz + sz / 2, opts);
  }
  // A capsule around the plan of an angled leaf matches its visual rails.
  addBarrier(x0,z0,x1,z1,radius,minY,maxY) {
    const dx=x1-x0, dz=z1-z0;
    const barrier={x0,z0,dx,dz,len2:dx*dx+dz*dz,radius,minY,maxY};
    this.barriers.push(barrier);
    return barrier;
  }
  addRamp(x0, z0, x1, z1, halfW, y0, y1) {
    this.ramps.push({ x0, z0, x1, z1, halfW, y0, y1 });
  }
  addSurface(x0,x1,z0,z1,heightAt) {
    this.surfaces.push({x0,x1,z0,z1,heightAt});
  }

  // ground height under (x, z) given current feet height (so upper floors work)
  groundAt(x, z, feetY, stepUp = 0.55) {
    let g = this.terrain.heightAt(x, z);
    const eligible = feetY + stepUp;
    for (const b of this.boxes) {
      if (!b.walk) continue;
      if (x < b.minX - 0.28 || x > b.maxX + 0.28 || z < b.minZ - 0.28 || z > b.maxZ + 0.28) continue;
      if (b.maxY <= eligible && b.maxY > g) g = b.maxY;
    }
    for (const r of this.ramps) {
      const dx = r.x1 - r.x0, dz = r.z1 - r.z0;
      const L2 = dx * dx + dz * dz || 1e-6;
      let t = ((x - r.x0) * dx + (z - r.z0) * dz) / L2;
      if (t < -0.05 || t > 1.05) continue;
      t = clamp(t, 0, 1);
      const px = r.x0 + dx * t, pz = r.z0 + dz * t;
      const lat = Math.hypot(x - px, z - pz);
      if (lat > r.halfW) continue;
      const y = r.y0 + (r.y1 - r.y0) * t;
      if (y <= eligible + 0.35 && y > g) g = y;
    }
    for (const s of this.surfaces) {
      if(x<s.x0 || x>s.x1 || z<s.z0 || z>s.z1)continue;
      g=Math.max(g,s.heightAt(x,z));
    }
    return g;
  }

  // push a capsule of radius rad at (x,z) out of solid boxes whose vertical span overlaps player body
  resolve(x, z, feetY, headY, rad = 0.42) {
    let px = x, pz = z;
    for (const b of this.boxes) {
      if (!b.solid) continue;
      if (feetY >= b.maxY - 0.32) continue;       // standing on top / above
      if (headY <= b.minY + 0.05) continue;        // fully below
      const nx = clamp(px, b.minX, b.maxX);
      const nz = clamp(pz, b.minZ, b.maxZ);
      const dx = px - nx, dz = pz - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 > rad * rad) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        px = nx + (dx / d) * rad;
        pz = nz + (dz / d) * rad;
      } else {
        // inside the box: push along smallest penetration
        const pens = [
          [px - b.minX + rad, -1, 0], [b.maxX - px + rad, 1, 0],
          [pz - b.minZ + rad, 0, -1], [b.maxZ - pz + rad, 0, 1],
        ];
        pens.sort((a, bb) => a[0] - bb[0]);
        const p = pens[0];
        px += p[1] * p[0]; pz += p[2] * p[0];
      }
    }
    for(const b of this.barriers) {
      if(feetY>=b.maxY || headY<=b.minY)continue;
      const t=clamp(((px-b.x0)*b.dx+(pz-b.z0)*b.dz)/b.len2,0,1);
      const dx=px-b.x0-t*b.dx, dz=pz-b.z0-t*b.dz;
      const dist=Math.hypot(dx,dz), limit=rad+b.radius;
      if(dist>=limit)continue;
      if(dist<.000001) {
        px+=b.dz*limit/Math.sqrt(b.len2);
        pz-=b.dx*limit/Math.sqrt(b.len2);
      } else {
        px+=dx*(limit/dist-1);pz+=dz*(limit/dist-1);
      }
    }
    return [px, pz];
  }
}
