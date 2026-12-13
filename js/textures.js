// Procedural canvas textures — every surface carries weathering (Pillar 3).
import * as THREE from 'three';
import { mulberry32 } from './util.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, repeat = 1, ry = null) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, ry === null ? repeat : ry);
  t.anisotropy = 4;
  return t;
}

function noiseOver(ctx, w, h, rng, n, alpha, dark = true) {
  for (let i = 0; i < n; i++) {
    const g = rng() * 255 | 0;
    ctx.fillStyle = dark
      ? `rgba(${g * 0.3 | 0},${g * 0.3 | 0},${g * 0.28 | 0},${alpha})`
      : `rgba(${g},${g},${g},${alpha})`;
    ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 3, 1 + rng() * 3);
  }
}

function streaks(ctx, w, h, rng, n, color, maxLen) {
  for (let i = 0; i < n; i++) {
    const x = rng() * w, y = rng() * h * 0.5, len = maxLen * (0.3 + rng() * 0.7);
    const grd = ctx.createLinearGradient(x, y, x, y + len);
    grd.addColorStop(0, color.replace('A', '0.25'));
    grd.addColorStop(1, color.replace('A', '0'));
    ctx.fillStyle = grd;
    ctx.fillRect(x, y, 1 + rng() * 2.5, len);
  }
}

