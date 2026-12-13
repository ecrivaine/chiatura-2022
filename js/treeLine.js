import * as THREE from 'three';
import { shared, sun } from './daylight.js';
import { Groves } from './groves.js';
import { makeTreeLine } from './leafAtlas.js';
import { fbm, mulberry32, clamp } from './util.js';

// The breaks between stands follow gullies and changes in slope. The
// light on an entire stand also follows the mountain it grows on.
export class TreeLine {
  constructor(terrain,quality){
    this.terrain=terrain;
    this.small=quality.lowPower;
    this.crowns=[];
  }
  plant(x,z,h,kind,seed){
    const terrain=this.terrain,y=terrain.heightAt(x,z);
    const rng=mulberry32(seed),R=(a,b)=>a+(b-a)*rng();
    const tile=[Math.floor(rng()*8),8+Math.floor(rng()*3),11,12,13+Math.floor(rng()*3)][kind];
    const width=h*[1.09,.783,.342,.558,1.46][kind]*R(.78,1.27);
    const forest=fbm(x*.017,z*.017,3);
    const facing=(terrain.heightAt(x-6*sun.x,z-6*sun.z)-terrain.heightAt(x+6*sun.x,z+6*sun.z))/12;
    let lit=clamp(1.07+facing*.44,.5,1.54);
    // Nearer spurs can shade the trees across a fold of the valley.
    for(const d of [26,59,114]){
      if(terrain.heightAt(x+sun.x*d,z+sun.z*d)>y+h*.81+sun.y*d){lit*=.78;break;}
    }
    const light=(.68+.76*forest)*R(.71,1.29)*lit;
    const dry=clamp((fbm(x*.014+1.5,z*.014,3)-.5)*1.67+.52,.08,.95);
    const colour=new THREE.Color().setRGB((.764+dry*1.03)*light,light*(.947+forest*.126),
      light*(1.09-.62*dry)+.069);
    this.crowns.push({x,kind,seed,y:y-h*(kind===4?.261:.233)-.33,z,h:h*1.13,w:width,tile,colour,flip:rng()>.5?1:-1});
  }
  finish(group){
    if(!this.crowns.length)return;
    const mat=new THREE.MeshBasicMaterial({map:makeTreeLine(this.small),alphaTest:.32,side:THREE.DoubleSide});
    mat.onBeforeCompile=sh=>{
      sh.uniforms.uClock=shared.uClock;sh.uniforms.uSun=shared.uSun;
      sh.vertexShader='uniform float uClock; uniform vec3 uSun; attribute vec3 cell; varying vec3 vTree; varying float vBlend;\n'+sh.vertexShader
        .replace('#include <uv_vertex>',`
          #include <uv_vertex>
          vec2 tileUV=vec2((uv.x-.5)*cell.z+.5,uv.y);
          vMapUv=(cell.xy+.008+.984*tileUV)*.25;
        `).replace('#include <project_vertex>',`
          vec3 base=instanceMatrix[3].xyz;
          vBlend=smoothstep(26.,46.,distance(cameraPosition,base+vec3(0.,instanceMatrix[1].y*.52,0.)));
          vec3 toEye=normalize(cameraPosition-base);
          vec3 axis=normalize(vec3(toEye.z+.0001,0.,-toEye.x));
          vec3 vertical=normalize(mix(vec3(0.,1.,0.),cross(toEye,axis),smoothstep(.37,.978,abs(toEye.y))));
          float breeze=sin(dot(base.xz,vec2(.32,.19))+uClock*1.14);
          float off=position.x+breeze*.008*uv.y*uv.y;
          float roundness=(1.-abs(position.x)*2.)*(1.-abs(position.y)*2.);
          vec3 p=base+axis*off*instanceMatrix[0].x
            +vertical*(position.y+.5)*instanceMatrix[1].y+toEye*roundness*instanceMatrix[2].z;
          vTree=vec3(dot(axis,uSun),position.x,uv.y);
          vec4 mvPosition=viewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mvPosition;
        `);
      sh.fragmentShader='varying vec3 vTree; varying float vBlend;\n'+sh.fragmentShader
        .replace('#include <alphatest_fragment>',`
          if(diffuseColor.a<.27)discard;
          if(vBlend<1.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>vBlend)discard;
          float patchLight=clamp(.94+vTree.x*vTree.y*.92,.46,1.43);
          diffuseColor.rgb*=patchLight*(.65+.55*smoothstep(.13,.88,vTree.z))/max(.52,diffuseColor.a);
          diffuseColor.rgb+=vec3(.004,.008,.012);
        `);
    };
    mat.customProgramCacheKey=()=> 'distant-canopy';
    const geo=new THREE.PlaneGeometry(1,1,2,2);
    const mesh=new THREE.InstancedMesh(geo,mat,this.crowns.length);
    const cells=[],m=new THREE.Matrix4();
    for(const [i,o] of this.crowns.entries()){
      mesh.setMatrixAt(i,m.makeScale(o.w,o.h,.183*o.w).setPosition(o.x,o.y,o.z));
      mesh.setColorAt(i,o.colour);cells.push(o.tile%4,3-Math.floor(o.tile/4),o.flip);
    }
    geo.setAttribute('cell',new THREE.InstancedBufferAttribute(new Float32Array(cells),3));
    mesh.name='gorge canopy';mesh.frustumCulled=false;mesh.renderOrder=1;
    group.add(mesh);
  }
}

