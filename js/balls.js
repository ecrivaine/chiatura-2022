// Football on the pitch and one basketball at each playable court.
import { HALL_Y } from './config.js';
import { hall,outside } from './hoops.js';
import { basketballMaterial } from './basketLeather.js';
import * as THREE from 'three';

// Draw the seams on the sphere itself. Truncating each vertex of the
// icosahedron leaves twelve five-sided and twenty six-sided leather panels.
function sewnFootball(radius){
  const seed=new THREE.IcosahedronGeometry(1,0);
  const p=seed.attributes.position;
  const positions=[],normals=[],colours=[],indices=[];
  const corners=new Map();
  function panel(ring,dark){
    const c=new THREE.Vector3();
    for(const v of ring)c.add(v);
    c.divideScalar(ring.length);
    const axis=c.clone().normalize(),u=ring[0].clone().sub(c).normalize();
    const v=new THREE.Vector3().crossVectors(axis,u);
    const angle=a=>Math.atan2(v.dot(a),u.dot(a));
    ring.sort((a,b)=>angle(a)-angle(b));
    const ink=new THREE.Color(dark?0x272622:0xe5e0cf);
    const edge=[];
    for(let j=0;j<ring.length;j++)for(let r=0;r<5;r++)edge.push(ring[j].clone().lerp(ring[(j+1)%ring.length],r/5));
    const off=positions.length/3,m=edge.length;
    for(const [row,t] of [0,.32,.61,.862,.932,.978,1].entries()){
      for(let j=0;j<m;j++){
        const s=c.clone().lerp(edge[j],t).normalize();
        const pinch=row===6?.019:row===5?.009:row===4?.002:0;
        const light=row===6?.094:row===5?.62:row===4?.93:1.;
        const point=s.clone().multiplyScalar(radius*(1.-pinch));
        const normal=s.lerp(axis,row<4?.066:-pinch*16).normalize();
        positions.push(point.x,point.y,point.z);
        normals.push(normal.x,normal.y,normal.z);
        colours.push(ink.r*light,ink.g*light,ink.b*light);
        if(!row)continue;
        const a=off+row*m+j,b=off+row*m+(j+1)%m;
        indices.push(a-m,a,b,a-m,b,b-m);
      }
    }
  }
  for(let i=0;i<p.count;i+=3){
    const face=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,i+j));
    const hex=[];
    for(let j=0;j<3;j++){
      const a=face[j],b=face[(j+1)%3],key=a.toArray().join(',');
      const cut=a.clone().lerp(b,1/3);
      hex.push(cut,a.clone().lerp(b,2/3));
      if(!corners.has(key))corners.set(key,[]);
      corners.get(key).push(cut);
    }
    panel(hex,false);
  }
  for(const ring of corners.values())panel(ring,true);
  const g=new THREE.BufferGeometry();
  for(const [name,values] of Object.entries({position:positions,normal:normals,color:colours})){
    g.setAttribute(name,new THREE.Float32BufferAttribute(values,3));
  }
  g.setIndex(indices);seed.dispose();
  return g;
}

// Small physical reactions at the mouth of either goal, with no score,
// lockout or camera change. The net follows the same curve as pitchSide.
function meetNet(ball){
  const pos=ball.pos,vel=ball.vel,r=ball.r;
  const sign=Math.sign(pos.x),z=Math.abs(pos.z),x=Math.abs(pos.x);
  if(x<51.92||z>4.1||pos.y>2.91){ball.inside=0;return;}
  const impact=(a,b)=>{
    const n=new THREE.Vector3().subVectors(pos,a);
    const distance=n.length();
    if(distance>r+b||distance<.00001)return;
    n.divideScalar(distance);
    pos.addScaledVector(n,r+b-distance);
    vel.addScaledVector(n,-1.53*Math.min(0,vel.dot(n)));
  };
  const height=2.6;
  if(x<52.79){
    impact(new THREE.Vector3(sign*52.5,Math.min(height,pos.y),Math.sign(pos.z)*3.66),.059);
    impact(new THREE.Vector3(sign*52.5,height,THREE.MathUtils.clamp(pos.z,-3.66,3.66)),.06);
  }
  const over=Math.abs(pos.x)-52.5;
  if(over<0){ball.inside=0;return;}
  if(over<.34&&pos.y<height-r&&z<3.66-r)ball.inside=sign;
  if(ball.inside!==sign)return;
  const v=THREE.MathUtils.clamp((height-pos.y)/2.486,0,1);
  const curve=1.97*v+(.32+.22*Math.cos(pos.z*Math.PI/7.32))*Math.sin(Math.PI*v);
  if(over>curve-r*.64){
    pos.x=sign*(52.5+Math.max(0,curve-r*.64));
    vel.x=-sign*Math.abs(vel.x)*.24;
    vel.y=Math.min(0,vel.y)*.47;vel.z*=.61;
  }
  if(z>3.66-r){
    pos.z=Math.sign(pos.z)*(3.66-r);
    vel.z*=-.28;
  }
}