export function makeTextures() {
  const T = {};
  const rng = mulberry32(20220730);

  // ---- weathered concrete (stands, steps) ----
  {
    const [c, x] = canvas(512, 512);
    x.fillStyle = '#9b948a'; x.fillRect(0, 0, 512, 512);
    noiseOver(x, 512, 512, rng, 9000, 0.055);
    streaks(x, 512, 512, rng, 60, 'rgba(60,58,52,A)', 200);
    for (let i = 0; i < 26; i++) { // patches / spalling
      x.fillStyle = `rgba(${120 + rng() * 60 | 0},${115 + rng() * 50 | 0},${105 + rng() * 40 | 0},0.25)`;
      x.beginPath(); x.ellipse(rng() * 512, rng() * 512, 20 + rng() * 60, 12 + rng() * 40, rng() * 3, 0, 7); x.fill();
    }
    x.strokeStyle = 'rgba(50,48,44,0.35)'; x.lineWidth = 1.2; // cracks
    for (let i = 0; i < 14; i++) {
      x.beginPath(); let px = rng() * 512, py = rng() * 512; x.moveTo(px, py);
      for (let s = 0; s < 6; s++) { px += (rng() - 0.5) * 70; py += rng() * 40; x.lineTo(px, py); }
      x.stroke();
    }
    T.concrete = tex(c, 3);
  }

  // ---- cream plaster (arcade) ----
  {
    const [c, x] = canvas(512, 512);
    x.fillStyle = '#cfc0a0'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i++) {
      x.fillStyle = `rgba(${170 + rng() * 60 | 0},${150 + rng() * 55 | 0},${115 + rng() * 45 | 0},0.28)`;
      x.beginPath(); x.ellipse(rng() * 512, rng() * 512, 26 + rng() * 80, 18 + rng() * 60, rng() * 3, 0, 7); x.fill();
    }
    for (let i = 0; i < 7; i++) { // blue paint remnants low on wall
      x.fillStyle = `rgba(${70 + rng() * 30 | 0},${110 + rng() * 40 | 0},${140 + rng() * 40 | 0},0.11)`;
      x.beginPath(); x.ellipse(rng() * 512, 430 + rng() * 80, 30 + rng() * 60, 12 + rng() * 22, 0, 0, 7); x.fill();
    }
    noiseOver(x, 512, 512, rng, 7000, 0.05);
    streaks(x, 512, 512, rng, 46, 'rgba(90,80,60,A)', 260);
    T.plaster = tex(c, 2);
  }

  // ---- cracked asphalt with grass tufts ----
  {
    const [c, x] = canvas(512, 512);
    x.fillStyle = '#5a5856'; x.fillRect(0, 0, 512, 512);
    noiseOver(x, 512, 512, rng, 12000, 0.07, false);
    x.strokeStyle = 'rgba(30,30,30,0.55)'; x.lineWidth = 1.6;
    for (let i = 0; i < 22; i++) {
      x.beginPath(); let px = rng() * 512, py = rng() * 512; x.moveTo(px, py);
      for (let s = 0; s < 8; s++) { px += (rng() - 0.5) * 90; py += (rng() - 0.5) * 90; x.lineTo(px, py); }
      x.stroke();
    }
    for (let i = 0; i < 90; i++) { // pale patches
      x.fillStyle = `rgba(${100 + rng() * 40 | 0},${98 + rng() * 38 | 0},${94 + rng() * 34 | 0},0.18)`;
      x.beginPath(); x.ellipse(rng() * 512, rng() * 512, 8 + rng() * 40, 6 + rng() * 26, rng() * 3, 0, 7); x.fill();
    }
    for (let i = 0; i < 60; i++) { // grass in cracks
      x.fillStyle = `rgba(${70 + rng() * 30 | 0},${105 + rng() * 40 | 0},${45 + rng() * 25 | 0},0.5)`;
      x.fillRect(rng() * 512, rng() * 512, 2 + rng() * 3, 2 + rng() * 4);
    }
    T.asphalt = tex(c, 8);
  }

  // Pitch colour and markings are evaluated in metres in turf.js.
  // ---- gravel ----
  {
    const [c, x] = canvas(256, 256);
    x.fillStyle = '#97old'; x.fillStyle = '#978c74'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const g = 120 + rng() * 110;
      x.fillStyle = `rgba(${g | 0},${g * 0.93 | 0},${g * 0.78 | 0},0.5)`;
      x.beginPath(); x.arc(rng() * 256, rng() * 256, 0.8 + rng() * 2.2, 0, 7); x.fill();
    }
    T.gravel = tex(c, 10);
  }

  // ---- ore-blackened ground ----
  {
    const [c, x] = canvas(256, 256);
    x.fillStyle = '#2e2b28'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const g = 20 + rng() * 70;
      x.fillStyle = `rgba(${g | 0},${g * 0.95 | 0},${g * 0.88 | 0},0.5)`;
      x.beginPath(); x.arc(rng() * 256, rng() * 256, 0.8 + rng() * 2.6, 0, 7); x.fill();
    }
    for (let i = 0; i < 26; i++) {
      x.fillStyle = `rgba(${90 + rng() * 40 | 0},${60 + rng() * 30 | 0},${30 + rng() * 20 | 0},0.2)`;
      x.beginPath(); x.ellipse(rng() * 256, rng() * 256, 12 + rng() * 30, 8 + rng() * 20, rng() * 3, 0, 7); x.fill();
    }
    T.oreGround = tex(c, 12);
  }

  // ---- rusty metal ----
  {
    const [c, x] = canvas(256, 256);
    x.fillStyle = '#6e3f24'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) {
      x.fillStyle = `rgba(${120 + rng() * 80 | 0},${60 + rng() * 45 | 0},${25 + rng() * 25 | 0},0.35)`;
      x.beginPath(); x.ellipse(rng() * 256, rng() * 256, 10 + rng() * 40, 6 + rng() * 26, rng() * 3, 0, 7); x.fill();
    }
    noiseOver(x, 256, 256, rng, 4000, 0.09);
    streaks(x, 256, 256, rng, 40, 'rgba(40,20,10,A)', 120);
    T.rust = tex(c, 2);
  }

  // ---- corrugated white metal (pool wall / warehouses) ----
  {
    const [c, x] = canvas(256, 256);
    x.fillStyle = '#d9d9d4'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 16) {
      const g = x.createLinearGradient(i, 0, i + 16, 0);
      g.addColorStop(0, 'rgba(120,120,118,0.35)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.25)');
      g.addColorStop(1, 'rgba(120,120,118,0.35)');
      x.fillStyle = g; x.fillRect(i, 0, 16, 256);
    }
    streaks(x, 256, 256, rng, 26, 'rgba(140,90,50,A)', 140);
    T.corrugated = tex(c, 4, 1);
  }

  // ---- sports building facade: white plaster + big grid windows w/ iron grilles ----
  {
    const [c, x] = canvas(1024, 512);
    x.fillStyle = '#e8e6df'; x.fillRect(0, 0, 1024, 512);
    noiseOver(x, 1024, 512, rng, 5000, 0.04);
    streaks(x, 1024, 512, rng, 60, 'rgba(110,105,92,A)', 190);
    // two window bands (upper small, main tall)
    const win = (wx, wy, ww, wh) => {
      x.fillStyle = '#3d454d'; x.fillRect(wx, wy, ww, wh);
      const g = x.createLinearGradient(wx, wy, wx + ww, wy + wh);
      g.addColorStop(0, 'rgba(160,190,210,0.5)'); g.addColorStop(0.5, 'rgba(70,90,105,0.28)'); g.addColorStop(1, 'rgba(150,175,195,0.42)');
      x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
      x.strokeStyle = '#e8e6df'; x.lineWidth = 4;
      const cols = Math.max(2, ww / 34 | 0), rows = Math.max(2, wh / 34 | 0);
      for (let i = 1; i < cols; i++) { x.beginPath(); x.moveTo(wx + (ww * i) / cols, wy); x.lineTo(wx + (ww * i) / cols, wy + wh); x.stroke(); }
      for (let i = 1; i < rows; i++) { x.beginPath(); x.moveTo(wx, wy + (wh * i) / rows); x.lineTo(wx + ww, wy + (wh * i) / rows); x.stroke(); }
      // arched iron grille hint
      x.strokeStyle = 'rgba(240,240,238,0.8)'; x.lineWidth = 2;
      for (let i = 0; i < cols; i++) {
        const ax = wx + (ww * i) / cols, aw = ww / cols;
        x.beginPath(); x.arc(ax + aw / 2, wy + wh - 6, aw / 2 - 3, Math.PI, 0); x.stroke();
      }
    };
    for (let i = 0; i < 6; i++) win(30 + i * 166, 40, 118, 60);        // upper band
    for (let i = 0; i < 6; i++) win(30 + i * 166, 150, 130, 200);      // main band
    x.fillStyle = 'rgba(120,112,95,0.35)'; x.fillRect(0, 500, 1024, 12); // plinth grime
    T.sportsFacade = tex(c, 1); T.sportsFacade.wrapS = THREE.RepeatWrapping;
  }

  // ---- empty building facade (broken windows) ----
  {
    const [c, x] = canvas(1024, 512);
    x.fillStyle = '#ded8cb'; x.fillRect(0, 0, 1024, 512);
    noiseOver(x, 1024, 512, rng, 6000, 0.06);
    streaks(x, 1024, 512, rng, 90, 'rgba(90,85,72,A)', 240);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) {
      const wx = 26 + i * 126, wy = 30 + r * 160, ww = 84, wh = 110;
      x.fillStyle = '#20242a'; x.fillRect(wx, wy, ww, wh);
      if (rng() < 0.7) { // shattered pane glints
        x.fillStyle = 'rgba(140,160,175,0.35)';
        x.beginPath(); x.moveTo(wx + rng() * ww, wy); x.lineTo(wx + ww, wy + rng() * wh); x.lineTo(wx + rng() * ww, wy + wh); x.closePath(); x.fill();
      }
      x.strokeStyle = '#8a8578'; x.lineWidth = 3; x.strokeRect(wx, wy, ww, wh);
      if (rng() < 0.5) { x.strokeStyle = 'rgba(60,58,52,0.6)'; x.beginPath(); x.moveTo(wx, wy + wh / 2); x.lineTo(wx + ww, wy + wh / 2); x.stroke(); }
    }
    T.emptyFacade = tex(c, 1);
  }

  // ---- apartment block facade ----
  {
    const [c, x] = canvas(512, 512);
    x.fillStyle = '#e3e0d8'; x.fillRect(0, 0, 512, 512);
    noiseOver(x, 512, 512, rng, 3000, 0.05);
    for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) {
      const wx = 22 + i * 82, wy = 26 + r * 98, ww = 54, wh = 64;
      x.fillStyle = rng() < 0.2 ? '#2b323a' : '#46525e'; x.fillRect(wx, wy, ww, wh);
      x.strokeStyle = '#cfccc2'; x.lineWidth = 3; x.strokeRect(wx, wy, ww, wh);
      x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.stroke();
      if (rng() < 0.4) { x.fillStyle = 'rgba(150,60,40,0.5)'; x.fillRect(wx - 4, wy + wh, ww + 8, 6); } // balcony hint
    }
    streaks(x, 512, 512, rng, 40, 'rgba(100,95,85,A)', 200);
    T.apartment = tex(c, 1);
  }

  // ---- hall interior: light blue wall w/ ornate white grille windows ----
  {
    const [c, x] = canvas(1024, 256);
    x.fillStyle = '#a8c4dd'; x.fillRect(0, 0, 1024, 256);
    noiseOver(x, 1024, 256, rng, 1600, 0.03, false);
    for (let i = 0; i < 8; i++) {
      const wx = 20 + i * 128, wy = 60, ww = 92, wh = 150;
      x.fillStyle = '#dfeaf2'; x.fillRect(wx, wy, ww, wh);
      const g = x.createLinearGradient(wx, wy, wx, wy + wh);
      g.addColorStop(0, 'rgba(255,250,220,0.75)'); g.addColorStop(1, 'rgba(180,200,215,0.4)');
      x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
      x.strokeStyle = '#f5f5f2'; x.lineWidth = 3;
      for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(wx + (ww * k) / 4, wy); x.lineTo(wx + (ww * k) / 4, wy + wh); x.stroke(); }
      for (let k = 1; k < 5; k++) { x.beginPath(); x.moveTo(wx, wy + (wh * k) / 5); x.lineTo(wx + ww, wy + (wh * k) / 5); x.stroke(); }
      for (let k = 0; k < 4; k++) {
        const ax = wx + (ww * k) / 4, aw = ww / 4;
        x.beginPath(); x.arc(ax + aw / 2, wy + wh - 4, aw / 2 - 2, Math.PI, 0); x.stroke();
      }
      x.strokeStyle = '#ffffff'; x.lineWidth = 5; x.strokeRect(wx, wy, ww, wh);
    }
    T.hallWall = tex(c, 1); T.hallWall.wrapS = THREE.RepeatWrapping;
  }

  // ---- THE MURAL: Soviet pool mosaic (mermaid, ship, fish, sun, swirls) ----
  {
    const [c, x] = canvas(2048, 1024);
    x.fillStyle='#779d99';x.fillRect(0,0,2048,1024);
    // swirl bands background
    const bands = ['#3fa8a0', '#7ec9c2', '#c4b264', '#8ea86a', '#5d8f8a', '#a9a0b8', '#d1c9a2', '#4d7f95', '#96c4b0', '#c9a05a'];
    for (let i = 0; i < 22; i++) {
      x.strokeStyle = bands[i % bands.length];
      x.lineWidth = 46 + (i % 4) * 20;
      x.beginPath();
      const yy = -80 + i * 58;
      x.moveTo(-50, yy);
      x.bezierCurveTo(500, yy + 180 * Math.sin(i * 0.9), 1300, yy - 200 * Math.sin(i * 0.7), 2100, yy + 120 * Math.sin(i * 1.3));
      x.stroke();
    }
    // sun
    x.fillStyle = '#d97f3d';
    x.beginPath(); x.arc(1180, 210, 90, 0, 7); x.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      x.beginPath();
      x.moveTo(1180 + Math.cos(a) * 100, 210 + Math.sin(a) * 100);
      x.lineTo(1180 + Math.cos(a + 0.14) * 175, 210 + Math.sin(a + 0.14) * 175);
      x.lineTo(1180 + Math.cos(a + 0.3) * 105, 210 + Math.sin(a + 0.3) * 105);
      x.closePath(); x.fill();
    }
    // Argonauts mosaic. Dark keylines, a raised lamp and a folding tail.
    const panel=(path,fill,ink='#343438',width=6)=>{
      const shape=new Path2D(path);
      if(fill){x.fillStyle=fill;x.fill(shape)}
      if(ink){x.strokeStyle=ink;x.lineWidth=width;x.stroke(shape)}
    };
    x.save();
    x.lineJoin='round';x.lineCap='round';
    for(let j=0;j<8;j++){
      const c=['#ebcc82','#652e25','#dcb4a3','#493133','#c18155','#332522','#dbc08f','#643927'][j];
      const d=j*14;
      panel(`M730 162 C${545-d} 33 ${620-d} 361 ${430-d} 239 S${273-d} 481 ${345-d} 518 Q${426-d} 615 ${263-d} 726`,null,c,15);
    }
    panel('M606 477 Q455 417 367 501 C168 738 321 905 502 825 Q675 682 815 724 C961 778 1176 873 1362 698 Q1283 699 1219 633 Q1164 705 1058 715 C819 720 797 446 606 477Z','#367985');
    panel('M1240 675 Q1297 580 1422 597 Q1401 652 1314 673 Q1423 699 1445 760 Q1320 780 1240 675Z','#9cc2aa');
    for(let j=0;j<6;j++){
      panel(`M ${375+j*13} ${566-j*4} C 336 746 491 706 620 ${630-j*13} Q 807 ${544-j*10} 978 ${731-j*16}`,null,j%2?'#b19458':'#274e60',7);
    }
    panel('M606 488 C664 451 585 373 653 323 Q710 291 718 251 L741 277 L739 318 Q808 326 854 368 L925 248 L946 244 Q927 412 861 434 L766 388 Q685 402 695 499 Q633 544 606 488Z','#8bb7b2');
    panel('M646 339 Q531 355 470 445 L362 373 L343 398 Q402 522 494 505 L620 419','#87b3aa');
    panel('M700 163 Q759 142 775 214 L791 244 L777 250 L770 289 Q733 305 700 269 Q671 247 672 205Z','#bbccc1');
    panel('M712 193 Q707 250 676 285 C637 296 724 377 600 393 Q647 337 618 276 Q600 170 660 139 Q748 105 770 183 Q749 171 712 193Z','#583a36');
    for(let j=0;j<4;j++)panel(`M ${738-j*13} ${156+j*2} Q${643+j*19} ${118+j*11} ${633+j*14} 226 Q${631+j*12} 262 ${646+j*9} 318`,null,'#c48757',5);
    panel('M736 212 L761 208 M743 222 L755 226 M759 262 L772 264',null,'#332728',5);
    panel('M930 265 L945 265 L962 169 L914 169Z','#a26635');
    panel('M941 182 C873 153 956 123 927 61 Q987 125 969 161 Q1021 136 984 181Z','#edb54d');
    panel('M948 177 L940 135 L966 171Z','#d85226',null);
    x.restore();
    // ship (dark hull, big sail, oars)
    x.fillStyle = '#7a3f2e';
    x.beginPath(); x.moveTo(1350, 470); x.bezierCurveTo(1450, 540, 1650, 540, 1760, 460);
    x.lineTo(1790, 420); x.lineTo(1340, 420); x.closePath(); x.fill();
    x.strokeStyle = '#4a3328'; x.lineWidth = 10;
    for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(1400 + i * 60, 470); x.lineTo(1370 + i * 60, 560); x.stroke(); }
    x.fillStyle = '#9aa7ad';
    x.beginPath(); x.moveTo(1560, 420); x.lineTo(1560, 180); x.bezierCurveTo(1440, 250, 1400, 330, 1420, 420); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(1575, 420); x.lineTo(1575, 190); x.bezierCurveTo(1690, 240, 1740, 330, 1730, 420); x.closePath(); x.fill();
    x.fillStyle = '#c9553d'; // dragon prow
    x.beginPath(); x.moveTo(1340, 430); x.bezierCurveTo(1290, 400, 1290, 340, 1330, 320);
    x.bezierCurveTo(1310, 360, 1330, 390, 1360, 405); x.closePath(); x.fill();
    panel('M1559 420 L1559 145 M1390 423 Q1515 388 1560 176 Q1607 395 1777 428',null,'#46352c',7);
    for(let j=0;j<5;j++)panel(`M ${1382+j*80} 429 l23 36 l23 -36Z`,'#d6b95b','#68452b',3);
    // fish
    const fish = (fx, fy, s, col, flip = 1) => {
      x.fillStyle = col;
      x.beginPath();
      x.ellipse(fx, fy, 60 * s, 26 * s, 0, 0, 7); x.fill();
      x.beginPath(); x.moveTo(fx + 55 * s * flip, fy);
      x.lineTo(fx + 90 * s * flip, fy - 24 * s); x.lineTo(fx + 90 * s * flip, fy + 24 * s); x.closePath(); x.fill();
      x.beginPath();x.moveTo(fx-17*s,fy-22*s);x.lineTo(fx+19*s,fy-43*s);x.lineTo(fx+36*s,fy-15*s);x.fill();
      for(let j=-1;j<=1;j++){
        x.beginPath();x.strokeStyle='#f5dfb2';x.lineWidth=4*s;
        x.moveTo(fx+(14*j+3)*s,fy-18*s);x.lineTo(fx+(14*j-4)*s,fy);x.lineTo(fx+(14*j+3)*s,fy+18*s);x.stroke();
      }
      x.fillStyle = '#f2ede0';
      x.beginPath(); x.arc(fx - 34 * s * flip, fy - 6 * s, 6 * s, 0, 7); x.fill();
    };
    fish(560, 830, 1.4, '#d96a35', -1);
    fish(880, 760, 1.1, '#5a7fc0');
    fish(1500, 700, 1.3, '#c9c04a', -1);
    fish(1750, 640, 0.9, '#d96a35');
    fish(260, 420, 0.9, '#c9803d');
    fish(1120, 560, 0.8, '#7ba0b5', -1);
    // mosaic tile grid overlay
    x.strokeStyle = 'rgba(235,230,215,0.035)'; x.lineWidth = 1.2;
    for (let gy = 0; gy < 1024; gy += 9) { x.beginPath(); x.moveTo(0, gy); x.lineTo(2048, gy + (gy % 27 === 0 ? 2 : 0)); x.stroke(); }
    for (let gx = 0; gx < 2048; gx += 9) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx + (gx % 27 === 0 ? 2 : 0), 1024); x.stroke(); }
    // grout dots to break the grid
    for (let i = 0; i < 9000; i++) {
      x.fillStyle = `rgba(60,60,58,${rng() * 0.10})`;
      x.fillRect(rng() * 2048, rng() * 1024, 2, 2);
    }
    T.mural = tex(c, 1); T.mural.wrapS = T.mural.wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---- second pool mural: geometric red sun in radiating bands (photo 172816) ----
  {
    const [c, x] = canvas(1024, 512);
    x.fillStyle = '#d9d0bd'; x.fillRect(0, 0, 1024, 512);
    const bands = ['#7a9a94', '#8a6a4a', '#b5a45a', '#5d7a74', '#c9b284', '#a08a9a', '#6a5a44', '#94b0a4'];
    for (let i = 0; i < 14; i++) {
      x.strokeStyle = bands[i % bands.length];
      x.lineWidth = 26 + (i % 3) * 12;
      x.beginPath();
      x.arc(120, 560, 180 + i * 46, -Math.PI * 0.62, Math.PI * 0.05);
      x.stroke();
    }
    // spiky red-orange sun, upper right
    x.fillStyle = '#c45530';
    const sx = 730, sy = 150;
    x.beginPath(); x.arc(sx, sy, 58, 0, 7); x.fill();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      x.beginPath();
      x.moveTo(sx + Math.cos(a - 0.09) * 62, sy + Math.sin(a - 0.09) * 62);
      x.lineTo(sx + Math.cos(a) * 128, sy + Math.sin(a) * 128);
      x.lineTo(sx + Math.cos(a + 0.09) * 62, sy + Math.sin(a + 0.09) * 62);
      x.closePath(); x.fill();
    }
    x.fillStyle = '#8a3b26';
    x.beginPath(); x.arc(sx, sy, 26, 0, 7); x.fill();
    // tile grid
    x.strokeStyle = 'rgba(235,230,215,0.11)'; x.lineWidth = 1.2;
    for (let gy = 0; gy < 512; gy += 8) { x.beginPath(); x.moveTo(0, gy); x.lineTo(1024, gy); x.stroke(); }
    for (let gx = 0; gx < 1024; gx += 8) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, 512); x.stroke(); }
    for (let i = 0; i < 4000; i++) {
      x.fillStyle = `rgba(60,60,58,${rng() * 0.1})`;
      x.fillRect(rng() * 1024, rng() * 512, 2, 2);
    }
    T.muralSun = tex(c, 1); T.muralSun.wrapS = T.muralSun.wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---- TEM2 locomotive livery (blue/yellow, rusted) ----
  const makeLoco = (base, stripe) => {
    const [c, x] = canvas(1024, 256);
    x.fillStyle = base; x.fillRect(0, 0, 1024, 256);
    x.fillStyle = stripe; x.fillRect(0, 150, 1024, 60);
    x.fillStyle = base; x.fillRect(0, 210, 1024, 46);
    // Grilles are modelled. A single number belongs on the side of the cab.
    for(let i=0;i<180;i++){
      x.fillStyle='rgba(71,53,38,'+(rng()*.22)+')';
      x.fillRect(rng()*1024,rng()*238,1+rng()*4,3+rng()*49);
    }
    // The final coating and corrosion are evaluated at world scale.
    return tex(c, 1);
  };
  T.locoBlue = makeLoco('#3e6f88', '#af9359');
  T.locoGreen = makeLoco('#7d8a70', '#d9cfa0');

  // ---- chain-link fence (alpha) ----
  {
    const [c, x] = canvas(128, 128);
    x.clearRect(0, 0, 128, 128);
    x.strokeStyle = 'rgba(190,195,200,0.9)'; x.lineWidth = 2.2;
    for (let i = -128; i < 256; i += 16) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke();
      x.beginPath(); x.moveTo(i + 128, 0); x.lineTo(i, 128); x.stroke();
    }
    T.chainlink = tex(c, 1);
    T.chainlink.transparent = true;
  }

  // ---- goal net (alpha) ----
  {
    const [c, x] = canvas(128, 128);
    x.clearRect(0, 0, 128, 128);
    x.strokeStyle = 'rgba(225,228,225,0.75)'; x.lineWidth = 1.6;
    for (let i = 0; i <= 128; i += 12) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke();
      x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke();
    }
    T.net = tex(c, 1); T.net.transparent = true;
  }

  // ---- sports building roof: white metal with faded colour stripes (satellite) ----
  {
    const [c, x] = canvas(512, 256);
    x.fillStyle = '#dcdad2'; x.fillRect(0, 0, 512, 256);
    const stripeCols = ['#c9704a', '#4a8fc9', '#c9b84a', '#6ac97a', '#b57ac9'];
    for (let i = 0; i < 14; i++) {
      x.fillStyle = stripeCols[i % stripeCols.length] + 'aa';
      x.fillRect(0, i * 19 + 4, 512, 10);
    }
    for (let i = 0; i < 512; i += 14) { // rib shading
      x.fillStyle = 'rgba(90,90,88,0.25)';
      x.fillRect(i, 0, 2, 256);
    }
    streaks(x, 512, 256, rng, 40, 'rgba(120,80,50,A)', 120);
    T.roofStripes = tex(c, 3, 1);
  }

  // ---- teal peeling interior (empty building) ----
  {
    const [c, x] = canvas(512, 512);
    x.fillStyle = '#7ba8a0'; x.fillRect(0, 0, 512, 512);
    const r3 = mulberry32(31);
    for (let i = 0; i < 70; i++) { // plaster fallen -> brick/render patches
      x.fillStyle = i % 3 ? `rgba(${150 + r3() * 40 | 0},${130 + r3() * 30 | 0},${105 + r3() * 25 | 0},0.85)` : 'rgba(122,74,56,0.85)';
      x.beginPath(); x.ellipse(r3() * 512, r3() * 512, 14 + r3() * 55, 10 + r3() * 40, r3() * 3, 0, 7); x.fill();
    }
    noiseOver(x, 512, 512, r3, 6000, 0.06);
    streaks(x, 512, 512, r3, 60, 'rgba(60,70,66,A)', 220);
    T.tealPeel = tex(c, 2);
  }

  // ---- stand seating rows: weathered concrete w/ faint blue seat paint ----
  {
    const [c, x] = canvas(512, 128);
    x.fillStyle = '#9b948a'; x.fillRect(0, 0, 512, 128);
    const r4 = mulberry32(7);
    noiseOver(x, 512, 128, r4, 2400, 0.06);
    for (let i = 0; i < 20; i++) {
      x.fillStyle = `rgba(70,110,150,${0.08 + r4() * 0.16})`;
      x.fillRect(r4() * 512, 30 + r4() * 60, 20 + r4() * 60, 16);
    }
    streaks(x, 512, 128, r4, 30, 'rgba(50,48,44,A)', 60);
    T.standRow = tex(c, 6, 1);
  }

  return T;
}