// The red channel covers the whole gorge. Green and blue use a closer
// projection of the valley floor, for organic soil and shade at the roots.
export function groundCover(terrain,groves,wall){
  const nx=1536,ny=1024,data=new Uint8Array(nx*ny*4);
  function dab(u,v,w,h,strength,channel){
    const x0=Math.max(0,Math.floor(u-w)),x1=Math.min(nx-1,Math.ceil(u+w));
    const y0=Math.max(0,Math.floor(v-h)),y1=Math.min(ny-1,Math.ceil(v+h));
    for(let iy=y0;iy<=y1;iy++)for(let ix=x0;ix<=x1;ix++){
      const d=1-((ix+.5-u)/w)**2-((iy+.5-v)/h)**2;
      if(d<=0)continue;
      const i=(iy*nx+ix)*4+channel;
      const opacity=strength*d*d;
      data[i]+=(255-data[i])*opacity;
    }
  }
  for(const {x,z,w,h} of wall.crowns){
    const s=Math.max(w*.92,3.9);
    dab((.5+x/1500)*nx,(.5+z/1500)*ny,s*nx/1500,s*ny/1500,.97,0);
  }
  for(const [x,y,z,r] of groves.bases){
    const u=(x+464)*2,v=(z+192)*8/3;
    const patch=.61+r*6.18;
    dab(u,v,patch*2,patch*8/3,1,1);
    dab(u,v,4.43*patch,6.92*patch,.78,2);
  }
  const tex=new THREE.DataTexture(data,nx,ny);
  tex.minFilter=THREE.LinearMipMapLinearFilter;tex.magFilter=THREE.LinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  terrain.groveMap=tex;
}
// When the player leaves the valley floor, trade distant silhouettes for
// real branches in small groups. Upload only nearby cells, share the same
// bark / leaf materials, and release buffers when a cell leaves the cache.
export function forestWalk(group,groves,wall,quality){
  const cells=new Map(),active=new Map(),width=32;
  const key=(i,j)=>i*256+j;
  for(const tree of wall.crowns){
    const i=Math.floor(tree.x/width),j=Math.floor(tree.z/width);
    if(!cells.has(key(i,j)))cells.set(key(i,j),[]);
    cells.get(key(i,j)).push(tree);
  }
  const last=new THREE.Vector3(1e5,1e5,1e5);
  const local=new THREE.Group();local.name='slope detail';group.add(local);
  const unit=new THREE.Vector3();
  return eye=>{
    if(last.distanceToSquared(eye)<16)return;
    last.copy(eye);
    const ix=Math.floor(eye.x/width),iz=Math.floor(eye.z/width);
    for(const [k,tile] of active){
      const dx=tile.cx-eye.x,dz=tile.cz-eye.z;
      if(dx*dx+dz*dz<101*101&&Math.abs(tile.cy-eye.y)<112)continue;
      for(const part of tile.children){
        part.geometry.dispose();
        if(part.isInstancedMesh)part.dispose();
      }
      local.remove(tile);active.delete(k);
    }
    for(let i=ix-3;i<=ix+3;i++)for(let j=iz-3;j<=iz+3;j++){
      const k=key(i,j),trees=cells.get(k);
      if(!trees||active.has(k))continue;
      if(!trees.some(o=>unit.set(o.x,o.y+o.h*.52,o.z).distanceToSquared(eye)<61*61))continue;
      const tile=new THREE.Group();
      tile.cx=(i+.5)*width;tile.cz=(j+.5)*width;
      tile.cy=trees[0].y;
      const close=new Groves(groves.terrain,quality,true);
      for(const {x,z,h,kind,seed} of trees)close.plant(x,z,h*.73,kind,0,seed);
      close.finish(tile,groves.materials);
      active.set(k,tile);local.add(tile);
    }
  };
}