class Ball {
  constructor(world, { pos, radius, color, restitution, bounds, copy }) {
    this.world = world;
    this.r = radius;
    this.rest = restitution;
    this.bounds = bounds || null;
    this.pos = new THREE.Vector3(...pos);
    this.vel = new THREE.Vector3();
    this.spawn = new THREE.Vector3(...pos);

    this.soccer=color==='football';this.inside=0;
    if(copy){
      this.mesh=copy.mesh.clone();
      this.mesh.position.copy(this.pos);world.scene.add(this.mesh);
      return;
    }
    const material=this.soccer?new THREE.MeshStandardMaterial({roughness:.68,vertexColors:true}):basketballMaterial();
    this.mesh=new THREE.Mesh(this.soccer?sewnFootball(radius):new THREE.SphereGeometry(radius,80,56),material);
    if(this.soccer){
      this.mesh.rotation.set(.28,-.48,.53);
      this.mesh.material.userData.finish='BALL';
    }else this.mesh.rotation.set(.15,-.22,.31);
    this.mesh.castShadow = true;
    this.mesh.position.copy(this.pos);
    world.scene.add(this.mesh);
  }

  kick(from, look) {
    const d = this.pos.distanceTo(from);
    if (d > 2.6) return false;
    const dir = new THREE.Vector3(this.pos.x - from.x, 0, this.pos.z - from.z).normalize();
    dir.multiplyScalar(9.5);
    dir.y = 4.2 + look * 3;
    this.vel.add(dir);
    return true;
  }

  update(dt) {
    const w = this.world;
    this.vel.y -= 18 * dt;
    if(this.soccer&&Math.abs(this.pos.x)>51){
      const steps=Math.max(1,Math.ceil(this.vel.length()*dt/.065));
      for(let j=0;j<steps;j++){
        this.pos.addScaledVector(this.vel,dt/steps);
        meetNet(this);
      }
    }else this.pos.addScaledVector(this.vel,dt);
    const ground = w.phys.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.4) + this.r;
    if (this.pos.y < ground) {
      this.pos.y = ground;
      if (this.vel.y < 0) this.vel.y = -this.vel.y * this.rest;
      if (Math.abs(this.vel.y) < 0.6) this.vel.y = 0;
      this.vel.x *= (1 - 1.4 * dt);
      this.vel.z *= (1 - 1.4 * dt);
    }
    if (this.bounds) {
      const b = this.bounds;
      if (this.pos.x < b.x0 + this.r) { this.pos.x = b.x0 + this.r; this.vel.x = Math.abs(this.vel.x) * this.rest; }
      if (this.pos.x > b.x1 - this.r) { this.pos.x = b.x1 - this.r; this.vel.x = -Math.abs(this.vel.x) * this.rest; }
      if (this.pos.z < b.z0 + this.r) { this.pos.z = b.z0 + this.r; this.vel.z = Math.abs(this.vel.z) * this.rest; }
      if (this.pos.z > b.z1 - this.r) { this.pos.z = b.z1 - this.r; this.vel.z = -Math.abs(this.vel.z) * this.rest; }
    }
    // runaway reset
    if (this.pos.y < -12 || this.pos.distanceTo(this.spawn) > 220) {
      this.pos.copy(this.spawn); this.vel.set(0, 0, 0);
    }
    this.mesh.position.copy(this.pos);
    const spin=Math.hypot(this.vel.x,this.vel.z)*dt/this.r;
    if(spin>.00001)this.mesh.rotateOnWorldAxis(new THREE.Vector3(this.vel.z,0,-this.vel.x).normalize(),spin);
  }
}

export class Balls {
  constructor(world) {
    this.football = new Ball(world, {
      pos: [8, 0.277, 3], radius: 0.117, color: 'football', restitution: 0.55,
    });
    this.basketball = new Ball(world, {
      pos: [-134, HALL_Y + 0.122, 2], radius: 0.122, color: 'basketball', restitution: 0.68,
      bounds: hall.bounds,
    });
    this.outdoor = new Ball(world, {
      pos: [-69.958,outside.floor+.122,-31.127], radius:.122, color:'basketball',
      bounds: outside.bounds, restitution:.586, copy:this.basketball,
    });
    world.basketball=this.basketball.pos;
    world.football=this.football.pos;
    document.addEventListener('tryKick', (e) => {
      const { pos, pitch } = e.detail;
      if(world.shooting?.inside())return;
      const kicked=this.football.kick(pos,pitch);
      if (kicked) document.dispatchEvent(new CustomEvent('kicked'));
    });
  }
  update(dt) {
    this.football.update(dt);
    if(this.basketball.world.shooting)this.basketball.world.shooting.update(dt);
    else this.basketball.update(dt);
  }
}
