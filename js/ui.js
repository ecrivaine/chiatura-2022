// HUD, title card, info panels, toasts, mobile controls, debug stats.
import { t, local, nameOf, onLanguage } from './language.js';
import { ZONES, VIEWPOINTS } from './config.js';

export class UI {
  constructor(player, gameMap, ambience) {
    this.player = player;
    this.map = gameMap;
    this.amb = ambience;
    this.near = null;
    this.clean = false;
    this.story = false;
    this.panelOpen = false;

    this.$ = (id) => document.getElementById(id);
    this.toastEl = this.$('toast');
    this.zoneNameEl = this.$('zoneName');
    this.oreEl = this.$('oreCount');
    this.promptEl = this.$('prompt');
    this.panelEl = this.$('infoPanel');
    this.debugEl = this.$('debug');
    this._toastTimer = null;
    onLanguage(()=>{
      this.refreshText();
      if(this.toastText)this.toastEl.textContent=this.toastText();
    });
    this.$('freeRoam').addEventListener('click',()=>{
      if(!this.map.open)return;
      if(this.player.pursuit&&!window.confirm(t('switchConfirm')))return;
      this.setStory(!this.story);
      if(this.story){
        document.dispatchEvent(new CustomEvent('fastTravel',{detail:ZONES.find(z=>z.id==='A')}));
      }else{
        this.journey.reset();this.toggleMap(false);this.toast(()=>t('switchDone'));
      }
    });

    // ---- events from systems ----
    document.addEventListener('zone', (e) => {
      const z = e.detail;
      this.zone=z;this.drawZone();
      this.zoneNameEl.classList.add('show');
      clearTimeout(this._zoneTimer);
      this._zoneTimer = setTimeout(() => this.zoneNameEl.classList.remove('show'), 3400);
    });
    document.addEventListener('toast', (e) => this.toast(e.detail));
    document.addEventListener('ore', (e) => {
      const { found, total } = e.detail;
      this.oreEl.textContent = `✦ ${found} / ${total}`;
      this.toast(()=>local('撿到錳礦石','Manganese ore collected')+` · ${found} / ${total}`);
    });
    document.addEventListener('allOre', () => {
      this.player.flyUnlocked = true;
      this.toast(()=>t(this.player.isTouch?'unlockTouch':'unlock'),6000);
      this.$('flyBtn').style.display = this.player.isTouch ? 'flex' : 'none';
    });
    document.addEventListener('nearInteract', (e) => {
      this.near = e.detail;
      this.drawPrompt();
    });
    document.addEventListener('fastTravel', (e) => {
      const z = e.detail;
      this.player.teleport(z.tp[0], z.tp[1], z.tpLook, z.floor);
      this.map.toggle(false);
      this.player.paused = false;
      this.toast(()=>local('已抵達 ','Arrived at ')+nameOf(z));
      if (!this.player.isTouch) this.player.lock();
    });
    document.addEventListener('kicked', () => this.toast(()=>t('nice')));

    // ---- keys ----
    addEventListener('keydown', (e) => {
      if (e.repeat || !player.enabled || this.ending) return;
      if (e.code === 'Escape' && this.map.open) this.toggleMap(false);
      if (e.code === 'KeyF') this.toggleTorch();
      if (e.code === 'KeyH' && !this.panelOpen && !this.map.open) {
        this.clean = !this.clean;
        this.$('hud').classList.toggle('show', !this.clean);
      }
      if(e.code==='KeyE'&&!this.map.open){
        if(!this.panelOpen&&this.shooting?.inside()){
          if(this.shooting.held){this.shooting.dropBall();return;}
          if(this.shooting.pickup())return;
        }
        this.tryInspect();
      }
      if (e.code === 'KeyM' && !this.panelOpen) this.toggleMap();
      if (e.code === 'KeyP') this.debugEl.classList.toggle('show');
      if (e.code === 'Escape' && this.panelOpen) this.closePanel();
    });
    // click to kick (desktop, when locked)
    addEventListener('mousedown', e => {
      if(e.button!==0)return;
      if (document.pointerLockElement && !this.panelOpen) {
        if(this.shooting?.inside()){this.shooting.begin();return;}
        document.dispatchEvent(new CustomEvent('tryKick', {
          detail: { pos: this.player.pos, pitch: this.player.pitch },
        }));
      }
    });

    // ---- buttons ----
    this.$('mapBtn').addEventListener('click', () => this.toggleMap());
    this.$('mapClose').addEventListener('click', () => this.toggleMap(false));
    this.$('panelClose').addEventListener('click', () => this.closePanel());
    this.$('torchBtn').addEventListener('click', () => this.toggleTorch());
    this.$('muteBtn').addEventListener('click', () => {
      const m = this.amb.toggleMute();
      this.$('muteBtn').setAttribute('aria-pressed', String(m));this.soundLabel();
    });
    this.$('inspectBtn').addEventListener('click', () => this.tryInspect());
    this.$('kickBtn').addEventListener('click', () => {
      if(this.shooting?.inside())return;
      document.dispatchEvent(new CustomEvent('tryKick', {
        detail: { pos: this.player.pos, pitch: this.player.pitch },
      }));
    });
    this.$('flyBtn').addEventListener('click', () => this.player.toggleFly());

    // Gate and mine starts follow the memory. Other locations open in free roam.
    const start = (zoneId) => {
      if (this.player.enabled) return;
      this.setStory(!zoneId || zoneId==='F');
      if (zoneId) {
        const z = VIEWPOINTS[location.hash] || ZONES.find(entry => entry.id === zoneId);
        player.teleport(...z.tp, z.tpLook, z.floor);
      }
      this.$('titleCard').classList.add('hidden');
      this.player.enabled = true;
      this.amb.start();
      if (!this.player.isTouch) this.player.lock();
      document.getElementById('hud').classList.add('show');
      if (this.player.isTouch) document.getElementById('touchControls').classList.add('show');
    };
    this.$('startBtn').addEventListener('click', () => start(false));
    this.$('poolBtn').addEventListener('click', () => start(this.$('poolBtn').dataset.startZone));
    // re-lock on canvas click
    document.getElementById('c').addEventListener('click', () => {
      if (this.player.enabled && !this.ending && !this.panelOpen && !this.map.open && !this.player.isTouch) {
        this.player.lock();
      }
    });
  }

