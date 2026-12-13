// Placement within the vestibule is inferred. The service hatch faces
// the incoming swimmers, with a clear route to the pool and to the stairs.
import * as THREE from 'three';
import { Fabrication,paint } from './fabrication.js';

export function porter(g,phys){
  const work=new Fabrication(),box=(...v)=>work.box(...v);
  const timber=paint(0x764930,'MASONRY'),oak=paint(0x9a704a,'MASONRY');
  const pine=paint(0x447979,'ENAMEL'),cream=paint(0xe2d7b9,'MASONRY');
  const brass=paint(0xaf8854,'STEEL'),black=paint(0x252e2f);
  const glass=new THREE.MeshBasicMaterial({color:0x9cc8cc,transparent:true,opacity:.146,depthWrite:false});
  const paper=new THREE.MeshBasicMaterial({color:0xb5a980});
  const glow=new THREE.MeshBasicMaterial({color:0xffdfab});
  const x=-104.737,z=3.854,w=3.986,d=2.964,s=z-d/2;
  // Leave a walkable staff doorway in the west return.
  phys.addBoxC(x,1.712,s,w,.0+3.22,.14,{walk:false});
  phys.addBoxC(x,1.712,z+d/2,w,3.22,.153,{walk:false});
  phys.addBoxC(x+w/2,1.712,z,.14,3.22,d,{walk:false});
  phys.addBoxC(x-w/2,1.712,s+.324,.14,3.22,.727,{walk:false});
  phys.addBoxC(x-w/2,1.712,z+1.13,.14,3.22,.727,{walk:false});
  // Painted timber enclosure with a service door on the short return.
  box(cream,x,1.79,z+d/2,w,3.26,.125);
  box(pine,x,.692,z+d/2-.079,w,1.079,.077);
  box(cream,x,3.419,z,w+.237,.136,d+.242);
  box(timber,x,3.314,z,w+.152,.092,d+.197);
  box(pine,x,.64,s,w,.979,.104);
  for(const u of [-1,1]){
    if(u<0){
      for(const v of [-1,1]){
        box(pine,x-w/2,.64,z+v*1.111,.131,.978,.741);
        box(glass,x-w/2,2.237,z+v*1.111,.019,2.051,.741);
        for(const r of [-1,1])box(timber,x-w/2,1.741,z+v*1.111+r*.369,.122,3.156,.081);
      }
      box(timber,x-w/2,2.694,z,.128,.129,d);
      box(glass,x-w/2,2.97,z,.024,.53,1.476);
      continue;
    }
    box(pine,x+u*w*.5,.641,z,.126,.976,d);
    box(timber,x+u*w*.5,2.176,z,.134,.098,d+.066);
    box(glass,x+u*w*.5,2.258,z,.019,2.053,d);
    for(let j=0;j<5;j++)box(timber,x+u*w*.5,1.738,s+j*d/4,.122,3.156,.079);
    box(timber,x+u*1.96,1.726,s,.166,3.2,.172);
  }
  box(cream,x,2.915,s,w,.792,.106);
  for(let j=0;j<24;j++)box(pine,x-1.912+j*.166,.649,s-.059,.15,.858,.032);
  for(const y of [.213,1.094,2.051,2.521,3.284])box(timber,x,y,s-.032,w,.074,.147);
  for(let j=1;j<6;j++){
    box(timber,x+w*(j/6-.5),2.263,s-.017,.047,.474,.124);
    if(j!==3)box(timber,x+w*(j/6-.5),1.583,s-.017,.074,.933,.122);
  }
  box(glass,x,2.28,s,w,.424,.019);
  for(const u of [-1,1])box(glass,x+1.314*u,1.585,s,1.21,.894,.024);
  box(glass,x,1.905,s,1.256,.25,.023);
  box(timber,x,1.772,s,1.37,.057,.099);
  box(oak,x,1.124,s,2.01,.079,.621);
  for(const u of [-1,1])box(timber,x+u*.796,.99,s-.149,.071,.354,.069,0,-.745);
  // Ledger, desk lamp, key rack, shelf and chair.
  for(let i=0;i<2;i++)box(paper,x-.122+.18*i,1.175,s-.023,.178,.024,.281,.06,0,.034*(2*i-1));
  box(black,x+.225,1.19,s-.051,.012,.013,.19,-.33);
  box(timber,x,1.03,s+.571,2.265,.082,.784);
  box(black,x-.578,1.114,s+.45,.383,.091,.219);
  box(black,x-.575,1.193,s+.386,.421,.077,.081);
  work.cyl(brass,x+.533,1.123,s+.51,.109,.056);
  work.cyl(brass,x+.533,1.343,s+.51,.018,.396);
  work.link(brass,[x+.533,1.533,s+.51],[x+.294,1.67,s+.51],.018);
  work.cyl(pine,x+.274,1.637,s+.51,.119,.113);
  work.cyl(glow,x+.274,1.575,s+.51,.092,.026);
  box(oak,x-.988,1.91,z+1.379,1.326,1.056,.083);
  for(let i=0;i<7;i++)for(let j=0;j<3;j++){
    const a=x-1.502+i*.176,b=1.626+j*.304;
    box(brass,a,b,z+1.286,.018,.021,.125);
    if((i*3+j*4)%5>1)box(paper,a,b-.062,z+1.256,.069,.105,.017,0,0,.29*Math.sin(i*23+j));
  }
  for(const h of [.982,1.47,1.924])box(timber,x+1.05,h,z+1.206,1.378,.049,.406);
  for(let i=0;i<6;i++)box(i%2?pine:cream,x+.61+i*.12,1.683,z+1.19,.106,.382,.309,0,0,-.052);
  box(pine,x,.645,z+.082,.546,.082,.522);
  box(pine,x,.989,z+.345,.573,.669,.086);
  for(const u of [-1,1])for(const v of [-1,1])work.cyl(black,x+.223*u,.383,z+.082+v*.18,.019,.49);
  phys.addBoxC(x,.62,s+.47,2.23,.971,1.379,{walk:false});
  phys.addBoxC(x,.825,z+.187,.573,1.123,.736,{walk:false});
  // Second registration desk and spare seat, visible through the side glass.
  box(oak,x+1.528,.977,z+.049,.788,.077,1.864);
  box(timber,x+1.84,.523,z+.049,.114,.858,1.746);
  for(const v of [-1,1])box(timber,x+1.297,.511,z+.041+v*.806,.091,.909,.081);
  box(paper,x+1.377,1.041,z+.196,.321,.038,.25,.143);
  box(pine,x+.951,.626,z+.396,.509,.087,.533);
  box(pine,x+.686,.882,z+.396,.076,.586,.521);
  for(const u of [-1,1])for(const v of [-1,1])work.cyl(black,x+.951+u*.197,.384,z+.396+v*.206,.018,.444);
  phys.addBoxC(x+1.344,.721,z+.065,1.38,1.211,1.858,{walk:false});
  box(glow,x,3.277,z-.37,1.088,.053,.131);
  box(pine,x,2.911,s-.086,2.007,.428,.063);
  const sign=document.createElement('canvas');sign.width=768;sign.height=132;
  const c=sign.getContext('2d');c.fillStyle='#254c4e';c.fillRect(0,0,768,132);
  c.lineWidth=3;c.strokeStyle='#d1b773';c.strokeRect(5,5,758,122);
  c.textAlign='center';c.fillStyle='#f1deb0';c.font='600 58px Sylfaen, sans-serif';
  c.fillText('მიმღები   ·   RECEPTION',384,86,717);
  const map=new THREE.CanvasTexture(sign);map.colorSpace=THREE.SRGBColorSpace;
  const placard=new THREE.Mesh(new THREE.PlaneGeometry(1.927,.346),new THREE.MeshBasicMaterial({map}));
  placard.rotation.y=Math.PI;placard.position.set(x,2.911,s-.12);g.add(placard);
  work.flush(g,{bevel:.006,shadow:false});
}
