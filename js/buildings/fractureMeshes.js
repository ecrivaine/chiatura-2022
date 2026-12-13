// Mesh builders for small, fixed fragments. Coordinates are baked into
// short stretches of stand so the camera can cull distant fines. This also
// avoids a matrix, a draw and an Object3D per individual chip.
import * as THREE from 'three';
import { mulberry32 } from '../util.js';

export class FragmentBatch {
  constructor(glass=false){
    this.glass=glass;this.xyz=[];this.colour=[];this.indices=[];this.fall=[];
  }
  vertex(x,y,z,c,f,rim){
    this.xyz.push(x,y,z);
    this.colour.push(Math.min(255,c.r*f*255),Math.min(255,c.g*f*255),Math.min(255,c.b*f*255));
    if(this.glass)this.colour.push(255*rim);
    else this.fall.push(this.down);
  }
  mesh(material){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(this.xyz,3));
    geo.setAttribute(this.glass?'facet':'color',
      new THREE.Uint8BufferAttribute(this.colour,this.glass?4:3,true));
    geo.setIndex(this.indices);
    if(!this.glass){
      geo.computeVertexNormals();
      const normals=geo.attributes.normal.array;
      const packed=Int8Array.from(normals,v=>Math.round(v*127));
      geo.setAttribute('normal',new THREE.BufferAttribute(packed,3,true));
      geo.setAttribute('fall',new THREE.Uint8BufferAttribute(this.fall,1,true));
    }
    const mesh=new THREE.Mesh(geo,material);
    mesh.receiveShadow=!this.glass;
    mesh.name=this.glass?'window glass':'broken concrete';
    return mesh;
  }
}

// Every piece has a different fracture. The top surface is cut by two
// oblique planes. Notches bite into the edge, including the upper crust.
// Rings need to stay star-shaped so their triangular faces cannot invert.
export function fractureRock(batch,x,y,z,r,colour,rand){
  const macro=r>.071;
  batch.down=Math.ceil(r*2.06*255);
  const dust=r<.039;
  const roll=rand(),slate=roll<.31,wedge=roll>.73;
  const yaw=rand()*Math.PI*2,cs=Math.cos(yaw),sn=Math.sin(yaw);
  const aspect=slate?.39+.51*rand():.58+.48*rand();
  const height=r*(slate?.233+.34*rand():wedge?.584+.53*rand():.398+.56*rand());
  const pitch=wedge?.49+.19*rand():(rand()-.5)*.61;
  const bank=(rand()-.5)*.53;
  const n=macro?8+Math.floor(rand()*7):dust?3+(rand()>.38?1:0):5+Math.floor(rand()*3);
  const gap=2*Math.PI/n;
  const axis=rand()*6.283,dx=Math.cos(axis),dz=Math.sin(axis);
  const bias=.21+.56*rand(),b=.61+.25*rand();
  const tipX=(rand()-.5)*.124,tipZ=(rand()-.5)*.125;
  const shear=(rand()-.5)*.53,skew=(rand()-.5)*.37;
  const notch=Math.floor(rand()*n),bite=.19+rand()*.38;
  const idx=batch.indices,first=batch.xyz.length/3;
  function at(u,v,h,light){
    const a=r*(u+shear*v),d=r*aspect*v;
    batch.vertex(x+cs*a-sn*d,y+h*height,z+sn*a+cs*d,colour,light);
  }
  function top(u,v){
    const face=b+u*pitch+v*bank;
    const cut=1.22-.66*(u*dx+v*dz);
    return Math.max(.107,Math.min(face,cut));
  }
  const stride=macro?3:dust?1:2;
  const cap=first+n*stride;
  for(let j=0;j<n;j++){
    const phi=gap*(j+(dust?.44:.74)*(rand()-.5)),a=Math.cos(phi),v=Math.sin(phi);
    const scale=(.723+rand()*.416)*(1+skew*a);
    let u=a*scale,w=v*scale;
    // Preserve part of a straight, cast edge on some of the flakes.
    if(slate&&u*dx+w*dz>bias){
      const clip=bias/(u*dx+w*dz);
      u*=clip;w*=clip;
    }
    if(macro&&j===notch){u*=1-bite;w*=1-bite;}
    const h=top(u,w)*(.72+.44*rand());
    const i=first+j*stride,k=first+((j+1)%n)*stride;
    if(dust){
      at(u,w,-.067,.52+.34*rand());
    }else{
      const foot=.68+.43*rand();
      at(u*foot,w*foot,-.08,.29+.24*rand());
      if(macro){
        const bulge=.83+.29*rand();
        at(u*bulge,w*bulge,h*(.18+.51*rand()),.57+.34*rand());
      }
      const ridge=slate?.79+rand()*.2:.447+rand()*.461;
      const q=u*ridge+tipX*(1-ridge),t=w*ridge+tipZ*(1-ridge);
      at(q,t,top(q,t)*(.78+.31*rand()),.74+.48*rand());
      for(let m=0;m<stride-1;m++){
        const l=i+m,p=k+m;
        if(rand()<.5)idx.push(l,l+1,p,p,l+1,p+1);
        else idx.push(l,l+1,p+1,l,p+1,p);
      }
    }
    idx.push(i+stride-1,cap,k+stride-1);
  }
  at(tipX,tipZ,top(tipX,tipZ)*(dust?1.22:1.11+.31*rand()),.87+.28*rand());
}

