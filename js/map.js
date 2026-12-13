// Full-screen expedition map (M key). Hand-drawn style SVG generated from the
// same config data that builds the 3D world — geometry cannot drift (spec §7).
// Click a zone badge to fast-travel.
import { ZONES, RIVER_POINTS, ROAD_POINTS, RAIL_POINTS, MINE, ORES, WALK } from './config.js';
import {t, local, onLanguage} from './language.js';
import { sampleSpline } from './util.js';
import { outside } from './hoops.js';
const courtBounds=outside.bounds;

// world -> map coords. World window: x[-540, 300], z[-300, 340]
const WX0 = -540, WX1 = 300, WZ0 = -300, WZ1 = 340;
const MW = 1050, MH = 800;
const mx = (x) => ((x - WX0) / (WX1 - WX0)) * MW;
const mz = (z) => ((z - WZ0) / (WZ1 - WZ0)) * MH;

function pathFrom(points, closeSmooth = false) {
  const s = sampleSpline(points, 6);
  let d = `M ${mx(s[0][0]).toFixed(1)} ${mz(s[0][1]).toFixed(1)}`;
  for (let i = 1; i < s.length; i++) d += ` L ${mx(s[i][0]).toFixed(1)} ${mz(s[i][1]).toFixed(1)}`;
  return d;
}

export class GameMap {
  constructor(container, player, collectibles) {
    this.player = player;
    this.collect = collectibles;
    this.open = false;
    this.el = container;
    this.story=false;
    onLanguage(()=>this.refresh());
    this.refresh();
  }

  refresh(){
    this.el.innerHTML = this._svg();
    this.marker = this.el.querySelector('#playerMarker');
    this.oreEls = [...this.el.querySelectorAll('.oreMark')];

    this.el.querySelectorAll('.zoneBadge').forEach((b) => {
      b.addEventListener('click', () => {
        const z = ZONES.find((zz) => zz.id === b.dataset.zone);
        if (!z||this.story) return;
        document.dispatchEvent(new CustomEvent('fastTravel', { detail: z }));
      });
    });
  }

