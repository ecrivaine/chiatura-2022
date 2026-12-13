// Small botanical studies are drawn once on transparent canvas. A tile
// covers the last metre or two of wood, never a whole nearby crown.
import * as THREE from 'three';
import { mulberry32, clamp } from './util.js';

const TAU=Math.PI*2;
const rgb=(r,g,b)=>'rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')';
function atlas(cell,paint) {
  const image=document.createElement('canvas');
  image.width=image.height=cell*4;
  const c=image.getContext('2d');
  for(let i=0;i<16;i++){
    c.save();c.translate(i%4*cell,Math.floor(i/4)*cell);
    c.scale(cell/512,cell/512);c.beginPath();c.rect(5,5,502,502);c.clip();
    c.lineCap='round';c.lineJoin='round';
    paint(c,i,mulberry32(503160+i*125));
    c.restore();
  }
  const tex=new THREE.CanvasTexture(image);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=2;
  return tex;
}

function stem(c,p,q,w,ink,bend=0){
  c.strokeStyle=ink;c.lineWidth=w;c.beginPath();
  c.moveTo(...p);c.quadraticCurveTo((p[0]+q[0])*.5+bend,(p[1]+q[1])*.5,...q);c.stroke();
}

function blade(c,x,y,a,len,w,tone,lance,vein){
  c.save();c.translate(x,y);c.rotate(a);
  const warm=122+tone*34;
  // Two surfaces meet along a pale vein. The tip turns off-axis.
  c.fillStyle=rgb(16+warm*tone*.77,27+154*tone,12+55*tone);
  c.beginPath();c.moveTo(0,0);
  if(lance)c.quadraticCurveTo(len*.54,-w*1.58,len,-w*.28);
  else {
    c.bezierCurveTo(len*.07,-w*.9,len*.33,-w*.99,len*.53,-w*.82);
    c.lineTo(len*.48,-w*.69);c.lineTo(len*.78,-w*.65);
    c.lineTo(len*.75,-w*.53);c.lineTo(len,-w*.13);
  }
  c.quadraticCurveTo(len*.36,w*1.86,0,0);c.fill();
  c.fillStyle='rgba(24,40,18,.23)';c.beginPath();c.moveTo(0,0);
  c.lineTo(len,-w*.18);c.quadraticCurveTo(len*.36,w*1.86,0,0);c.fill();
  if(vein)stem(c,[0,0],[len*.81,-w*.12],.77,'rgba(219,216,121,.57)');
  c.restore();
}

function twig(c,k,rng){
  const pine=k>=9&&k<13, lance=k>=6&&k<9;
  const sparse=k>=13;
  const main=[254,503],branches=[];
  const rand=(a,b)=>a+(b-a)*rng();
  function branch(p,q,wide,n){
    const angle=Math.atan2(q[1]-p[1],q[0]-p[0]);
    let start=p;
    for(let i=0;i<n;i++){
      const u=(i+1)/n;
      const end=[p[0]+(q[0]-p[0])*u+rand(-4,4),p[1]+(q[1]-p[1])*u+rand(-4,4)];
      stem(c,start,end,wide*(1-u*.76),'#534433');
      const side=i%2?-1:1;
      const a=angle+side*rand(.59,1.21);
      const len=(1.-.68*u)*rand(62,146);
      const tip=[clamp(end[0]+Math.cos(a)*len,47,465),clamp(end[1]+Math.sin(a)*len,50,439)];
      branches.push([end,tip,rand(.39,.76)+.12*u]);
      start=end;
    }
    branches.push([start,[q[0],Math.max(34,q[1]-34)],rand(.48,.83)]);
  }
  if(pine){
    const dx=rand(-64,64);
    stem(c,main,[256+dx,36],5,'#443725');
    for(let i=0;i<28;i++){
      const u=(i+1)/29,side=i%2?1:-1;
      const x=256+u*dx,y=475-u*417;
      const extent=(1-u*.67)*rand(120,235);
      const tip=[clamp(x+side*extent,40,472),y-rand(16,83)];
      branches.push([[x,y],tip,rand(.32,.64)]);
      stem(c,[x,y],tip,2.6,'#3b3523');
    }
  }else{
    const fork=[rand(219,288),rand(325,396)];
    stem(c,main,fork,7,'#4a3829',rand(-9,9));
    branch(fork,[rand(188,330),rand(77,123)],5,8);
    for(const j of [-1,1]){
      branch(fork,[256+j*rand(98,168),rand(155,235)],3.6,sparse?4:7);
      if(!sparse)branch([251,470],[256+j*rand(139,185),rand(270,351)],3.2,6);
    }
  }
  for(const [p,q,t] of branches){
    stem(c,p,q,pine?2.3:1.63,'#51472c');
    const angle=Math.atan2(q[1]-p[1],q[0]-p[0]);
    const n=pine?19:sparse?6:lance?12:9;
    for(let j=0;j<n;j++){
      const u=(j+rng())/n,side=j%2?-1:1;
      const a=angle+side*rand(.34,1.33)+(lance?.23:0);
      const x=p[0]+u*(q[0]-p[0]),y=p[1]+u*(q[1]-p[1]);
      const v=rand(.58,1.29)*t*(.82+.36*u);
      if(pine){
        const len=rand(17,39);
        const ink=rgb(18+93*v,31+129*v,23+64*v);
        for(let m=0;m<5;m++){
          const da=a+rand(-.49,.49);
          stem(c,[x,y],[x+Math.cos(da)*len,y+Math.sin(da)*len],rand(1.2,2.7),ink);
        }
      }else{
        const len=rand(16,36)*(lance?1.23:1);
        const w=len*rand(.21,.46)*(lance?.55:1);
        blade(c,x,y,a,len,w,v,lance,len>23);
      }
    }
  }
}

