// TEM2 nose, cab, running gear and footplate. Local +X is the short
// hood. The two units face in opposite directions on the same siding.
import * as THREE from 'three';
import { CylBatch } from '../helpers.js';
import { Fabrication, paint, collapse } from './fabrication.js';

function lettering(loco,blue){
  const plate=document.createElement('canvas');
  plate.width=768;plate.height=142;
  const c=plate.getContext('2d');
  c.fillStyle='#b6965b';c.fillRect(0,0,768,142);
  c.fillStyle='#473b34';c.font='bold 105px Arial';c.textAlign='center';
  c.fillText(blue?'ТЭМ2-2195':'ТЭМ2-2130',384,111);
  const map=new THREE.CanvasTexture(plate);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const face=paint(0xffffff,'CAB_PAINT');face.map=map;
  for(const side of [-1,1]){
    const tag=new THREE.Mesh(new THREE.PlaneGeometry(2.57,.475),face);
    tag.rotation.y=side<0?Math.PI:0;
    tag.position.set(4.6,2.002,side*1.466);
    tag.receiveShadow=true;loco.add(tag);
  }
}

export function buildTEM2(T,blue){
  const loco=new THREE.Group();
  const blocks=new Fabrication(),work=new Fabrication();
  const deck=paint(0x605047,'OXIDE'),edge=paint(0x524e44,'STEEL');
  const livery=paint(0xffffff,'CAB_PAINT');
  livery.map=blue?T.locoBlue:T.locoGreen;
  const cab=paint(blue?0x718385:0x7c8571,'CAB_PAINT');
  const body=paint(blue?0x457796:0x6c7b63,'CAB_PAINT');
  const brass=paint(blue?0xb69655:0xafa787,'CAB_PAINT');
  const glass=paint(0x21292b,'CAB_GLASS');
  const gap=paint(0x211f1c),iron=paint(0x58463d),grey=paint(0x736c63);
  const rubber=paint(0x27292a),cap=paint(0x8c784e);
  const box=(...args)=>work.box(...args);
  const pin=(...args)=>work.cyl(...args);
  const pipe=(...args)=>work.link(...args);
  const halfPi=Math.PI/2;
  blocks.box(deck,0,1.145,0,16.55,.492,3.069);
  blocks.box(edge,-.58,.612,0,3.79,.918,2.28);
  blocks.box(livery,-1.6,2.501,0,10.6,2.139,2.496);
  blocks.box(cab,4.6,2.831,0,3.009,2.793,2.906);
  blocks.box(body,7.504,2.382,0,1.476,1.938,2.039);
  blocks.box(brass,7.504,3.314,0,1.481,.212,2.045);
  blocks.box(deck,4.6,4.278,0,3.362,.163,3.21);
  blocks.box(deck,7.504,3.455,0,1.534,.088,2.128);
  blocks.box(deck,-3.52,4.11,0,.667,.73,.638);
  blocks.box(deck,-3.52,4.54,0,.808,.134,.786);
  blocks.box(deck,-3.52,3.98,0,1.06,.092,.92);
  const roof=new THREE.Mesh(new THREE.CylinderGeometry(1.25,1.25,10.6,18,1,false,0,Math.PI),body);
  roof.rotation.z=halfPi;roof.scale.set(.31,1,1);roof.position.set(-1.6,3.559,0);
  roof.receiveShadow=true;loco.add(roof);
  lettering(loco,blue);

  // Deep rubber glazing beads, a pair of panes and two mullions on
  // the cab ends. Keep the footplate handrail away from the lettering.
  for(const s of [-1,1]){
    blocks.box(glass,4.6,3.436,s*1.466,2.411,1.183,.043);
    blocks.box(glass,4.6+s*1.514,3.534,0,.04,.943,2.437);
    for(const q of [-1,1]){
      box(rubber,4.6,3.436+q*.584,s*1.492,2.436,.06,.048);
      box(grey,4.6,3.436+q*.628,s*1.503,2.501,.029,.057);
      box(rubber,4.6+q*1.194,3.436,s*1.492,.059,1.181,.044);
      box(grey,4.6+q*1.239,3.436,s*1.505,.028,1.236,.05);
      box(rubber,4.6+s*1.537,3.534+q*.472,0,.052,.071,2.49);
      box(rubber,4.6+s*1.537,3.534,q*1.199,.052,.946,.056);
      for(const h of [1.802,2.207])pin(iron,4.6+q*1.231,h,s*1.477,.017,.024,0,halfPi);
      box(iron,4.6+q*1.367,2.819,s*1.468,.037,2.741,.039);
      for(let j=0;j<10;j++)pin(grey,4.6+q*1.367,1.624+j*.274,s*1.491,.012,.018,0,halfPi);
    }
    box(rubber,4.504,3.436,s*1.497,.079,1.18,.051);
    box(grey,4.504,3.436,s*1.529,.036,1.176,.012);
    box(rubber,4.6+s*1.542,3.534,.162,.044,.94,.054);
    // Wiper arms are separate from the reflective glass.
    pipe(iron,[4.6+s*1.573,4.043,-.19],[4.6+s*1.573,3.413,-.864],.013);
    pipe(rubber,[4.6+s*1.576,3.77,-.922],[4.6+s*1.576,3.199,-.813],.016);
    box(grey,4.6,4.329,s*1.614,3.381,.074,.032);
    box(gap,4.6,4.177,s*1.509,3.056,.05,.127);
    box(grey,4.6,2.761,s*1.491,2.672,.041,.067);
    box(iron,4.6,1.699,s*1.501,2.959,.028,.047);
    // Open gap between short hood and cab, dark steel access door.
    box(gap,6.297,2.312,s*.859,.391,1.747,.069);
    box(iron,6.337,2.321,s*.904,.241,1.596,.045);
    for(const x of [6.193,6.692,8.19]){
      const z=x<6.3?1.557:1.188;
      pin(grey,x,2.319,s*z,.021,1.719);
      for(const h of [1.536,3.134])pipe(grey,[x,h,s*z],[x<6.3?x-.138:x+.132,h,s*(z-.166)],.023);
    }
    box(iron,7.49,2.37,s*1.036,1.224,1.497,.047);
    box(grey,7.49,2.37,s*1.068,1.15,1.447,.029);
    for(const h of [1.883,2.852]){
      box(gap,7.49,h,s*1.094,.932,.364,.033);
      for(let j=-3;j<=3;j++)box(iron,7.49,h+j*.051,s*1.137,.938,.022,.088,0,s*.28);
    }
    for(const x of [6.979,8.001]){
      for(const h of [1.729,2.284,3.033])pin(cap,x,h,s*1.094,.018,.035,0,halfPi);
      box(iron,x,2.398,s*1.094,.037,.206,.033);
    }
    for(let j=0;j<3;j++)box(grey,7.49,2.311+j*.067,s*1.092,.852,.022,.029);

    // Pressed hatches, hood grilles and their raised catches.
    for(let j=0;j<8;j++){
      const x=-6.257+j*1.239;
      box(iron,x-.604,2.475,s*1.266,.028,2.101,.051);
      box(gap,x,3.056,s*1.263,.932,.642,.039);
      for(let k=0;k<10;k++)box(grey,x,2.777+.063*k,s*1.306,.937,.029,.082,0,s*.344);
      for(const h of [1.618,2.711,3.399])box(iron,x,h,s*1.271,1.164,.031,.042);
      for(const h of [1.806,2.527,3.214])pin(grey,x-.567,h,s*1.295,.019,.124);
      box(iron,x+.42,2.191,s*1.321,.037,.187,.071);
      for(const h of [2.107,2.279])box(iron,x+.42,h,s*1.282,.044,.033,.112);
    }
    blocks.box(brass,0,1.309,s*1.543,16.531,.271,.103);
    box(grey,0,1.444,s*1.543,16.522,.042,.184);
    box(iron,0,1.106,s*1.543,16.482,.068,.16);
    box(iron,-.55,1.428,s*1.455,15.522,.045,.473);
    for(let j=0;j<31;j++)pin(iron,-7.966+.53*j,1.31,s*1.607,.024,.031,0,halfPi);
    // Two interrupted runs of handrail.
    for(const [start,end,n] of [[-7.627,3.094,7],[6.896,8.137,1]]){
      pipe(grey,[start,2.428,s*1.61],[end,2.428,s*1.61],.026);
      pipe(iron,[start,1.976,s*1.61],[end,1.976,s*1.61],.018);
      for(let j=0;j<=n;j++){
        const x=start+(end-start)*j/n;
        pin(grey,x,1.933,s*1.61,.024,1.022);
        box(iron,x,1.487,s*1.612,.107,.166,.09);
      }
    }
    for(const x of [-6.95,6.49]){
      for(let k=0;k<4;k++)box(iron,x,k*.271+.391,s*1.718,.81,.046,.32);
      for(const d of [-1,1])box(grey,x+d*.389,.861,s*1.76,.052,1.12,.074);
    }
    for(const d of [-1,1]){
      pin(iron,s*8.443,1.044,d*.937,.152,.472,0,0,halfPi);
      pin(edge,s*8.682,1.044,d*.937,.224,.086,0,0,halfPi);
      box(iron,s*8.249,1.212,d*.937,.12,.423,.461);
      box(iron,s*8.148,1.856,d*1.328,.055,.816,.055);
      pin(rubber,s*8.296,1.636,d*1.237,.113,.065,0,0,halfPi);
      pin(cap,s*8.339,1.636,d*1.237,.073,.042,0,0,halfPi);
    }
    pipe(grey,[s*8.148,2.253,-1.49],[s*8.148,2.253,1.49],.027);
    box(iron,s*8.331,.88,0,.663,.182,.229);
    box(gap,s*8.668,.915,0,.248,.23,.316);
    box(iron,8.264,2.394,s*.49,.045,1.443,.87);
    box(gap,8.291,2.633,s*.48,.048,.675,.718);
    for(let k=-5;k<=5;k++)box(grey,8.339,2.633+k*.059,s*.48,.081,.022,.724,0,0,.32);
    for(let k=0;k<17;k++)box(grey,-6.952,1.89+.068*k,s*.784,.083,.032,.54,0,0,-.18);
    for(const k of [-1,1])box(iron,-6.963,2.43,s*.784+.276*k,.096,1.227,.04);
    box(iron,-6.941,2.547,s*1.204,.09,2.08,.096);
    for(let k=-1;k<=1;k++)box(iron,-.54+k*1.32,.58,s*1.156,.11,.848,.06);
    // Bogie frame, axle boxes, paired springs and brake pipes.
    for(const centre of [-4.9,4.9]){
      box(rubber,centre,.731,s*1.216,4.239,.298,.238);
      box(iron,centre,.878,s*1.335,4.363,.073,.095);
      pipe(grey,[centre-2.27,.578,s*1.36],[centre+2.27,.578,s*1.36],.028);
      for(const offset of [-1.5,0,1.5]){
        const x=centre+offset;
        box(iron,x,.594,s*1.358,.498,.389,.249);
        pin(iron,x,.55,s*1.522,.171,.118,0,halfPi);
        pin(grey,x,.55,s*1.592,.107,.049,0,halfPi);
        for(let j=0;j<6;j++)pin(cap,x+.13*Math.cos(j*Math.PI/3),.55+.13*Math.sin(j*Math.PI/3),s*1.596,.015,.039,0,halfPi);
      }
      for(const dx of [-.895,-.606,.606,.895]){
        pin(rubber,centre+dx,.562,s*1.357,.095,.405);
        for(let j=0;j<6;j++)pin(grey,centre+dx,.391+j*.063,s*1.357,.115,.043);
        box(iron,centre+dx,.353,s*1.357,.295,.064,.191);
      }
    }
  }
  for(const [x,h,d] of [[-6.939,2.707,-1],[8.281,3.163,1]]){
    pin(iron,x,h,0,.195,.177,0,0,halfPi);
    pin(cap,x+d*.095,h,0,.155,.055,0,0,halfPi);
  }
  const wheels=new CylBatch(1,1,26);
  for(const x of [-6.4,-4.9,-3.4,3.4,4.9,6.4]){
    pin(rubber,x,.542,0,.13,2.748,0,halfPi);
    for(const s of [-1,1]){
      wheels.add(x,.542,s*.75,.522,.15,0,halfPi);
      wheels.add(x,.542,s*.657,.559,.042,0,halfPi);
      wheels.add(x,.542,s*.858,.346,.094,0,halfPi);
    }
  }
  loco.add(wheels.build(paint(0x343032),{shadow:false}));
  blocks.flush(loco,{bevel:.032});
  const tmp=new THREE.Group();work.flush(tmp,{shadow:false});
  const details=collapse(tmp,paint(0xffffff,'STEEL'));
  details.receiveShadow=true;
  loco.add(details);
  return loco;
}

