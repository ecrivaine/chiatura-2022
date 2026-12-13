// Zone awareness (toasts), info beacons, proximity interaction.
import * as THREE from 'three';
import { ZONES } from './config.js';

export class ZoneSystem {
  constructor(world) {
    this.world = world;
    this.current = null;
    this.beacons = [];
    this.nearBeacon = null;

    const ringGeo = new THREE.TorusGeometry(0.39, 0.018, 8, 28);
    for (const z of ZONES) {
      const grp = new THREE.Group();
      const col = new THREE.Color(z.color);
      const mat = new THREE.MeshBasicMaterial({ color: col });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.rotation.x = Math.PI / 2;
      grp.add(ring);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 1.45, 6),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75 })
      );
      pole.position.y = .72;
      grp.add(pole);
      // floating letter sprite
      const can = document.createElement('canvas');
      can.width = 128; can.height = 128;
      const c = can.getContext('2d');
      c.beginPath(); c.arc(64, 64, 52, 0, 7);
      c.fillStyle = "#292824"; c.fill();
      c.lineWidth = 4; c.strokeStyle = '#fffbe8'; c.stroke();
      c.fillStyle = '#fffbe8';
      c.font = 'bold 62px Georgia, serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(z.id, 64, 68);
      const st = new THREE.CanvasTexture(can);
      st.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthTest: true }));
      sp.scale.setScalar(.49);
      sp.position.y = 1.66;
      grp.add(sp);

      const tp = z.tp;
      const y = z.floor ?? this.world.phys.groundAt(tp[0], tp[1], 1000);
      grp.position.set(tp[0], y + 0.12, tp[1]);
      grp.visible=false;
      this.world.scene.add(grp);
      this.beacons.push({ zone: z, grp, ring, baseY: y + 0.12 });
    }
  }

  update(t, playerPos, clean = false) {
    // zone toasts
    let inZone = null;
    for (const z of ZONES) {
      if ((z.id === 'C' && playerPos.y < 6) || (z.id === 'D' && playerPos.y >= 6)) continue;
      if (z.id === 'G' && (playerPos.y > 4.5 || playerPos.z < 67 || playerPos.z > 76)) continue;
      const d = Math.hypot(playerPos.x - z.pos[0], playerPos.z - z.pos[1]);
      const nearArrival = Math.hypot(playerPos.x-z.tp[0],playerPos.z-z.tp[1])<4.2;
      if (nearArrival || d < z.radius || (z.id==='G' && Math.abs(playerPos.x)<75)) { inZone = z; if (z.id !== 'B') break; } // B is huge, others take priority
    }
    if (inZone && inZone !== this.current) {
      this.current = inZone;
      document.dispatchEvent(new CustomEvent('zone', { detail: inZone }));
    } else if (!inZone) {
      this.current = null;
    }

    // beacon animation + nearest interactable
    const previous = this.nearBeacon;
    this.nearBeacon = null;
    let bestD = 4.2;
    for (const b of this.beacons) {
      b.ring.rotation.z = t * 0.8;
      b.grp.position.y = b.baseY + Math.sin(t * 1.7 + b.grp.position.x * 0.1) * 0.09;
      const d = playerPos.distanceTo(b.grp.position);
      b.grp.visible = !clean && d > 3.7 && d < 32;
      if (d < bestD) { bestD = d; this.nearBeacon = b.zone; }
    }
    if(previous !== this.nearBeacon) document.dispatchEvent(new CustomEvent('nearInteract', { detail: this.nearBeacon }));
  }
}
