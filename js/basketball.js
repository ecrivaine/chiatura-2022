import * as THREE from 'three';
import { t as words, local, onLanguage } from './language.js';
import { HALL_Y } from './config.js';
import { BasketGrip } from './basketGrip.js';
import { hall,outside,gravity } from './hoops.js';

const clamp=THREE.MathUtils.clamp,vec=(...args)=>new THREE.Vector3(...args);
const el=id=>document.getElementById(id);
const good=[.558,.705];

export class Shooting {
  constructor(world,balls,player,ui){
    this.world=world;this.balls=balls;this.player=player;this.ui=ui;
    this.court=hall;this.ball=balls.basketball;
    this.grip=new BasketGrip(world);
    this.held=false;this.charging=false;this.active=false;
    this.shot=false;this.made=0;this.shots=0;this.streak=0;this.age=0;
    this.charge=0;this.note='';this.showFor=0;this.clock=0;this.lastHit=-1;
    this.prev=vec();this.dir=vec();this.drop=vec();this.normal=vec();
    this.dots=new THREE.InstancedMesh(new THREE.SphereGeometry(.026,7,5),
      new THREE.MeshBasicMaterial({color:0xfce9bc,transparent:true,opacity:.83,depthWrite:false}),22);
    this.dots.frustumCulled=false;this.dots.visible=false;
    world.scene.add(this.dots);
    this.matrix=new THREE.Matrix4();
    this.panel=el('shooting');this.hint=el('shootHint');this.action=el('kickBtn');
    this.score=el('fieldGoals');this.power=el('throwPower');
    this.bind();
    onLanguage(()=>{if(this.active)this.renderGuide();});
    if(location.hash==='#shoot')this.rack();
  }
  rack(){
    this.grip.hide();this.cancel();this.held=false;this.shot=false;
    const ball=this.balls.basketball;
    ball.pos.set(-146.298,HALL_Y+ball.r,.873);
    ball.vel.setScalar(0);ball.mesh.position.copy(ball.pos);
  }
  courtHere(){
    const p=this.player.pos;
    if(!this.player.enabled||this.player.fly||this.player.pursuit)return null;
    if(p.y>=HALL_Y-.09&&p.y<HALL_Y+2.12&&p.x< -114.25&&p.x> -154.81&&Math.abs(p.z)<9.59)return hall;
    const b=outside.bounds;
    if(p.y>=-.09&&p.y<2.25&&p.x>b.x0&&p.x<b.x1&&p.z>b.z0&&p.z<b.z1)return outside;
    return null;
  }
  inside(){return this.courtHere()===this.court;}
  near(){
    const a=this.player.pos,b=this.ball.pos;
    return Math.hypot(a.x-b.x,a.z-b.z)<2.27&&b.y<a.y+2.15;
  }
  say(text,time=1.3){this.note=text;this.showFor=time;}
  pickup(){return this.near()&&this.retrieve(false);}
  retrieve(remote=true){
    if(!this.inside()||this.player.paused||this.held)return false;
    this.finish(false);
    this.scoredAt=null;this.held=true;this.ball.vel.setScalar(0);this.showFor=0;
    this.grip.pick(this,remote);
    return true;
  }
  cancel(){this.charging=false;this.dots.visible=false;this.charge=0;}
  dropBall(){
    if(!this.held)return;
    this.held=false;this.grip.hide();this.cancel();this.ball.vel.setScalar(0);
    this.ball.pos.y=Math.max(this.court.floor+this.ball.r,this.ball.pos.y);
  }
  begin(){
    if(!this.inside()||this.player.paused||this.charging)return;
    if(!this.held){this.pickup();return;}
    this.charging=true;this.powerTime=0;this.charge=0;this.showFor=0;
  }
  release(){
    if(!this.held||!this.charging)return;
    if(!this.inside()||this.player.paused){this.cancel();return;}
    const {start,v}=this.aim(this.charge);
    this.grip.release();
    this.ball.pos.copy(start);this.ball.vel.copy(v);
    this.held=false;this.cancel();this.shots++;this.shot=true;this.age=0;this.scoredAt=null;
    this.hitBoard=false;this.hitRim=false;this.feedback('release');
  }
  bind(){
    addEventListener('keydown',e=>{
      if(e.repeat||!this.inside()||this.player.paused)return;
      if(e.code==='KeyR'){this.retrieve();e.preventDefault();}
      if(e.code==='KeyQ'){this.begin();e.preventDefault();}
    });
    addEventListener('keyup',e=>{if(e.code==='KeyQ')this.release();});
    addEventListener('mouseup',e=>{if(e.button===0)this.release();});
    addEventListener('blur',()=>this.cancel());
    document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)this.cancel();});
    document.addEventListener('fastTravel',()=>{
      this.grip.hide();this.finish(false);this.cancel();this.held=false;
      this.ball.pos.copy(this.ball.spawn);this.ball.vel.setScalar(0);this.ball.mesh.position.copy(this.ball.pos);
    });
    addEventListener('hashchange',()=>{if(!this.player.enabled&&location.hash==='#shoot')this.rack();});
    this.action.addEventListener('pointerdown',e=>{
      if(!this.inside()||this.player.paused)return;
      e.preventDefault();if(e.isTrusted)this.action.setPointerCapture(e.pointerId);
      if(!this.held&&!this.near())this.retrieve();else this.begin();
    });
    this.action.addEventListener('pointerup',()=>this.release());
    this.action.addEventListener('pointercancel',()=>this.cancel());
    this.action.addEventListener('lostpointercapture',()=>this.cancel());
    this.ui.shooting=this;
  }
  feedback(type,speed=1){
    const sound=this.world.journey?.sfx;if(!sound)return;
    const pan=sound.pan(this.ball.pos,this.player);
    const vol=Math.min(1,6/Math.max(1,this.ball.pos.distanceTo(this.player.pos)));
    if(type==='release')sound.emit('leather',.23,.57);
    if(type==='floor')sound.emit('bounce',pan,vol*clamp(speed*.121,.15,.93));
    if(type==='rim')sound.emit('hoop',pan,.62*vol);
    if(type==='net')sound.emit('swish',pan,.73*vol);
    if(type==='board')sound.emit('board',pan,.79*vol);
  }
  finish(made){
    if(!this.shot)return;
    this.shot=false;
    if(made){
      if(this.court===hall&&this.scoredAt)this.world.netReaction.set(this.scoredAt.x,this.scoredAt.side,0);
      this.made++;this.streak++;
      this.say(this.hitBoard?'bank':this.hitRim?'made':'swish',1.78);
      if(this.court===hall)this.feedback('net');
    }else{
      this.streak=0;this.say(this.hitRim?'rim':'miss',.92);
    }
  }
  aim(power){
    const p=this.player;
    const yaw=p.yaw,dx=-Math.sin(yaw),dz=-Math.cos(yaw);
    // The camera aims at the rim. The shot leaves from the visible
    // right hand, avoiding a jump to the centre on release.
    const start=this.ball.pos.clone();
    // Select only a rim in front. A small aiming cone compensates for
    // mouse resolution. Outside it, follow the actual direction of aim.
    let goal=null,best=-1,range=0;
    for(const g of this.court.goals){
      const dist=Math.hypot(g.x-p.pos.x,g.z-p.pos.z);
      const alignment=((g.x-p.pos.x)*dx+(g.z-p.pos.z)*dz)/Math.max(.01,dist);
      if(alignment>best){goal=g;best=alignment;range=Math.hypot(g.x-start.x,g.z-start.z);}
    }
    const dy=goal.y-start.y,aimPitch=Math.atan2(goal.y-p.pos.y-p.eyeH,Math.hypot(goal.x-p.pos.x,goal.z-p.pos.z));
    const error=Math.abs(p.pitch-aimPitch);
    const facing=best>Math.cos(p.isTouch?.101:.061)&&error<(p.isTouch?.168:.114);
    const tooClose=range<=.55||(start.x-goal.board)*goal.side<=.46;
    const aligned=facing&&!tooClose&&range<=14.3;
    const green=power>=good[0]&&power<=good[1];
    // Solve from the visible ball centre, including shots less than a metre
    // from the hoop. On a short toss the front lip must clear the whole ball.
    // At horizontal distance u before the target, the height above the
    // rim divided by u is k*(1-u/L) - dy*u/L², where k is the entry slope.
    // Bound it at the far lip by the tangent to the expanded rim cross-section.
    const L=clamp(range,.55,14.3),r=this.ball.r+goal.tube+.004,lip=goal.radius+r;
    const tangent=r/Math.sqrt(goal.radius**2-r**2);
    const entry=(tangent+Math.max(0,dy)*lip/(L*L))/(1-lip/L);
    const normalArc=Math.tan(clamp(.838+.747*aimPitch,.838,1.285));
    const slope=Math.max(normalArc,2*dy/L+entry);
    const ideal=Math.atan(slope);
    const angle=aligned?ideal:clamp(ideal+.76*(p.pitch-aimPitch),.04,1.43);
    const time=Math.sqrt(2*Math.max(.05,L*slope-dy)/gravity);
    const speed=Math.min(13.1,L/(time*Math.cos(ideal)));
    const factor=aligned&&green?1:.673+.518*power;
    const flat=speed*factor*Math.cos(angle);
    const v=vec(flat*(aligned?(goal.x-start.x)/range:dx),speed*factor*Math.sin(angle),
      flat*(aligned?(goal.z-start.z)/range:dz));
    const cue=range>14.3?'closer':tooClose?'backUp':'target';
    return {start,v,aligned,green,range,cue};
  }
  // Substep at most 4.2 ms. Resolve the actual torus centreline and
  // the closest point of each backboard. A descending crossing alone
  // can score, and only once per release.
  flight(dt){
    const ball=this.ball,p=ball.pos,v=ball.vel,r=ball.r,b=ball.bounds;
    const count=Math.max(1,Math.ceil(dt*240)),h=dt/count;
    for(let i=0;i<count;i++){
      this.prev.copy(p);this.age+=h;
      p.addScaledVector(v,h);p.y-=.5*gravity*h*h;v.y-=gravity*h;
      for(const g of this.court.goals){
        if(Math.abs(p.x-g.board)>1.25||Math.abs(p.z-g.z)>1.32)continue;
        if(g.pole!==undefined&&p.y<3.6+r){
          const pole=this.normal.set(p.x-g.pole,Math.max(0,p.y-3.6),p.z-g.z);
          const gap=pole.length();
          if(gap>1e-6&&gap<.083+r){
            pole.divideScalar(gap);p.addScaledVector(pole,.083+r-gap);
            v.addScaledVector(pole,-1.57*Math.min(0,v.dot(pole)));
          }
        }
        if(p.y<g.y-.67)continue;
        const normal=this.normal.set(p.x-clamp(p.x,g.board-g.halfDepth,g.board+g.halfDepth),
          p.y-clamp(p.y,g.low,g.high),p.z-clamp(p.z,g.z-g.halfWidth,g.z+g.halfWidth));
        let distance=normal.length();
        if(distance<r&&distance>.00001){
          normal.multiplyScalar(1/distance);
          p.addScaledVector(normal,r-distance);v.addScaledVector(normal,-1.72*Math.min(0,v.dot(normal)));
          if(!this.hitBoard)this.feedback('board');
          this.hitBoard=true;
        }
        const radial=Math.hypot(p.x-g.x,p.z-g.z);
        if(this.scoredAt===g&&this.court===hall&&p.y<g.y){
          p.x+=(g.x-p.x)*h*7;p.z+=(g.z-p.z)*h*7;
          v.x*=1-25*h;v.z*=1-25*h;
          continue;
        }
        const scale=g.radius/Math.max(.00001,radial);
        normal.set((p.x-g.x)*(1-scale),p.y-g.y,(p.z-g.z)*(1-scale));
        distance=normal.length();
        if(distance<g.tube+r&&distance>.000001){
          normal.divideScalar(distance);
          p.addScaledVector(normal,g.tube+r-distance);
          const vn=v.dot(normal);
          if(vn<0){v.addScaledVector(normal,-1.63*vn);v.multiplyScalar(.962);}
          if(!this.hitRim&&vn<-.28)this.feedback('rim');
          this.hitRim=true;
        }
        if(this.shot&&v.y<0&&this.prev.y>=g.y&&p.y<g.y&&Math.hypot(p.x-g.x,p.z-g.z)<g.radius-r-g.tube+.003){
          this.scoredAt=g;this.finish(true);if(this.court===hall)v.y*=.81;
        }
      }
      if(p.y<this.court.floor+r){
        if(this.shot)this.finish(false);
        p.y=this.court.floor+r;
        if(v.y< -1.6&&this.clock-this.lastHit>.077){
          this.feedback('floor',-v.y);this.lastHit=this.clock;
        }
        v.y=v.y<-.74?-v.y*ball.rest:0;
        v.x*=.752;v.z*=.752;
      }
      if(p.y>this.court.ceiling-r){p.y=this.court.ceiling-r;v.y=-Math.abs(v.y)*.61;}
      for(const axis of ['x','z']){
        const lo=b[axis+'0']+r,hi=b[axis+'1']-r;
        if(p[axis]<lo||p[axis]>hi){
          if(this.court===outside){
            // No invisible wall above the open yard. Return out-of-bounds
            // balls once they touch ground beyond the painted court.
            if(p.y<=this.court.floor+r+.002||p[axis]<lo-2||p[axis]>hi+2){
              this.finish(false);p.copy(ball.spawn);v.setScalar(0);
              this.say('out',1.42);
            }
          }else{p[axis]=clamp(p[axis],lo,hi);v[axis]*=-.68;}
        }
      }
    }
    ball.mesh.position.copy(p);
    const spin=Math.hypot(v.x,v.z);
    if(spin>.01)ball.mesh.rotateOnWorldAxis(this.dir.set(-v.z,0,v.x).normalize(),dt*Math.min(12,spin*1.72));
  }
  renderGuide(){
    const aim=this.held?this.aim(this.charging?this.charge:.63):null;
    const touch=this.player.isTouch;
    this.panel.classList.toggle('carrying',this.held);
    this.panel.classList.toggle('ready',this.held&&aim.aligned);
    this.panel.classList.toggle('green',this.charging&&aim.green&&aim.aligned);
    this.power.style.setProperty('--level',(100*this.charge)+'%');
    this.dots.visible=this.charging&&!this.ui.clean;
    if(this.dots.visible){
      this.dots.material.color.set(aim.green&&aim.aligned?0x83ffbf:0xffdf97);
      this.dots.count=0;
      const count=this.dots.instanceMatrix.count;
      const b=this.ball.bounds,dy=this.court.goals[0].y-aim.start.y;
      const time=Math.min(2.056,aim.v.y/gravity+Math.sqrt(Math.max(0,aim.v.y**2/gravity**2-2*dy/gravity)));
      for(let i=0;i<count;i++){
        const t=(i+1)/count*time;
        const p=this.drop.copy(aim.start).addScaledVector(aim.v,t);
        p.y-=gravity*t*t*.5;
        if(p.y<this.court.floor+.08||p.y>this.court.ceiling||p.x<b.x0||p.x>b.x1||p.z<b.z0||p.z>b.z1)break;
        const size=clamp(p.distanceTo(this.world.camera.position)*.21,.163,.86);
        this.dots.setMatrixAt(i,this.matrix.makeScale(size,size,size).setPosition(p));
        this.dots.count=i+1;
      }
      this.dots.instanceMatrix.needsUpdate=true;
    }
    const near=this.near();
    let msg;
    if(this.showFor>0)msg=words(this.note);
    else if(this.held){
      msg=this.charging?words(aim.aligned?(aim.green?'now':'green'):aim.cue)
        :words(aim.aligned?'aligned':aim.cue)+' · '+words(touch?'holdTouch':'holdMouse');
    }else msg=words(this.shot?'air':near?(touch?'tap':'reach'):(touch?'recover':'returnBall'));
    const score=local('命中 ','Made ')+this.made+' / '+this.shots+local('　連中 ',' · Streak ')+this.streak;
    if(this.score.textContent!==score)this.score.textContent=score;
    if(this.hint.textContent!==msg)this.hint.textContent=msg;
    const label=words(this.held?'shoot':near?'pickup':'getBall');
    if(this.action.textContent!==label)this.action.textContent=label;
  }
  update(dt){
    const next=this.courtHere(),live=!!next;
    if(this.active&&next!==this.court){
      this.grip.hide();
      this.finish(false);this.cancel();this.held=false;this.ball.vel.setScalar(0);
      this.ball.pos.copy(this.ball.spawn);this.ball.mesh.position.copy(this.ball.pos);
      this.action.textContent=words('kick');this.showFor=0;this.world.netReaction.z=3;
    }
    if(next&&next!==this.court){
      this.court=next;this.ball=next===hall?this.balls.basketball:this.balls.outdoor;
      this.showFor=0;this.lastHit=-1;this.scoredAt=null;
    }
    this.active=live;
    this.panel.hidden=!live||this.player.paused||this.ui.clean;
    el('hud').classList.toggle('playHoops',live);
    if(!live||this.player.paused){this.cancel();return;}
    this.clock+=dt;this.showFor-=dt;this.world.netReaction.z+=dt;
    if(this.held){
      if(this.charging){
        this.powerTime+=dt;
        this.charge=1-Math.abs((this.powerTime/1.19)%2-1);
      }
      this.grip.hold(this,dt);
    }else{
      this.flight(dt);this.grip.tick(dt);
    }
    this.renderGuide();
  }
}