// A perimeter of fractures produced by clipping a sheet against the
// bisectors of nearby impact sites. Elongating a cell produces splinters.
// Build this library once. Angles, widths, chips and spacing vary per fall.
function clip(poly,u,v,k){
  const out=[];
  let a=poly[poly.length-1],da=a[0]*u+a[1]*v-k;
  for(const b of poly){
    const db=b[0]*u+b[1]*v-k;
    if((da<=0)!==(db<=0)){
      const f=da/(da-db);
      out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);
    }
    if(db<=0)out.push(b);
    da=db;a=b;
  }
  return out;
}

export function brokenSheets(){
  const rand=mulberry32(91824),sheets=[];
  for(let sheet=0;sheet<47;sheet++){
    const parts=[];
    const sites=Array.from({length:12+(sheet%13)},()=>[rand()*2-1,rand()*2-1]);
    for(const p of sites){
      let poly=[[-1,-1],[1,-1],[1,1],[-1,1]];
      for(const q of sites){
        if(p===q)continue;
        const u=q[0]-p[0],v=q[1]-p[1];
        poly=clip(poly,u,v,.5*(u*(q[0]+p[0])+v*(q[1]+p[1])));
      }
      const n=poly.length;
      let x=0,z=0;
      for(const v of poly){x+=v[0]/n;z+=v[1]/n;}
      let r=0;
      for(const v of poly){
        v[0]-=x;v[1]-=z;r=Math.max(r,Math.hypot(...v));
      }
      if(r>.039)parts.push({x,z,r,outline:poly.map(([a,b])=>[a/r,b/r])});
    }
    sheets.push(parts);
  }
  return sheets;
}

export function fractureGlass(batch,x,y,z,r,outline,tint,rand){
  const small=r<.036,needle=rand()<.347;
  const aspect=needle?.26+.31*rand():.62+.46*rand();
  const yaw=rand()*Math.PI*2,cs=Math.cos(yaw),sn=Math.sin(yaw);
  const tx=(rand()-.5)*.163,tz=(rand()-.5)*(rand()<.18?.481:.14);
  const thickness=small?.0018:.0029+.0026*rand();
  const corners=[];
  let lowest=Infinity;
  for(const [a,b] of outline){
    const worn=.89+rand()*.13;
    const u=a*r*worn,v=b*r*worn*aspect;
    const dy=tx*u+tz*v;
    lowest=Math.min(lowest,dy);
    corners.push([cs*u-sn*v,dy,sn*u+cs*v]);
  }
  // Nick one long edge without rounding off the other sharp points.
  if(r>.065&&rand()<.74){
    let k=0,best=0;
    for(let j=0;j<corners.length;j++){
      const a=corners[j],b=corners[(j+1)%corners.length];
      const d=(a[0]-b[0])**2+(a[2]-b[2])**2;
      if(d>best){best=d;k=j;}
    }
    const a=corners[k],b=corners[(k+1)%corners.length],t=.22+.56*rand();
    const point=(u,f)=>a.map((v,i)=>f*(v+(b[i]-v)*u));
    corners.splice(k+1,0,point(t-.047,1),point(t,.81+rand()*.133),point(t+.12,1));
  }
  const base=batch.xyz.length/3,n=corners.length,idx=batch.indices;
  const rim=1-Math.min(.167,(.00151+.00168*rand())/r);
  const brightness=.64+.576*rand();
  for(let j=0;j<n;j++){
    const [u,h,v]=corners[j],level=y+h-lowest;
    if(small){
      batch.vertex(x+u,level+thickness,z+v,tint,brightness,j===0?.461:.926);
    }else{
      batch.vertex(x+u,level,z+v,tint,.51,0);
      batch.vertex(x+u,level+thickness*.73,z+v,tint,.79,.36);
      batch.vertex(x+u*rim,level+thickness,z+v*rim,tint,brightness,1);
      const k=base+3*j,t=base+3*((j+1)%n);
      idx.push(k,k+1,t,t,k+1,t+1,k+1,k+2,t+1,t+1,k+2,t+2);
    }
  }
  if(small){
    for(let j=1;j<n-1;j++)idx.push(base,base+j+1,base+j);
  }else{
    const centre=base+3*n;
    batch.vertex(x,y+thickness-lowest,z,tint,brightness,1);
    for(let j=0;j<n;j++)idx.push(centre,base+((j+1)%n)*3+2,base+j*3+2);
  }
}