  _svg() {
    const riverD = pathFrom(RIVER_POINTS);
    const roadD = pathFrom(ROAD_POINTS);
    const railD = pathFrom(RAIL_POINTS);
    const yard = MINE.loader;
    const tracks = MINE.sidings.map(curve=>'<path d="'+pathFrom(curve)+'" fill="none" stroke="#564d43" stroke-width="1.65"/>').join('');
    const oreYard = MINE.stockpiles.map(([x,z,w,h])=>`
      <ellipse cx="${mx(x)}" cy="${mz(z)}" rx="${w*.59}" ry="${h*.59}" fill="#6f6152" stroke="#50483f"/>
      <path d="M${mx(x)-w*.34} ${mz(z)+1}l${w*.22} ${-h*.28}l${w*.27} ${h*.23}" stroke="#af9b7b" fill="none"/>`).join('');
    const lines=MINE.flyways.map(({from:[x,z],to:[x2,z2]},i)=>`
      <line x1="${mx(x)}" y1="${mz(z)}" x2="${mx(x2)}" y2="${mz(z2)}" stroke="#6e4935" stroke-width="1.6" stroke-dasharray="${i?'3 5':'8 4'}"/>
      <rect x="${mx(x2)-4}" y="${mz(z2)-4}" width="8" height="8" fill="#77462c" />
    `).join('');

    const short={A:['大門','Gate'],B:['體育場','Stadium'],C:['籃球館','Gym'],D:['泳池','Pool'],
      E:['露天球場','Courts'],F:['選礦廠','Ore yard'],G:['拱廊','Arcade'],H:['空樓','Ruin'],R:['索道','Ropeway']};
    const zoneBadges = ZONES.map((z) => {
      const nud = z.mapNudge || [0, 0];
      const x = mx(z.pos[0]) + nud[0], y = mz(z.pos[1]) + nud[1];
      const lx = x, ly = y + 34;
      return `
      <g class="zoneBadge" data-zone="${z.id}" style="cursor:${this.story?'default':'pointer'}">
        <circle cx="${x}" cy="${y}" r="17" fill="${z.color}" stroke="#fdf6e3" stroke-width="2.5"/>
        <text x="${x}" y="${y + 6}" text-anchor="middle" font-size="19" font-weight="bold"
              font-family="Georgia,serif" fill="#fdf6e3">${z.id}</text>
        <text x="${lx}" y="${ly}" text-anchor="middle" font-size="15" font-weight="bold"
              font-family="'Noto Serif TC',Georgia,serif" fill="#4a3826" stroke="#f2e8d0" stroke-width="3.5" paint-order="stroke">${local(...short[z.id])}</text>
      </g>`;
    }).join('');

    const oreMarks = ORES.map((o, i) => `
      <g class="oreMark" data-i="${i}">
        <text x="${mx(o.pos[0])}" y="${mz(o.pos[1]) + 4}" text-anchor="middle" font-size="13" fill="#7a4fc0">✦</text>
      </g>`).join('');

    // forest hatching blobs around the outside
    const forest = [
      [80, 90, 200, 120], [420, 60, 260, 90], [820, 100, 200, 110],
      [90, 700, 240, 120], [500, 730, 300, 100], [900, 680, 200, 130],
      [60, 400, 130, 180], [990, 400, 120, 200],
    ].map(([cx, cy, rx, ry], i) => `
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#forestHatch)" opacity="0.55"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#7a8a5a" stroke-width="1.4" stroke-dasharray="7 5" opacity="0.7"/>
    `).join('');

    // stadium footprint
    const stX = mx(0), stY = mz(0);
    const pw = (105 / (WX1 - WX0)) * MW, ph = (70 / (WZ1 - WZ0)) * MH;

    return `
<svg viewBox="0 0 ${MW} ${MH}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%">
  <defs>
    <pattern id="forestHatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <rect width="14" height="14" fill="#a8b586"/>
      <line x1="0" y1="0" x2="0" y2="14" stroke="#7a8a5a" stroke-width="2.5"/>
    </pattern>
    <radialGradient id="paperVin" cx="50%" cy="45%" r="75%">
      <stop offset="0%" stop-color="#f6edd8"/>
      <stop offset="78%" stop-color="#efe2c4"/>
      <stop offset="100%" stop-color="#e0cda4"/>
    </radialGradient>
  </defs>

  <rect width="${MW}" height="${MH}" fill="url(#paperVin)"/>
  <rect x="10" y="10" width="${MW - 20}" height="${MH - 20}" fill="none"
        stroke="#8a6f4d" stroke-width="3" rx="14"/>
  <rect x="18" y="18" width="${MW - 36}" height="${MH - 36}" fill="none"
        stroke="#8a6f4d" stroke-width="1" rx="10" stroke-dasharray="2 5"/>

  ${forest}

  <!-- Kvirila river -->
  <path d="${riverD}" fill="none" stroke="#5f7268" stroke-width="30" stroke-linecap="round" opacity="0.9"/>
  <path d="${riverD}" fill="none" stroke="#78907f" stroke-width="20" stroke-linecap="round"/>
  <path d="${riverD}" fill="none" stroke="#9fb3a2" stroke-width="4" stroke-dasharray="16 22" stroke-linecap="round" opacity="0.8"/>
  <text x="${mx(-120)}" y="${mz(-150) - 24}" font-size="17" font-style="italic" font-family="Georgia,serif"
        fill="#53695c" transform="rotate(-3 ${mx(-120)} ${mz(-150) - 24})">${t('river')}</text>
  <text x="${mx(-60)}" y="${mz(222) + 38}" font-size="14" font-style="italic" font-family="Georgia,serif" fill="#53695c">${t('river')}</text>

  <!-- railway -->
  <path d="${railD}" fill="none" stroke="#5a4a3a" stroke-width="3"/>
  <path d="${railD}" fill="none" stroke="#f2e8d0" stroke-width="2" stroke-dasharray="7 7"/>

  <!-- road -->
  <path d="${roadD}" fill="none" stroke="#b59a6a" stroke-width="6" stroke-linecap="round" opacity="0.85"/>
  <path d="${roadD}" fill="none" stroke="#8a6f4d" stroke-width="1.4" stroke-dasharray="3 6"/>

  ${tracks}
  <!-- stadium footprint (apron ring) -->
  <ellipse cx="${stX}" cy="${stY}" rx="${(98 / (WX1 - WX0)) * MW}" ry="${(52 / (WZ1 - WZ0)) * MH}" fill="none" stroke="#7a6248" stroke-width="2.5"/>
  <rect x="${stX - pw / 2}" y="${stY - ph / 2}" width="${pw}" height="${ph}" fill="#8fac6a" stroke="#5f7c4a" stroke-width="1.6" rx="3"/>
  <rect x="${stX - pw / 2 + 4}" y="${stY - ph / 2 + 4}" width="${pw - 8}" height="${ph - 8}" fill="none" stroke="#e8f0dc" stroke-width="1" rx="2"/>
  <!-- stands: north = open terraces, south = main stand over the arcade -->
  <rect x="${mx(-73)}" y="${mz(-72)}" width="${mx(73) - mx(-73)}" height="${mz(-46) - mz(-72)}" fill="#a89a86" stroke="#6a5a44" stroke-width="1.2" rx="4"/>
  <text x="${stX}" y="${mz(-59) + 4}" text-anchor="middle" font-size="9" font-family="Georgia,serif" fill="#6a5033">${t('north')}</text>
  <rect x="${mx(-75)}" y="${mz(46)}" width="${mx(75) - mx(-75)}" height="${mz(76) - mz(46)}" fill="#c9b990" stroke="#6a5a44" stroke-width="1.2" rx="4"/>
  <text x="${stX}" y="${mz(62) + 4}" text-anchor="middle" font-size="9" font-family="Georgia,serif" fill="#6a5033">${t('south')}</text>

  <!-- sports complex + empty building + courts (v2 evidence layout) -->
  <rect x="${mx(-114)}" y="${mz(-13)}" width="${mx(-100) - mx(-114)}" height="${mz(13) - mz(-13)}" fill="#e3ddd2" stroke="#6a5a44" stroke-width="1.5" rx="2"/>
  <rect x="${mx(-160)}" y="${mz(-10)}" width="${mx(-114) - mx(-160)}" height="${mz(10) - mz(-10)}" fill="#e8e2d4" stroke="#6a5a44" stroke-width="1.5" rx="2"/>
  <rect x="${mx(-102)}" y="${mz(-37)}" width="${mx(-78) - mx(-102)}" height="${mz(-25) - mz(-37)}" fill="#cfc4b0" stroke="#6a5a44" stroke-width="1.5" rx="2"/>
  <rect x="${mx(-152)}" y="${mz(18)}" width="${mx(-112) - mx(-152)}" height="${mz(42) - mz(18)}" fill="#7fae7a" stroke="#a03a2e" stroke-width="1.8" rx="2"/>
  <rect x="${mx(courtBounds.x0)}" y="${mz(courtBounds.z0)}" width="${mx(courtBounds.x1)-mx(courtBounds.x0)}" height="${mz(courtBounds.z1)-mz(courtBounds.z0)}" fill="#b5766a" stroke="#8a4a3e" stroke-width="1.4" rx="2"/>

  <!-- washing plant: main building, thickener rings, skeleton hall, bunker, barracks -->
  <rect x="${mx(-368)}" y="${mz(-18)}" width="${mx(-334) - mx(-368)}" height="${mz(4) - mz(-18)}" fill="#8a8274" stroke="#4a443c" stroke-width="1.6" rx="2"/>
  <circle cx="${mx(-310)}" cy="${mz(-42)}" r="${(10 / (WX1 - WX0)) * MW}" fill="none" stroke="#6a5a44" stroke-width="2"/>
  <circle cx="${mx(-336)}" cy="${mz(-52)}" r="${(9 / (WX1 - WX0)) * MW}" fill="none" stroke="#6a5a44" stroke-width="2"/>
  <rect x="${mx(-410)}" y="${mz(-19)}" width="${mx(-386) - mx(-410)}" height="${mz(-5) - mz(-19)}" fill="none" stroke="#8a4a2a" stroke-width="1.8" stroke-dasharray="4 3" rx="2"/>
  <rect x="${mx(yard.west)}" y="${mz(yard.centerZ-yard.depth/2)}" width="${mx(yard.east)-mx(yard.west)}" height="${mz(yard.depth)-mz(0)}" fill="#946d51" stroke="#483e34"/>
  <rect x="${mx(-450)}" y="${mz(35)}" width="${mx(-410) - mx(-450)}" height="11" fill="#ded9cf" stroke="#6a5a44" stroke-width="1.2" transform="rotate(7 ${mx(-450)} ${mz(35)})"/>
  ${oreYard}
  ${lines}
  <!-- level crossing -->
  <text x="${mx(248)}" y="${mz(-1) + 4}" text-anchor="middle" font-size="13" fill="#8a4a3e">✕</text>

  <g class="walkMarks" font-family="Georgia,serif" fill="#733b30" stroke="#f6ead4" stroke-width="3.2" paint-order="stroke" font-size="13">
    <path d="M${mx(WALK.gate[0])} ${mz(WALK.gate[1]-6)}v18" stroke="#733b30" stroke-width="3"/>
    <text x="${mx(-199)}" y="${mz(113)}" text-anchor="middle">${t('mineGate')}</text>
    <path d="M${mx(74)} ${mz(44)}l-4 -6 -5 7" fill="none" stroke="#733b30" stroke-width="3"/>
    <text x="${mx(88)}" y="${mz(74)}">${t('stairs')}</text>
    <circle cx="${mx(WALK.car[0])}" cy="${mz(WALK.car[1])}" r="6"/>
    <text x="${mx(213)}" y="${mz(19)}">${t('waiting')}</text>
    <text x="${MW*.5}" y="${MH-47}" text-anchor="middle">${this.story?'':t('travelWarning')}</text>
  </g>
  ${oreMarks}
  ${zoneBadges}

  <!-- player marker -->
  <g id="playerMarker" pointer-events="none">
    <polygon points="0,-13 8,9 0,4 -8,9" fill="#c0392b" stroke="#fdf6e3" stroke-width="2"/>
    <circle r="3" cy="0" fill="#fdf6e3"/>
  </g>

  <!-- compass -->
  <g transform="translate(${MW - 74}, 84)">
    <circle r="34" fill="#f2e8d0" stroke="#8a6f4d" stroke-width="2"/>
    <polygon points="0,-26 6,6 0,0 -6,6" fill="#c0392b" stroke="#5a4632" stroke-width="1"/>
    <polygon points="0,26 6,-6 0,0 -6,-6" fill="#e8dcc0" stroke="#5a4632" stroke-width="1" transform="rotate(180)"/>
    <text y="-40" text-anchor="middle" font-size="16" font-weight="bold" font-family="Georgia,serif" fill="#5a4632">N</text>
  </g>

  <!-- scale bar (200 m) -->
  <g transform="translate(60, ${MH - 52})">
    <rect x="0" y="0" width="${(200 / (WX1 - WX0)) * MW}" height="6" fill="#5a4632"/>
    <rect x="0" y="0" width="${(100 / (WX1 - WX0)) * MW}" height="6" fill="#f2e8d0" stroke="#5a4632" stroke-width="1"/>
    <text x="${(100 / (WX1 - WX0)) * MW}" y="22" text-anchor="middle" font-size="12" font-family="Georgia,serif" fill="#5a4632">200 m</text>
  </g>

  <!-- legend -->
  <g transform="translate(52, 577)" font-family="Georgia,serif" fill="#5a4632">
    <rect x="-18" y="-24" width="235" height="128" fill="#f6edd8" stroke="#8a6f4d" stroke-width="1.6" rx="8" opacity="0.94"/>
    <text font-size="16" font-weight="bold">${t('legend')}</text>
    <line x1="0" y1="16" x2="30" y2="16" stroke="#78907f" stroke-width="8" stroke-linecap="round"/>
    <text x="40" y="21" font-size="12.5">${t('river')}</text>
    <line x1="0" y1="38" x2="30" y2="38" stroke="#5a4a3a" stroke-width="3"/>
    <line x1="0" y1="38" x2="30" y2="38" stroke="#f2e8d0" stroke-width="2" stroke-dasharray="5 5"/>
    <text x="40" y="43" font-size="12.5">${t('railway')}</text>
    <line x1="0" y1="60" x2="30" y2="60" stroke="#b59a6a" stroke-width="5" stroke-linecap="round"/>
    <text x="40" y="65" font-size="12.5">${t('gravel')}</text>
    <text x="8" y="87" font-size="14" fill="#7a4fc0">✦</text>
    <text x="40" y="87" font-size="12.5">${t('ore')}</text>
  </g>

  <text x="${MW / 2}" y="46" text-anchor="middle" font-size="26" font-weight="bold"
        font-family="'Noto Serif TC',Georgia,serif" fill="#4a3826">${t('mapName')}</text>
  <text x="${MW / 2}" y="68" text-anchor="middle" font-size="13" font-style="italic"
        font-family="Georgia,serif" fill="#6a563e">${t('mapRegion')}</text>
  <text x="${MW / 2}" y="${MH - 26}" text-anchor="middle" font-size="11" font-family="Georgia,serif" fill="#49392c" stroke="#efe4cf" stroke-width="3" paint-order="stroke">${t(this.story?(this.player.pursuit?'walkBack':'walkMap'):'travel')}</text>
</svg>`;
  }

  toggle(force) {
    this.open = force !== undefined ? force : !this.open;
    this.el.closest('#mapOverlay').classList.toggle('visible', this.open);
    return this.open;
  }

  update() {
    if (!this.open) return;
    const p = this.player.pos;
    const deg = (-this.player.yaw * 180) / Math.PI;
    this.marker.setAttribute('transform', `translate(${mx(p.x).toFixed(1)}, ${mz(p.z).toFixed(1)}) rotate(${deg.toFixed(1)})`);
    if (this.collect) {
      this.collect.items.forEach((it, i) => {
        if (it.taken && this.oreEls[i]) this.oreEls[i].style.display = 'none';
      });
    }
  }
}
