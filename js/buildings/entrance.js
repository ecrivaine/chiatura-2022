// East entrance, looking back from the stadium in A-Zone Gate.mp4.
// Dimensions inferred from the ratios of the vehicle and pedestrian openings.
import * as THREE from 'three';
import { BoxBatch, CylBatch } from '../helpers.js';
import { mulberry32 } from '../util.js';
import { shared,sun } from '../daylight.js';
import { ENTRANCE } from '../config.js';

export function buildEntrance({phys,terrain}, group) {
  const {x,z,clearWidth,post,sideWidth}=ENTRANCE;
  const rng=mulberry32(30382);
  const piers=new BoxBatch(),caps=new BoxBatch(),curb=new BoxBatch();
  const frame=new BoxBatch(),slats=new BoxBatch(),lugs=new BoxBatch(),sheet=new BoxBatch();
  const pins=new CylBatch(1,1,16),rivets=new CylBatch(1,1,6);
  const handles=new CylBatch(1,1,22),washers=new CylBatch(1,1,16);
  const rebates=new BoxBatch(), brass=new CylBatch(1,1,22),sockets=new CylBatch(1,1,16);
  const latchPlates=new BoxBatch(),beads=new BoxBatch();
  const tips=new CylBatch(.18,1,4),pipe=new CylBatch(1,1,10);
  const material=(color,metalness=0)=>new THREE.MeshStandardMaterial({
    color,metalness,roughness:metalness?.72:.95
  });
  const stone=material(0xd6cdb2),capping=material(0x998a70),concrete=material(0x756d5e);
  const enamel=material(0xc3c8b9,.26),iron=material(0x4d5147,.38),rust=material(0x785039,.37);
  const green=material(0x416653,.29);
  const polished=material(0x897664,.69), bronze=material(0x9e7543,.52), black=material(0x171913,.23);
  const milled=material(0x67726b,.38), dark=material(0x473129,.36);
  for (const m of [stone,capping,concrete]) m.userData.finish='PIER';
  for (const m of [enamel,iron,green,milled]) m.userData.finish='ENAMEL';
  for (const m of [polished,bronze]) m.userData.finish='POLISHED';
  for (const m of [rust,dark]) m.userData.finish='OXIDE';
  const hingeZ=clearWidth*.5-.083;
  const span=hingeZ-.03;
  const small=.48;
  const outside=clearWidth*.5+post+sideWidth+small*.5;
  function column(zc,base,w,h,tall) {
    // Render over a stone footing, stepped cornice and darker rain cap.
    piers.add(x,base+h*.5-.06,zc,w,h+.12,w);
    curb.add(x,base+.105,zc,w+.088,.29,w+.077);
    caps.add(x,base+h-.056,zc,w+.049,.112,w+.049);
    caps.add(x,base+h+.066,zc,w+.148,.135,w+.148);
    if(tall){
      piers.add(x,base+h+.20,zc,w+.31,.14,w+.31);
      caps.add(x,base+h+.361,zc,w+.081,.188,w+.081);
      caps.add(x,base+h+.478,zc,w-.034,.06,w-.034);
    }
    phys.addBoxC(x,base+h/2,zc,w+.028,h+.66,w+.028,{walk:false});
  }
  // Build everything in the same local coordinates as the hinge. Local u
  // follows the leaf, v is the distance normal to the face.
  function leaf(zc,width,height,angle,wicket){
    const sine=Math.sin(angle),cosine=Math.cos(angle);
    const at=(u,v=0)=>[x+sine*u+cosine*v,zc+cosine*u-sine*v];
    const add=(batch,u,y,v,dw,dy,thickness)=>{
      const [px,pz]=at(u,v);
      batch.add(px,y,pz,thickness,dy,dw,angle);
    };
    const half=width/2;
    const count=wicket?7:13;
    const top=height-.23;
    add(sheet,half,.381,0,width-.103,.502,.035);
    // Folded lower sheet, pressed edges, water trap and spot-welded seams.
    for (const sign of [-1,1]){
      for(const y of [.188,.58])add(beads,half,y,.022*sign,width-.194,.024,.016);
      for(const u of [.108,width-.108])add(beads,u,.384,.022*sign,.026,.413,.016);
      for(let i=1;i<5;i++){
        const [px,pz]=at(i*width/5,.026*sign);
        for(const y of [.191,.583])rivets.add(px,y,pz,.008,.015,angle,0,Math.PI/2);
      }
    }
    for(const u of [.046,width-.046])add(frame,u,(height+.09)/2,0,.089,height-.09,.089);
    for(const y of [.123,.644,.832,top-.225,top]){
      add(frame,half,y,0,width,.067,.074);
      if(y===.644||y===top)add(lugs,half,y-.043,0,width,.021,.092);
    }
    for(let i=1;i<count;i++){
      const u=i*width/count;
      add(frame,u,(height+.62)*.5,0,.033,height-.62,.032);
      const [px,pz]=at(u);
      tips.add(px,height+.045,pz,.038,.116,angle+.78);
      add(lugs,u,top+.055,0,.052,.05,.052);
    }
    for(const u of [.05,width-.05]){
      for(const y of [.396,top-.096]){
        add(lugs,u,y,0,.112,.187,.105);
        for(const v of [-.061,.061]){
          const [px,pz]=at(u,v);
          rivets.add(px,y,pz,.027,.018,angle,0,Math.PI/2);
        }
      }
    }
    // Two hinge straps, pin barrels and bushes anchored in the masonry.
    const side=Math.sign(zc-z);
    for(const y of [.67,top-.16]){
      lugs.add(x,y,zc+side*.102,.141,.164,.248);
      pins.add(x,y,zc,.068,.36);
      for(const k of [-1,1])pins.add(x,y+k*.175,zc,.081,.041);
      add(lugs,.213,y,0,.418,.099,.087);
      for(let j=0;j<3;j++){
        for(const v of [-.05,.05]){
          const [px,pz]=at(.162+j*.102,v);
          rivets.add(px,y,pz,.019,.018,angle,0,Math.PI/2);
        }
      }
    }
    const spindle=width-.139;
    add(lugs,spindle,1.15,0,.232,.263,.074);
    const cylinder=(batch,u,y,v,r,len)=>{
      const [px,pz]=at(u,v);
      batch.add(px,y,pz,r,len,angle,0,Math.PI/2);
    };
    for(const side of [-1,1]){
      const face=.044*side;
      add(latchPlates,spindle,1.15,face,.234,.259,.016);
      for(const k of [-1,1])for(const j of [-1,1]){
        const u=spindle+.093*k,y=1.15+.106*j;
        cylinder(washers,u,y,.052*side,.014,.007);
        cylinder(rivets,u,y,.058*side,.0098,.011);
        add(rebates,u,y,.064*side,.012,.002,.002);
      }
      // Cast escutcheon, key slot, spindle boss and a turned metal return.
      cylinder(brass,spindle,1.088,.055*side,.028,.011);
      cylinder(sockets,spindle,1.095,.062*side,.009,.006);
      add(rebates,spindle,1.079,.064*side,.011,.021,.004);
      cylinder(washers,spindle,1.192,.056*side,.042,.012);
      cylinder(brass,spindle,1.192,.065*side,.034,.014);
      cylinder(handles,spindle,1.192,.093*side,.0185,.061);
      const [hx,hz]=at(spindle-.083,.119*side);
      handles.add(hx,1.192,hz,.0175,.199,angle+Math.PI/2,0,Math.PI/2);
      for(const offset of [-.178,-.17,-.041,-.034]){
        const [px,pz]=at(spindle+offset,.119*side);
        brass.add(px,1.192,pz,.0195,.005,angle+Math.PI/2,0,Math.PI/2);
      }
      const [bx,bz]=at(width-.068,.074*side);
      pins.add(bx,.388,bz,.016,.718);
      for(const y of [.156,.505,.695]){
        pins.add(bx,y,bz,.028,.048);
        add(lugs,width-.065,y,.052*side,.072,.064,.068);
      }
      add(lugs,width-.111,.74,.074*side,.12,.028,.032);
    }
    const [ex,ez]=at(width);
    phys.addBarrier(x,zc,ex,ez,.058,.08,height);
  }

  for(const side of [-1,1]){
    const centre=z+side*(clearWidth+post)/2;
    column(centre,0,post,4.02,true);
    const axis=z+side*hingeZ;
    // Parked at slightly different angles, swinging toward the road.
    leaf(axis,span,3.31,side<0?1.235:Math.PI-1.326,false);
    const sidePost=z+side*outside;
    column(sidePost,0,small,2.81,false);
    const wicketAxis=sidePost-side*(small/2+.08);
    if(side<0){
      // The narrow green-panel gate is closed on the north side.
      leaf(wicketAxis,sideWidth-.14,2.69,Math.PI,true);
    } else {
      // Open pedestrian passage with the surviving knee-high stop rail.
      pipe.add(x+.64,.42,sidePost-.335,.031,.844);
      pipe.add(x+1.57,.42,sidePost-.335,.031,.844);
      pipe.add(x+1.105,.837,sidePost-.335,.031,.99,0,0,Math.PI/2);
      phys.addBarrier(x+.64,sidePost-.335,x+1.57,sidePost-.335,.03,0,.86);
    }

    // Each bay spans exactly from post face to post face, stepping with
    // the grade. The lower two rails sit just above a low stone sill.
    const end=side<0?-30:64;
    const bays=Math.round(Math.abs(end-sidePost)/5.1);
    const pitch=(end-sidePost)/bays;
    let prevY=0;
    for(let i=0;i<bays;i++){
      const a=sidePost+i*pitch,b=a+pitch,zc=(a+b)/2;
      const nextY=terrain.heightAt(x,b);
      const floor=Math.max(prevY,nextY);
      const w=Math.abs(pitch)-small;
      column(b,nextY,small,2.82+rng()*.091,false);
      const bottom=Math.min(prevY,nextY)-.29;
      curb.add(x,(bottom+floor+.18)/2,zc,.42,floor+.18-bottom,w+.04);
      caps.add(x,floor+.173,zc,.449,.068,w+.01);
      for(const level of [.29,.503,2.34,2.558]){
        slats.add(x,floor+level,zc,.059,.044,w+.054);
        for(const s of [-1,1])lugs.add(x,floor+level,zc+s*(w/2-.05),.088,.084,.156);
      }
      const count=Math.round(w/.214);
      for(let j=1;j<count;j++){
        const pz=zc-w/2+j*w/count,ht=2.74+rng()*.051;
        slats.add(x,floor+(ht+.233)*.5,pz,.029,ht-.233,.03);
        tips.add(x,floor+ht+.034,pz,.027,.086,Math.PI/4);
        if(j%4===0)lugs.add(x,floor+2.603,pz,.049,.048,.052);
      }
      phys.addBoxC(x,floor+1.12,zc,.192,3.21,w+.1,{walk:false});
      prevY=nextY;
    }
  }
  for(const [batch,m,bevel=0] of [
    [piers,stone,.027],[caps,capping,.019],[curb,concrete,.021],
    [frame,enamel,.0042],[slats,iron,.003],[lugs,rust,.004],[sheet,green,.004],
    [latchPlates,milled,.004],[rebates,black],[beads,milled,.0025],
    [pins,rust],[rivets,iron],[tips,iron],[pipe,iron],
    [washers,dark],[handles,polished],[brass,bronze],[sockets,black]
  ]){
    group.add(batch.build(m,{bevel}));
  }

  // Project ironwork onto the threshold at centimetre resolution. This
  // preserves thin penumbras inside the shadow of the overhanging trees.
  const shade=document.createElement('canvas');
  shade.width=1536;shade.height=2048;
  const ctx=shade.getContext('2d');
  ctx.fillStyle='#000';ctx.fillRect(0,0,shade.width,shade.height);
  ctx.setTransform(shade.width/24,0,0,shade.height/34,0,0);
  ctx.translate(4-x,17-z);
  ctx.fillStyle='#fff';
  const tx=-sun.x/sun.y,tz=-sun.z/sun.y;
  for(const batch of [piers,caps,curb,frame,slats,sheet,lugs]){
    for(const [cx,cy,cz,w,h,d,angle] of batch.items){
      const cs=Math.cos(angle),sn=Math.sin(angle);
      const xx=cx+cy*tx,zz=cz+cy*tz;
      const dx=tx*h/2,dz=tz*h/2;
      const corners=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>
        [xx+(a*w*cs+b*d*sn)*.5,zz+(b*d*cs-a*w*sn)*.5]);
      for(let i=0;i<4;i++){
        const [x0,z0]=corners[i],[x1,z1]=corners[(i+1)%4];
        ctx.beginPath();ctx.moveTo(x0-dx,z0-dz);ctx.lineTo(x1-dx,z1-dz);
        ctx.lineTo(x1+dx,z1+dz);ctx.lineTo(x0+dx,z0+dz);ctx.closePath();ctx.fill();
      }
    }
  }
  const projected=new THREE.CanvasTexture(shade);projected.flipY=false;
  shared.uFenceShade={value:projected};

  // Paired service wires pass above the masonry, clear of both leaves.
  const cable=new THREE.BufferGeometry(),v=[];
  for(const [dx,dip] of [[0,.82],[.23,1.04]]){
    const wire=t=>[x-1.05+dx+Math.sin(t*3.14)*.14,6.35-dip*4*t*(1-t)+.34*t,z-10.6+t*24];
    for(let i=0;i<34;i++)v.push(...wire(i/34),...wire((i+1)/34));
  }
  cable.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  group.add(new THREE.LineSegments(cable,new THREE.LineBasicMaterial({color:0x403c2e,transparent:true,opacity:.68})));
  const poles=new CylBatch(.77,1,10),supports=new BoxBatch();
  for(const [cz,h] of [[z-10.6,6.35],[z+13.4,6.69]]){
    poles.add(x-1,h*.5,cz,.12,h+.59);
    supports.add(x-1,h-.16,cz,.92,.092,.067);
    for(const off of [0,.23])poles.add(x-1.05+off,h-.053,cz,.061,.19);
    phys.addBoxC(x-1,h*.5,cz,.22,h,.22,{walk:false});
  }
  group.add(poles.build(material(0x705740)),supports.build(iron));
  // Gravel, fallen plane-tree leaves and tufts of dry grass at the footings.
  // A creased, pointed plane leaf with a narrow stalk. Small leaves
  // accumulate in pockets against the curb instead of in even rows.
  const leaves=[],colours=[];
  function dryLeaf(px,py,pz,s,angle){
    const ca=Math.cos(angle),sa=Math.sin(angle),hue=rng();
    const tint=new THREE.Color().setHSL(.071+.062*hue,.41+rng()*.39,.108+rng()*.126);
    const point=(u,v,lift,light)=>{
      leaves.push(px+s*(u*ca-v*sa),py+.004+s*lift,pz+s*(u*sa+v*ca));
      colours.push(tint.r*light,tint.g*light,tint.b*light);
    };
    const contour=[[-.91,0],[-.61,.38],[-.34,.31],[-.22,.636],[.12,.39],[.697,.427],[.625,.181],[1.07,0],[.44,-.199],[.59,-.49],[.057,-.372],[-.17,-.62],[-.399,-.27],[-.65,-.33]];
    for(let j=0;j<contour.length;j++){
      const [u,v]=contour[j],[b,c]=contour[(j+1)%contour.length];
      point(-.09,0,.127,1.26);point(u,v,.039+u*u*.105,.71+Math.abs(v)*.44);
      point(b,c,.039+b*b*.105,.93);
    }
    point(-.91,.024,.117,.63);point(-1.52,.013,.073,.97);point(-.81,-.041,.122,.84);
  }
  const debris=[],weeds=[];
  for(let i=0;i<2650;i++){
    const verge=i<1700;
    const px=x+(rng()-.5)*(verge?5:21);
    const pz=z+(rng()>.5?1:-1)*(verge?2.49+rng()*16:rng()*9.7);
    const y=terrain.heightAt(px,pz);
    const size=.009+Math.pow(rng(),2.65)*(verge?.089:.046);
    const fallen=verge&&rng()<.58;
    if(fallen)dryLeaf(px,y,pz,.036+size*.66,rng()*6.28);
    else debris.push([px,y+.003,pz,size,rng()*3.14]);
  }
  for(let i=0;i<416;i++){
    const side=rng()<.5?1:-1,px=x+(rng()<.48?-1:1)*(.22+rng()**2*1.31),pz=z+side*(4.9+rng()*14.2);
    dryLeaf(px,terrain.heightAt(px,pz),pz,.027+rng()*.074,rng()*6.28);
  }
  const fallen=new THREE.BufferGeometry();
  fallen.setAttribute('position',new THREE.Float32BufferAttribute(leaves,3));
  fallen.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  fallen.computeVertexNormals();
  const litter=new THREE.Mesh(fallen,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.93}));
  litter.receiveShadow=true;group.add(litter);
  const bits=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({roughness:1}),debris.length);
  const o=new THREE.Object3D(),color=new THREE.Color();
  debris.forEach(([px,py,pz,s,angle],i)=>{
    o.position.set(px,py,pz);o.scale.set(s,s*.414,s*.725);
    o.rotation.set(0,angle,0);o.updateMatrix();bits.setMatrixAt(i,o.matrix);
    color.set(0x998974).multiplyScalar(.39+rng()*.86);bits.setColorAt(i,color);
  });
  bits.receiveShadow=true;group.add(bits);
  for(let i=0;i<270;i++){
    const px=x+(rng()-.5)*1.85, pz=z+(rng()>.5?1:-1)*(outside+.2+rng()*19);
    const y=terrain.heightAt(px,pz);
    for(let k=0;k<19;k++){
      const h=.06+rng()*.38;
      weeds.push(px-.019,y,pz,px+.019,y,pz,px+(rng()-.5)*.31,y+h,pz+(rng()-.5)*.29);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(weeds,3));geo.computeVertexNormals();
  const grass=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({side:THREE.DoubleSide,color:0xa3944e}));
  grass.receiveShadow=true;group.add(grass);
}
