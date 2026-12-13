// First-person controller: desktop pointer-lock + mobile joystick/touch-look.
// Gravity, jump, step-up stairs, optional fly mode (unlocked by collecting all ore).
import * as THREE from 'three';
import { clamp } from './util.js';
import { t } from './language.js';
import { pair } from './linkedShadow.js';
import { SPAWN } from './config.js';

export class Player {
  constructor(camera, phys, dom) {
    this.camera = camera;
    this.phys = phys;
    this.dom = dom;
    this.pos = new THREE.Vector3(SPAWN.pos[0], SPAWN.pos[1], SPAWN.pos[2]);
    this.vel = new THREE.Vector3();
    this.yaw = SPAWN.yaw;
    this.pitch = 0.035;
    this.eyeH = pair.eye;
    this.grounded = false;
    this.fly = false;
    this.flyUnlocked = false;
    this.enabled = false;
    this.torch = false;
    this.paused = false;
    addEventListener('blur', () => { this.keys = {}; this.jumpQueued = false; });
    this.isTouch = matchMedia('(pointer: coarse)').matches;

    this.keys = {};
    this.joy = { x: 0, y: 0, active: false };
    this.lookTouch = null;
    this.jumpQueued = false;

    addEventListener('keydown', (e) => {
      if (e.repeat || this.paused || !this.enabled) return;
      this.keys[e.code] = true;
      if (e.code === 'Space') { this.jumpQueued = true; e.preventDefault(); }
      if (e.code === 'KeyG' && this.flyUnlocked && this.relaxed) this.toggleFly();
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });

    document.addEventListener('mousemove', (e) => {
      if (this.paused || document.pointerLockElement !== dom) return;
      this.yaw -= e.movementX * 0.0023;
      this.pitch = clamp(this.pitch - e.movementY * 0.0023, -1.45, 1.45);
    });
  }

  toggleFly() {
    this.fly = !this.fly;
    document.getElementById('flyBtn').textContent=t(this.fly?'land':'fly');
    this.vel.set(0, 0, 0);
    document.dispatchEvent(new CustomEvent('toast', {
      detail: ()=>t(this.fly?(this.isTouch?'glide':'flight'):'landed'),
    }));
  }

  lock() { if (!this.isTouch) this.dom.requestPointerLock?.()?.catch(() => {}); }

  teleport(x, z, look, floor) {
    this.pos.set(x, (floor ?? this.phys.groundAt(x, z, 1000)) + 0.02, z);
    this.vel.set(0, 0, 0);
    this.jumpQueued = false;
    if (look) {
      this.yaw = Math.atan2(-look[0], -look[2]);
      this.pitch = look[1];
    }
  }

  update(dt) {
    if (!this.enabled || this.paused) return;
    const sprint = this.keys['ShiftLeft'] || this.keys['ShiftRight'];
    const speed = this.fly ? 26 : this.pursuit ? (sprint ? 5.65 : this.slowSteps ? 1.07 : 3.45) : (sprint ? 8.2 : 4.6);

    let mx = 0, mz = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) mz += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) mz -= 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
    if (this.joy.active) { mx += this.joy.x; mz += this.joy.y; }
    const L = Math.hypot(mx, mz);
    if (L > 1) { mx /= L; mz /= L; }

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const dirX = (-sin * mz + cos * mx);
    const dirZ = (-cos * mz - sin * mx);

    if (this.fly) {
      this.pos.x += dirX * speed * dt;
      this.pos.z += dirZ * speed * dt;
      let vy = 0;
      if (this.keys['Space']) vy += speed * 0.7;
      if (this.keys['ControlLeft'] || this.keys['KeyC']) vy -= speed * 0.7;
      this.pos.y += vy * dt;
      const gmin = this.phys.groundAt(this.pos.x, this.pos.z, this.pos.y + 2) + 0.4;
      this.pos.y = clamp(this.pos.y, gmin, 320);
      this.jumpQueued = false;
    } else {
      // horizontal
      this.pos.x += dirX * speed * dt;
      this.pos.z += dirZ * speed * dt;
      // resolve walls
      const headY = this.pos.y + this.eyeH;
      const [rx, rz] = this.phys.resolve(this.pos.x, this.pos.z, this.pos.y, headY);
      this.pos.x = rx; this.pos.z = rz;
      // gravity
      this.vel.y -= 22 * dt;
      this.pos.y += this.vel.y * dt;
      const ground = this.phys.groundAt(this.pos.x, this.pos.z, this.pos.y);
      if (this.pos.y <= ground + 0.02) {
        this.pos.y = ground;
        this.vel.y = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
      }
      if (this.jumpQueued) {
        if (this.grounded) this.vel.y = 7.4;
        this.jumpQueued = false;
      }
      // river / pool splash-out safety net: respawn if deep under terrain water level
      if (this.pos.y < -11.5) {
        document.dispatchEvent(new CustomEvent('toast', { detail: ()=>t('riverFall') }));
        this.teleport(SPAWN.pos[0], SPAWN.pos[2], [-1, 0, 0]);
      }
    }

    // camera
    this.camera.position.set(this.pos.x, this.pos.y + this.eyeH, this.pos.z);
    const cp = Math.cos(this.pitch);
    this.camera.lookAt(
      this.pos.x - Math.sin(this.yaw) * cp,
      this.pos.y + this.eyeH + Math.sin(this.pitch),
      this.pos.z - Math.cos(this.yaw) * cp
    );
  }

  // ---- mobile bindings (called by ui.js with element refs) ----
  bindTouch(joyEl, lookEl, jumpBtn) {
    const joyKnob = joyEl.querySelector('.knob');
    const R = 44;
    const setKnob = (dx, dy) => { joyKnob.style.transform = `translate(${dx}px, ${dy}px)`; };
    joyEl.addEventListener('touchstart', (e) => { this.joy.active = true; e.preventDefault(); }, { passive: false });
    joyEl.addEventListener('touchmove', (e) => {
      const t = e.targetTouches[0];
      const r = joyEl.getBoundingClientRect();
      let dx = t.clientX - (r.left + r.width / 2);
      let dy = t.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = dx / d * R; dy = dy / d * R; }
      this.joy.x = dx / R; this.joy.y = -dy / R;
      setKnob(dx, dy);
      e.preventDefault();
    }, { passive: false });
    const end = () => { this.joy.active = false; this.joy.x = this.joy.y = 0; setKnob(0, 0); };
    joyEl.addEventListener('touchend', end);
    joyEl.addEventListener('touchcancel', end);

    lookEl.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      this.lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
    }, { passive: true });
    lookEl.addEventListener('touchmove', (e) => {
      if (!this.lookTouch) return;
      for (const t of e.changedTouches) {
        if (t.identifier !== this.lookTouch.id) continue;
        this.yaw -= (t.clientX - this.lookTouch.x) * 0.0052;
        this.pitch = clamp(this.pitch - (t.clientY - this.lookTouch.y) * 0.0052, -1.45, 1.45);
        this.lookTouch.x = t.clientX; this.lookTouch.y = t.clientY;
      }
    }, { passive: true });
    lookEl.addEventListener('touchend', () => { this.lookTouch = null; });
    jumpBtn.addEventListener('touchstart', (e) => { this.jumpQueued = true; e.preventDefault(); }, { passive: false });
  }
}