// The walking heights are the existing four treads. Stringers, brackets,
// feet and railing are visual, leaving the centre clear in both directions.
export function platformSteps(g,phys){
  const structure=new Fabrication(),plate=paint(0x685b4b,'OXIDE'),angle=paint(0x74675a),rim=paint(0xb1965a,'ENAMEL');
  for(let j=0;j<4;j++){
    const z=75.72-j*.51,h=.41+j*.375;
    structure.box(plate,-296,h-.051,z,2.75,.102,.518);
    structure.box(rim,-296,h-.027,z+.249,2.766,.052,.028);
    for(let k=0;k<6;k++)structure.box(angle,-296,h+.003,z-.197+k*.071,2.699,.01,.019);
    for(const d of [-1,1]){
      const x=-296+d*1.288;
      structure.box(plate,x,h-.193,z,.079,.208,.156);
      structure.cyl(angle,x,h-.044,z+.204,.019,.116);
    }
    phys.addBoxC(-296,h*.5,z,2.75,h,.518,{solid:false});
  }
  for(const s of [-1,1]){
    const x=-296+s*1.288;
    structure.link(plate,[x,.057,75.948],[x,1.474,74.02],.124,.159);
    structure.box(plate,x,.058,75.861,.238,.116,.312);
    structure.box(plate,x,.682,74.17,.124,1.364,.124);
    structure.link(angle,[x,.068,74.166],[x,.682,75.189],.064,.089);
    for(const [h,z] of [[.38,75.721],[1.49,74.189]])structure.cyl(angle,x,h+.424,z,.023,1.012);
    structure.link(angle,[x,1.303,75.721],[x,2.414,74.189],.027);
    structure.link(angle,[x,2.414,74.189],[x,2.414,73.608],.027);
  }
  structure.box(plate,-296,1.498,73.806,2.746,.066,.266);
  structure.flush(g,{bevel:.005});
}
