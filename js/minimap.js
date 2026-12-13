// Corner minimap: player-centred, north-up canvas.
import { ZONES, RIVER_POINTS, ROAD_POINTS, RAIL_POINTS, MINE } from './config.js';
import { sampleSpline } from './util.js';
import { outside } from './hoops.js';
const courtBounds=outside.bounds;

export class Minimap {
  constructor(canvas, player) {
    this.cv = canvas;
    this.player = player;
    this.ctx = canvas.getContext('2d');
    this.scale = 0.20; // px per meter
    this.river = sampleSpline(RIVER_POINTS, 6);
    this.road = sampleSpline(ROAD_POINTS, 5);
    this.rail = sampleSpline(RAIL_POINTS, 5);
    this.sidings = MINE.sidings.map(path=>sampleSpline(path,5));
  }

  _poly(pts, cx, cy, px, pz) {
    const c = this.ctx, s = this.scale;
    c.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const x = cx + (pts[i][0] - px) * s;
      const y = cy + (pts[i][1] - pz) * s;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.stroke();
  }

  update() {
    const c = this.ctx, W = this.cv.width, H = this.cv.height;
    const cx = W / 2, cy = H / 2;
    const p = this.player.pos, s = this.scale;
    c.clearRect(0, 0, W, H);
    c.save();
    c.beginPath();
    c.arc(cx, cy, W / 2 - 3, 0, 7);
    c.clip();
    // paper
    c.fillStyle = 'rgba(240,232,208,0.92)';
    c.fillRect(0, 0, W, H);
    // river
    c.strokeStyle = '#78907f'; c.lineWidth = 10;
    this._poly(this.river, cx, cy, p.x, p.z);
    // road
    c.strokeStyle = '#b59a6a'; c.lineWidth = 3;
    this._poly(this.road, cx, cy, p.x, p.z);
    // rail
    c.strokeStyle = '#5a4a3a'; c.lineWidth = 1.6;
    this._poly(this.rail, cx, cy, p.x, p.z);
    c.lineWidth=.68;
    for(const path of this.sidings)this._poly(path,cx,cy,p.x,p.z);
    c.strokeStyle='#844c31';c.setLineDash([2,2]);
    for(const route of MINE.flyways)this._poly([route.from,route.to],cx,cy,p.x,p.z);
    c.setLineDash([]);
    const yard=MINE.loader;
    c.fillStyle='#71645a';
    c.fillRect(cx+(yard.west-p.x)*s,cy+(yard.centerZ-yard.depth/2-p.z)*s,(yard.east-yard.west)*s,yard.depth*s);
    // stadium pitch rect
    c.fillStyle = '#8fac6a';
    c.fillRect(cx + (-52.5 - p.x) * s, cy + (-35 - p.z) * s, 105 * s, 70 * s);
    c.strokeStyle = '#5f7c4a'; c.lineWidth = 1;
    c.strokeRect(cx + (-52.5 - p.x) * s, cy + (-35 - p.z) * s, 105 * s, 70 * s);
    // buildings (v2): head + wing, empty, plant; courts
    c.fillStyle = '#d8d2c4';
    c.fillRect(cx + (-114 - p.x) * s, cy + (-13 - p.z) * s, 14 * s, 26 * s);
    c.fillRect(cx + (-160 - p.x) * s, cy + (-10 - p.z) * s, 46 * s, 20 * s);
    c.fillRect(cx + (-102 - p.x) * s, cy + (-37 - p.z) * s, 24 * s, 12 * s);
    c.fillStyle = '#8a8274';
    c.fillRect(cx + (-368 - p.x) * s, cy + (-18 - p.z) * s, 34 * s, 22 * s);
    c.fillStyle = '#7fae7a';
    c.fillRect(cx + (-152 - p.x) * s, cy + (18 - p.z) * s, 40 * s, 24 * s);
    c.fillStyle = '#b5766a';
    c.fillRect(cx+(courtBounds.x0-p.x)*s,cy+(courtBounds.z0-p.z)*s,
      (courtBounds.x1-courtBounds.x0)*s,(courtBounds.z1-courtBounds.z0)*s);
    // zone badges
    c.font = 'bold 11px Georgia';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const z of ZONES) {
      const x = cx + (z.pos[0] - p.x) * s + (z.id==='R'?-4:z.id==='F'?3:0);
      const y = cy + (z.pos[1] - p.z) * s + (z.id==='R'?5:z.id==='F'?-4:0);
      if (x < 8 || x > W - 8 || y < 8 || y > H - 8) continue;
      c.beginPath(); c.arc(x, y, 8, 0, 7);
      c.fillStyle = z.color; c.fill();
      c.strokeStyle = '#fdf6e3'; c.lineWidth = 1.4; c.stroke();
      c.fillStyle = '#fdf6e3'; c.fillText(z.id, x, y + 0.5);
    }
    // player arrow (rotates with yaw; map stays north-up)
    c.translate(cx, cy);
    c.rotate(-this.player.yaw);
    c.fillStyle = '#c0392b';
    c.strokeStyle = '#fdf6e3'; c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(0, -9); c.lineTo(6, 7); c.lineTo(0, 3.5); c.lineTo(-6, 7);
    c.closePath(); c.fill(); c.stroke();
    c.restore();
    // rim
    c.beginPath();
    c.arc(cx, cy, W / 2 - 2.5, 0, 7);
    c.strokeStyle = '#8a6f4d'; c.lineWidth = 3; c.stroke();
    // N label
    c.fillStyle = '#5a4632';
    c.font = 'bold 12px Georgia';
    c.fillText('N', cx, 12);
  }
}