export function makeSprays(small){
  return atlas(small?256:512,twig);
}

// Tree-line silhouettes for the far wall of the gorge. Different branching
// records break up the skyline. Shadows are painted below each spray and
// the renderer adds the geographic light direction, haze and stand colour.
function silhouette(c,k,rng){
  const fir=k>=8&&k<11, spire=k===11||k===12, shrub=k>12;
  const rand=(a,b)=>a+(b-a)*rng();
  const base=rand(218,286),topX=rand(192,308);
  const rooted=[base,506],rootY=shrub?454:rand(343,395);
  const centres=[];
  stem(c,rooted,[base,rootY],shrub?3:11,'#393325');
  function mass(x,y,r,t){
    centres.push([x,y,r,t]);
  }
  if(fir){
    stem(c,[base,rootY],[topX,39],6,'#352e22');
    for(let i=0;i<30;i++){
      const t=i/30,y=442-392*t;
      const x=base+(topX-base)*t;
      const a=rand(0,TAU);
      const length=rand(116,212)*(k===9?(.32+.68*Math.sin((t+.03)*3.04)):Math.pow(1-t,.71));
      for(let j=0;j<3;j++){
        const side=Math.cos(a+2.1*j);
        const endX=clamp(x+side*length,39,473),dy=rand(-35,12);
        stem(c,[x,y],[endX,y+dy],2.35,'#35382a');
        for(let t=0;t<5;t++){
          const f=(t+rng())/5;
          mass(x+(endX-x)*f,y+f*dy+7*Math.sin(f*3.14),(1.-.56*i/30)*rand(16,35),rand(.37,.75));
        }
      }
    }
  }else{
    // Offset the leaders and the lower limbs separately instead of
    // stamping the same round treetop at different scales.
    const count=shrub?11:spire?18:13+k%4;
    const lean=rand(-59,59),lobes=3+k%3,rotation=rand(0,TAU);
    for(let j=0;j<count;j++){
      const a=j*2.399+rand(-.37,.37),rho=Math.sqrt((j+.4)/count);
      const reach=rho*(.87+.27*Math.cos(lobes*a+rotation)+rand(-.09,.12));
      let x=249+Math.cos(a)*reach*166;
      let y=241+Math.sin(a)*reach*(spire?162:131);
      x+=lean*(.48-y/512);
      if(!spire&&!shrub){
        if(k%3===0)y-=34*(1.-rho);
        if(k%3===1)y+=.197*(x-245);
        if(k%3===2)y+=36*Math.sin(a+rotation);
      }
      x=clamp(x,71,441);y=clamp(y,77,378);
      if(spire)x+=(topX-246)*(.6-y/512);
      if(shrub)y+=38;
      const joint=[base*.72+x*.28,rootY*.66+y*.34];
      stem(c,[base,rootY+8],joint,rand(3,7),'#423a2a');stem(c,joint,[x,y],rand(1,3),'#3a3625');
      const light=rand(.49,.9)*(1.18-y/790);
      const n=spire?11:18;
      for(let m=0;m<n;m++){
        const b=m*2.4+rng(),d=rand(12,77);
        mass(x+Math.cos(b)*d,y+Math.sin(b)*d,rand(15,49),light*rand(.69,1.19));
      }
    }
  }
  centres.sort((a,b)=>b[1]-a[1]);
  for(const [cx,cy,rad,value] of centres){
    const x=clamp(cx,rad+10,502-rad),y=clamp(cy,rad+9,488-rad);
    const s=fir?.78:1;
    const h=rad*(fir?.46:spire?.99:rand(.59,.91));
    for(let j=0;j<(fir?24:49);j++){
      const phi=rng()*TAU,d=Math.sqrt(rng());
      const v=(.81-.466*Math.sin(phi)*d)*value*rand(.46,1.54);
      c.fillStyle=rgb(13+111*v*s,24+131*v,14+62*v+(fir?9:0));
      c.beginPath();
      c.ellipse(x+Math.cos(phi)*rad*d*.92,y+Math.sin(phi)*h*d,rad*rand(.065,.28),h*rand(.075,.235),phi*.21,0,TAU);
      c.fill();
    }
  }
}

export function makeTreeLine(small){
  return atlas(small?192:320,silhouette);
}
