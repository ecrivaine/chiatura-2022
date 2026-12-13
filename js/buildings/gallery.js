// Inner wall below the main stand. All depths are measured from the
// plaster face at z=68. The ten open doorways share the collision layout.
import * as THREE from 'three';
import { BoxBatch, CylBatch, MAT } from '../helpers.js';

const noCast={shadow:false};
function finish(name,colour){
  const m=new THREE.MeshStandardMaterial({color:colour,roughness:.86});
  m.userData.finish=name;
  return m;
}

function surround(centres,plaster){
  // A fillet between two beads, then a deep splay into the circular vent.
  const section=[[.626,-.009],[.616,.023],[.602,.038],[.585,.04],[.577,.025],
    [.559,.027],[.551,.058],[.539,.078],[.516,.082],[.492,.068],[.481,.043],
    [.482,.025],[.466,.018],[.45,.004],[.433,-.043],[.431,-.196]];
  const profile=section.map(([r,z])=>new THREE.Vector2(r,z));
  const geo=new THREE.LatheGeometry(profile,64);
  geo.rotateX(Math.PI/2);
  const mesh=new THREE.InstancedMesh(geo,plaster,centres.length);
  const matrix=new THREE.Matrix4();
  centres.forEach((x,i)=>mesh.setMatrixAt(i,matrix.makeTranslation(x,3.72,68)));
  mesh.receiveShadow=true;
  return mesh;
}

export function buildGallery(g,plaster,bay,doors){
  const facade=new THREE.Shape();
  facade.moveTo(-75,0);
  for(const x of doors){
    facade.lineTo(x-1.26,0);facade.lineTo(x-1.26,2.9);
    facade.lineTo(x+1.26,2.9);facade.lineTo(x+1.26,0);
  }
  facade.lineTo(75,0);facade.lineTo(75,4.6);facade.lineTo(-75,4.6);facade.closePath();
  const centres=[],reveals=new BoxBatch(),wood=new BoxBatch(),deep=new BoxBatch();
  const straps=new BoxBatch(),pins=new CylBatch(1,1,8),fixings=new CylBatch(.82,1,8);
  const grilles=new BoxBatch();
  for(let i=0;i<22;i++){
    const axis=-75+bay*(i+.5);
    const cut=new THREE.Path();
    if(!(i%2)){
      cut.absarc(axis,3.72,.47,0,2*Math.PI,true);
      centres.push(axis);
      deep.add(axis,3.72,67.77,1,1,.04);
      for(let k=-3;k<=3;k++){
        const w=2*Math.sqrt(.465**2-(k*.122)**2);
        grilles.add(axis,3.72+k*.122,67.815,w,.014,.083,0,.69);
      }
      for(const d of [-1,1])grilles.add(axis+d*.159,3.72,67.865,.016,.874,.022);
    }else{
      // Two of the stubs come very close to the windows.
      const x=axis+(i===15?.56:i===17?-.56:0);
      cut.moveTo(x-.88,.67);cut.lineTo(x-.88,2.65);
      cut.lineTo(x+.88,2.65);cut.lineTo(x+.88,.67);cut.closePath();
      reveals.add(x,.627,67.89,1.99,.13,.515);
      reveals.add(x,.548,67.99,1.893,.061,.173);
      deep.add(x,1.66,67.65,1.803,2.021,.117);
      for(const d of [-1,1]){
        const u=x+d*.431;
        const sag=.006*Math.sin(i*84.72+d*7.1);
        // Stiles, rails and inset, individually cupped boards.
        for(const s of [-1,1]){
          wood.add(u+s*.377,1.664+sag,67.848,.086,1.898,.086);
          wood.add(u,1.664+sag+s*.89,67.848,.669,.118,.086);
          wood.add(u+s*.327,1.664+sag,67.857,.021,1.665,.038);
          wood.add(u,1.664+sag+s*.82,67.857,.654,.022,.038);
        }
        for(let k=-2;k<=2;k++){
          const bow=.004*Math.cos(x+k*d*82);
          wood.add(u+.134*k,1.664+sag,67.805+bow,.132,1.669,.071,bow*3);
        }
        // The hinge barrel, folded strap and two domed rivets sit proud
        // of the wood. The strap is mortised over the edge of the stile.
        for(const h of [1.011,2.32]){
          const y=h+sag;
          straps.add(x+d*.755,y,67.901,.215,.046,.02);
          straps.add(x+d*.844,y,67.902,.061,.142,.026);
          pins.add(x+d*.866,y,67.924,.019,.165);
          pins.add(x+d*.866,y+.081,67.924,.024,.016);
          for(const t of [.676,.791])fixings.add(x+d*t,y,67.917,.011,.013,0,Math.PI/2);
        }
        straps.add(x+d*.057,1.511,67.903,.058,.149,.017);
        pins.add(x+d*.062,1.51,67.96,.01,.111);
        for(const h of [1.456,1.563])pins.add(x+d*.062,h,67.933,.01,.058,0,Math.PI/2);
      }
      const latch=1.69+.016*Math.cos(i);
      for(const k of [-1,1])straps.add(x+k*.079,latch,67.915,.036,.068,.044);
      pins.add(x-.018,latch,67.932,.013,.281,0,0,Math.PI/2);
      pins.add(x-.124,latch-.023,67.932,.011,.059);
    }
    facade.holes.push(cut);
  }
  const geo=new THREE.ExtrudeGeometry(facade,{depth:.45,bevelEnabled:false,curveSegments:32});
  const wall=new THREE.Mesh(geo,plaster);
  wall.position.z=67.55;
  wall.receiveShadow=true;
  g.add(wall,surround(centres,plaster),reveals.build(plaster,{bevel:.011,...noCast}),
    wood.build(finish('JOINERY',0xffffff),{bevel:.005,...noCast}),
    grilles.build(new THREE.MeshStandardMaterial({color:0x3b3430}),noCast));
  g.add(deep.build(new THREE.MeshStandardMaterial({color:0x14120f}),noCast),
    straps.build(MAT.rustDark,noCast),pins.build(MAT.rustDark,noCast),
    fixings.build(new THREE.MeshStandardMaterial({color:0xc39f69,metalness:.32}),noCast));
}
