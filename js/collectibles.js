// 8 manganese ore chunks. Collect all -> confetti + unlock fly mode.
import * as THREE from 'three';
import { ORES } from './config.js';

export class Collectibles {
  constructor(world) {
    this.world = world;
    this.items = [];
    this.found = 0;

    const geo = new THREE.DodecahedronGeometry(0.18, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x3a3632, roughness: 0.35, metalness: 0.75,
      emissive: 0xb78441, emissiveIntensity: 0.065,
    });
    const glowGeo = new THREE.TorusGeometry(0.28, 0.009, 6, 22);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffbd64, transparent: true, opacity: 0.7 });

    for (const o of ORES) {
      const grp = new THREE.Group();
      const rock = new THREE.Mesh(geo, mat);
      grp.add(rock);
      const halo = new THREE.Mesh(glowGeo, glowMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = -0.1;
      grp.add(halo);
      const y = o.y === -1 ? world.phys.groundAt(o.pos[0], o.pos[1], 1000) + 0.55 : o.y;
      grp.position.set(o.pos[0], y, o.pos[1]);
      world.scene.add(grp);
      this.items.push({ grp, rock, halo, taken: false, hint: o.hint });
    }

    // confetti pool
    this.confetti = null;
  }

  update(t, dt, playerPos) {
    for (const it of this.items) {
      if (it.taken) continue;
      it.grp.rotation.y = t * 1.4;
      it.rock.position.y = Math.sin(t * 2.1 + it.grp.position.x) * 0.08;
      const d = it.grp.position.distanceTo(playerPos);
      if (d < 1.6) {
        it.taken = true;
        it.grp.visible = false;
        this.found++;
        document.dispatchEvent(new CustomEvent('ore', { detail: { found: this.found, total: this.items.length } }));
        if (this.found === this.items.length) this.celebrate(playerPos);
      }
    }
    if (this.confetti) {
      const pos = this.confetti.geometry.attributes.position;
      const vel = this.confetti.userData.vel;
      for (let i = 0; i < pos.count; i++) {
        vel[i * 3 + 1] -= 9 * dt;
        pos.array[i * 3] += vel[i * 3] * dt;
        pos.array[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos.array[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      pos.needsUpdate = true;
      this.confetti.userData.life -= dt;
      if (this.confetti.userData.life <= 0) {
        this.world.scene.remove(this.confetti);
        this.confetti = null;
      }
    }
  }

  celebrate(playerPos) {
    const N = 260;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      pos[i * 3] = playerPos.x; pos[i * 3 + 1] = playerPos.y + 1.6; pos[i * 3 + 2] = playerPos.z;
      const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 6;
      vel[i * 3] = Math.cos(a) * r;
      vel[i * 3 + 1] = 5 + Math.random() * 7;
      vel[i * 3 + 2] = Math.sin(a) * r;
      c.setHSL(Math.random(), 0.85, 0.6);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true });
    this.confetti = new THREE.Points(geo, mat);
    this.confetti.userData = { vel, life: 3.2 };
    this.world.scene.add(this.confetti);
    document.dispatchEvent(new CustomEvent('allOre'));
  }
}