  setStory(story){
    this.story=this.map.story=story;
    this.player.relaxed=!story;
    if(story&&this.player.fly)this.player.toggleFly();
    document.body.classList.toggle('story',story);
    const btn=this.$('freeRoam');
    btn.hidden=false;btn.dataset.copy=story?'exitStory':'chooseStart';
    btn.textContent=t(btn.dataset.copy);
    this.map.refresh();
  }

  drawZone(){
    if(this.zone)this.zoneNameEl.innerHTML='<b>'+this.zone.id+'</b> · '+nameOf(this.zone);
  }

  drawPrompt(){
    const show=!!this.near&&!this.panelOpen&&!this.player.pursuit;
    this.promptEl.classList.toggle('show',show);
    this.$('inspectBtn').style.display=this.player.isTouch&&show?'flex':'none';
    if(!show){this.promptEl.textContent='';return;}
    const hint=this.player.isTouch?local('輕觸查看','Tap Inspect'):local('按 E 查看','E to inspect');
    this.promptEl.textContent=hint+' · '+nameOf(this.near);
  }

  drawPanel(){
    const z=this.panelZone;if(!z)return;
    this.$('panelTitle').innerHTML='<span class="badge" style="background:'+z.color+'">'+z.id+'</span> '+nameOf(z);
    this.$('panelText').textContent=local(z.desc,z.descEn);
    for(const img of this.$('panelGallery').children)img.alt=nameOf(z);
    this.$('infoPanel').querySelector('.panelFoot').hidden=!z.photos.length;
  }

  refreshText(){
    this.drawZone();this.drawPrompt();this.drawPanel();
    this.$('flyBtn').textContent=t(this.player.fly?'land':'fly');
    this.soundLabel();
  }

  soundLabel(){
    const b=this.$('muteBtn');
    b.dataset.label=this.amb.muted?'unmute':'mute';
    b.title=t(b.dataset.label);b.setAttribute('aria-label',b.title);
  }

  toggleTorch() {
    this.player.torch = !this.player.torch;
    this.$('torchBtn').setAttribute('aria-pressed', String(this.player.torch));
  }

  toast(msg, ms = 2800) {
    this.toastText=typeof msg==='function'?msg:()=>msg;
    this.toastEl.textContent=this.toastText();
    this.toastEl.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }

  toggleMap(force) {
    if(this.ending)return;
    this.player.keys = {};
    this.player.joy.x = this.player.joy.y = 0;
    if(!this.map.open)this.map.refresh();
    const open = this.map.toggle(force);
    this.player.paused = open;
    if (open) {
      this.shooting?.cancel();
      document.exitPointerLock?.();
    } else if (this.player.enabled && !this.player.isTouch && !this.panelOpen) {
      this.player.lock();
    }
  }

  tryInspect() {
    if (this.ending || this.intercept?.() || this.player.pursuit) return;
    if (this.panelOpen) { this.closePanel(); return; }
    if (!this.near) return;
    this.openPanel(this.near);
  }

  openPanel(z) {
    this.player.paused = true;
    this.player.keys = {};
    this.panelOpen = true;
    document.exitPointerLock?.();
    this.panelZone=z;
    const gal = this.$('panelGallery');
    gal.innerHTML = '';
    for (const ph of z.photos) {
      const img = document.createElement('img');
      img.src = `assets/photos/${ph}`;
      img.loading = 'lazy';
      img.alt = nameOf(z);
      gal.appendChild(img);
    }
    this.drawPanel();this.drawPrompt();
    this.panelEl.classList.add('visible');
  }

  closePanel() {
    this.player.paused = false;
    this.panelOpen = false;
    this.panelEl.classList.remove('visible');this.drawPrompt();
    if (this.player.enabled && !this.player.isTouch && !this.map.open) this.player.lock();
  }

  updateDebug(renderer, fps) {
    if (!this.debugEl.classList.contains('show')) return;
    const i = renderer.info;
    this.debugEl.textContent =
      `${fps.toFixed(0)} fps · ${local('繪製','calls')} ${i.render.calls} · ${local('三角形','tris')} ${(i.render.triangles / 1e6).toFixed(2)}M · ${local('幾何','geo')} ${i.memory.geometries} · ${local('材質','tex')} ${i.memory.textures}`;
  }
}
