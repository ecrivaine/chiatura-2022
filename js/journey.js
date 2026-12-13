// Optional first-person memory, entered by walking up to the ore bank.
// The second gate and the car belong to this route, not the east gate.
import * as THREE from 'three';
import { t as words, onLanguage } from './language.js';
import { WALK,ZONES } from './config.js';
import { smoothstep,clamp } from './util.js';
import { Footsteps } from './footsteps.js';
import { BodyTurn } from './turnSteps.js';
import { StairSurface } from './stairMotion.js';
import { LoosePieces } from './loosePieces.js';
import { passage } from './passage.js';

const get=id=>document.getElementById(id);

export class Journey {
  constructor(world,player,ui,amb,cinema) {
    this.world=world;this.dogs=world.dogs;this.player=player;this.ui=ui;
    this.way=world.way;this.sfx=new Footsteps(amb);this.cinema=cinema;
    this.stairs=new StairSurface(world.terraceFooting);
    this.loose=new LoosePieces(world.terraceFooting,world.quality.lowPower);
    this.turn=new BodyTurn();this.heading=new THREE.Vector2(1,0);this.last=player.pos.clone();
    this.gate=new THREE.Vector3(WALK.gate[0],1.1,WALK.gate[1]);
    this.car=new THREE.Vector3(WALK.car[0],0,WALK.car[1]);
    this.shade=cinema.uniforms.uPair;
    this.nextRoll=0;
    this.route=get('bearing');this.text=get('quietLine');
    this.action=get('memoryAction');
    this.reset();
    this.action.addEventListener('click',()=>this.interact());
    get('revisit').addEventListener('click',()=>this.resume(true));
    get('freeWalk').addEventListener('click',()=>this.resume(false));
    document.addEventListener('fastTravel',()=>this.reset());
    // Collecting the final ore does not end the encounter. Fast travel does.
    ui.intercept=()=>this.interact();ui.journey=this;
    onLanguage(()=>{
      if(this.noteKey)this.text.textContent=words(this.noteKey);
      this.showAction();
      if(this.guideKey)this.route.querySelector('span').textContent=words(this.guideKey);
    });
  }
  reset(){
    this.dogs.reset();this.loose.reset();
    this.state='quiet';this.gateState='open';this.closed=false;
    this.timer=0;this.noteEnd=-1;this.cooldown=0;this.walk=0;this.scrapes=0;
    this.arcade=false;this.rooms=false;this.time=0;this.choice='';this.busy=false;
    this.struck=0;this.strikeSpeed=0;this.contact=null;this.contactFrame=false;this.way.setAngles(WALK.gateRest,WALK.gateRest);this.way.vehicle.door.rotation.y=-.856;
    for(const hub of this.way.vehicle.wheels)hub.rotation.z=0;
    this.way.vehicle.body.position.x=WALK.car[0];this.way.vehicle.body.position.z=WALK.car[1];
    this.turn.reset(Math.atan2(this.heading.y,this.heading.x),-this.player.yaw-Math.PI/2);
    this.cinema.companion.reset();
    this.eyeFloor=null;this.cinema.uniforms.uSteps.value=0;
    this.shade.value.w=0;this.player.pursuit=false;this.player.slowSteps=false;
    this.action.hidden=true;this.route.hidden=true;this.text.classList.remove('show');
    get('endRide').classList.remove('show');get('endRide').hidden=true;
    get('hud').classList.remove('pursuit');
    get('mapOverlay').classList.remove('duringWalk');
    get('touchControls').classList.remove('duringWalk');
    this.ui.ending=false;
    this.last.copy(this.player.pos);
  }
  wake(){
    this.state='rise';this.time=0;this.player.pursuit=true;
    this.warned=false;this.sfx.lastBreath=0;this.sfx.lastContact=-1;this.sfx.paws=0;this.sfx.walkDistance=0;
    this.ui.promptEl.classList.remove('show');
    get('hud').classList.add('pursuit');
    get('touchControls').classList.add('duringWalk');
    get('mapOverlay').classList.add('duringWalk');
    this.text.classList.remove('show');this.noteEnd=0;
    this.heading.set(-Math.sin(this.player.yaw),-Math.cos(this.player.yaw));
  }
  showAction(){
    this.action.textContent=this.choice?(this.player.isTouch?'':'E  ·  ')+words(this.choice):'';
  }
  line(key,duration=3.4){
    this.noteKey=key;this.text.textContent=words(key);this.noteEnd=this.time+duration;
  }
  interact(){
    if(!this.choice||this.player.paused||this.ui.panelOpen||this.ui.map.open)return false;
    if(this.choice==='gate'){
      this.timer=0;this.gateState='closing';this.closed=true;
      this.gateSound('swing',1,.56);
    }else if(this.choice==='car'&&this.dogs.escaped){
      this.timer=0;this.state='ride';this.ui.ending=true;
      this.player.paused=true;this.player.keys={};
      this.sfx.emit('step',-.47);
    }else return false;
    this.choice='';this.action.hidden=true;
    return true;
  }
  impact(speed=8,contact=this.dogs.pair[0].pos){
    this.contactFrame=true;
    this.contact=contact.clone();this.strikeSpeed=clamp(speed,3,9.4);
    this.timer=0;this.gateState='broken';this.closed=false;
    this.struck=contact.z<=WALK.gate[1]?0:1;
    this.gateSound('impact',this.struck,.58+.052*this.strikeSpeed);
    this.line('gates',2.2);
  }
  lose(){
    this.state='away';this.line('gone',3.3);
  }
  resume(replay){
    this.ui.setStory(replay);
    this.reset();
    const zone=ZONES.find(z=>z.id===(replay?'F':'A'));
    this.player.teleport(...zone.tp,zone.tpLook,zone.floor);
    this.player.paused=false;this.player.lock();
    this.last.copy(this.player.pos);
  }
  // Retain player control. The small text and direction cue are not a
  // camera rail. Looking back is always optional.
  guide(label,tx,tz){
    if(this.ui.clean||!label){this.route.hidden=true;return;}
    const p=this.player.pos,delta=Math.atan2(tx-p.x,-(tz-p.z))+this.player.yaw;
    this.route.hidden=false;
    this.guideKey=label;this.route.querySelector('span').textContent=words(label);
    this.route.querySelector('i').style.transform='rotate('+delta+'rad)';
  }
  gateSound(kind,k,level){
    const hinge=this.way.leaves[k].pivot.position;
    // Pulls and latch are at the centre, the two stops are at the posts.
    const pan=this.sfx.pan(hinge,this.player);
    this.sfx.emit(kind,pan*(kind==='gate'||kind==='impact'?.27:.88),level);
  }
  tickGate(dt){
    // Present the contact pose against the closed iron for this frame.
    if(this.contactFrame){this.contactFrame=false;return;}
    const previous=this.timer;
    this.timer+=dt;
    const t=this.timer;
    const crossed=at=>previous<at&&at<=t;
    if(this.gateState==='closing'){
      // The far leaf seats first. The other one catches against it.
      const close=(delay,duration)=>{
        const u=clamp((t-delay)/duration,0,1);
        return WALK.gateRest*(1-u*u*(2.08-1.08*u));
      };
      this.way.setAngles(close(.046,.44),close(0,.412));
      if(crossed(.062))this.gateSound('hinge',0,.62);
      if(crossed(.412))this.gateSound('seat',1,.57);
      if(t>=.486){
        this.way.setAngles(0,0);this.gateState='shut';
        this.gateSound('gate',0,.87);
      }
    }else if(this.gateState==='broken'&&previous<2.1){
      // Initial impulse, stop and damped rebound. Each post rings when
      // its own leaf hits the stop, even on a long frame.
      const open=(index)=>{
        const first=index===this.struck;
        const power=clamp((this.strikeSpeed-3)/5,0,1);
        const delay=first?.028:.084,travel=(first?.316:.411)*(1.19-.19*power);
        const swing=first?1.538:1.434,rest=first?1.365:1.292;
        const u=clamp((t-delay)/travel,0,1);
        const after=t-delay-travel;
        if(crossed(delay+travel))this.gateSound(first?'stopA':'stopB',index,first?.77:.56);
        if(after<=0){
          const flex=.03*smoothstep(0,delay,t)*(1-u);
          return flex+swing*(1.68*u-.68*u*u);
        }
        const recoil=Math.cos((first?14.1:12.8)*after)*Math.exp(-3.67*after);
        return rest+(swing-rest)*recoil*(1-smoothstep(1.36,1.68,after));
      };
      this.way.setAngles(open(0),open(1));
    }
  }
  ride(dt){
    this.timer+=dt;
    const t=this.timer;
    const ride=this.way.vehicle;
    if(t>=.48&&!this.busy){
      this.sfx.emit('door',-.41,1);
      this.sfx.emit('engine',.18,.68);this.busy=true;
    }
    ride.door.rotation.y=-.856*(1-smoothstep(.15,.49,t));
    const distance=Math.pow(Math.max(0,t-.68),2)*1.29;
    ride.body.position.x=WALK.car[0]+distance;
    for(const wheel of ride.wheels)wheel.rotation.z=-distance/.348;
    this.route.hidden=true;this.text.classList.remove('show');
    const end=get('endRide');
    end.hidden=false;
    end.style.setProperty('--fade',String(smoothstep(.16,1.64,t)));
    if(t>1.99&&this.state!=='end'){
      this.state='end';end.classList.add('show');
      document.exitPointerLock?.();get('freeWalk').focus({preventScroll:true});
    }
  }
  update(dt) {
    if(this.state==='ride'||this.state==='end'){
      if(this.state==='ride')this.ride(dt);
      return;
    }
    const {dogs,player}=this,p=player.pos;
    if(player.enabled&&!player.paused){
      this.nextRoll-=dt;
      if(this.nextRoll<=0){
        this.nextRoll=3.83;
        const distance=Math.hypot(p.x+352,p.z-64);
        if(distance<85)this.sfx.emit('sheave',this.sfx.pan({x:-352,z:64},player),.64*(1-distance/86));
      }
    }
    if(player.paused)return;
    const dx=p.x-this.last.x,dz=p.z-this.last.z,d=Math.hypot(dx,dz);
    const look=-player.yaw-Math.PI/2;
    const facing=d>=1||!player.enabled||!this.shade.value.w
      ?this.turn.reset(look,look)
      :this.turn.update(dt,dx,dz,look);
    this.heading.set(Math.cos(facing),Math.sin(facing));
    if(d>.001&&d<1)this.walk+=d;
    this.last.copy(p);
    const onSteps=player.enabled&&!player.fly&&this.stairs.locate(p);
    const openFlight=onSteps&&this.stairs.passage&&p.z<passage.sky+.37;
    const indoors=p.x< -100&&p.x> -160&&Math.abs(p.z)<13||
      !openFlight&&Math.abs(p.x)<75&&p.z>60&&p.z<76&&p.y<3.9;
    const wasVisible=this.shade.value.w;
    this.shade.value.set(p.x,p.z,Math.atan2(this.heading.y,this.heading.x),
      player.enabled&&!player.fly&&!indoors?(openFlight?1-smoothstep(passage.sky-.46,passage.sky+.37,p.z):1):0);
    this.cinema.uniforms.uFootY.value=onSteps?this.stairs.datum:p.y;
    this.cinema.uniforms.uSteps.value=onSteps?1:0;
    // Leave collision, player speed and pursuit untouched. Only the eye
    // follows a smooth transfer of weight across the leading edge.
    if(onSteps&&player.vel.y<=0&&p.y-this.stairs.datum<.74){
      const ground=this.stairs.datum;
      if(this.eyeFloor===null||d>=1)this.eyeFloor=ground;
      this.eyeFloor+=(ground-this.eyeFloor)*(1-Math.exp(-dt*18));
      player.camera.position.y=this.eyeFloor+player.eyeH;
    }else this.eyeFloor=null;
    // The cloth is part of the simulation. Pausing, teleporting or
    // replaying a scene cannot advance it via additional render passes.
    if(this.shade.value.w){
      if(d>=1||!wasVisible)this.cinema.companion.reset();
      this.cinema.companion.update(dt,this.shade.value.z,d<1?d:0,p,onSteps?this.stairs:null);
    }
    // Finish old flights first. New impulses come from the same world
    // contacts that drive the sounds, even outside the encounter.
    this.loose.update(dt,(piece,force)=>{
      const distance=Math.hypot(piece.x-p.x,piece.z-p.z,piece.y-p.y);
      if(distance>15)return;
      const gain=Math.min(.39,force*.112)/(1+.19*distance);
      this.sfx.emit(piece.glass?'shardLand':'stoneLand',this.sfx.pan(piece,player),gain);
    });
    const hasFootfalls=onSteps&&!!this.shade.value.w;
    if(hasFootfalls&&player.vel.y<=0&&p.y-this.stairs.datum<.74){
      this.sfx.terrace(this.stairs.contacts,player);
      for(const hit of this.stairs.contacts)this.loose.strike(hit,hit.size>1?'companion':'player');
    }
    // Read each IK landing once, after the dog has seated the paw on
    // the tread. A forepaw and a hind paw may strike different objects.
    if(dogs.tracing&&dogs.group.visible){
      const dog=dogs.pair[0],rig=dog.rig;
      if(rig.root.visible)for(const leg of rig.legs.legs){
        if(!leg.stairs||!leg.landed)continue;
        const {x,y,z}=leg.foot;
        this.loose.strike({x,y,z,dx:x-leg.start.x,dz:z-leg.start.z,
          yaw:Math.PI/2-dog.heading,size:rig.size,pace:dog.speed,hind:!leg.fore,fall:leg.start.y-y},'paw');
      }
    }
    if(!dogs.engaged){
      if(this.state!=='quiet')this.reset();
      return;
    }
    this.time+=dt;
    const t=this.time,lead=dogs.pair[0];
    player.slowSteps=t<4.85;
    const gravel=[.018,.268,.691];
    while(this.scrapes<3&&t>=gravel[this.scrapes]){
      this.sfx.emit('grit',this.sfx.pan(dogs.pair[this.scrapes%2].pos,player),.9);
      this.scrapes++;
    }
    if(t>.78&&this.state==='rise'){
      this.line('grit',2.7);this.state='watch';
    }
    if(t>5.34&&this.state==='watch'){
      this.line('dogs',3.8);this.state='return';
    }
    // Leave the initial scrape and the impact alone. Give the leader
    // one audible warning only once the other animal has turned away.
    if(!this.warned&&this.gateState==='open'&&!dogs.tracing&&lead.status==='stalk'&&
        t>5.35&&lead.pos.distanceTo(p)<4.46){
      this.warned=true;this.sfx.lastBreath=t;
      this.sfx.emit('growl',this.sfx.pan(lead.pos,player),.82);
      lead.rig.warningAt=dogs.time;
    }
    this.tickGate(dt);
    this.sfx.update(dt,t,player,lead,dogs.walked,dogs.lastPaws,dogs.onSteps,
      Math.abs(p.x)<75&&p.z>60&&p.z<76&&p.y<3,hasFootfalls);
    const gx=p.x-WALK.gate[0],gz=Math.abs(p.z-WALK.gate[1]);
    let choice='';
    if(this.gateState==='open'&&gx>.47&&gx<4.9&&gz<3.1&&lead.pos.x<WALK.gate[0]-.49&&dogs.tracing){
      choice='gate';
    }
    const atCar=Math.hypot(p.x-this.car.x,p.z-this.car.z)<4.35;
    if(dogs.escaped&&atCar){choice='car';}
    if(choice!==this.choice){
      this.choice=choice;this.showAction();
    }
    this.action.hidden=!choice||(this.ui.clean&&!this.ui.story);
    if(!this.arcade&&Math.abs(p.x)<75&&p.z>67.7&&p.z<75.9&&p.y<2.9){
      this.arcade=true;this.line('arcade');
    }
    if(this.arcade&&!this.rooms&&Math.abs(p.x)<75&&p.z>60&&p.z<67.56&&p.y<2.7){
      this.rooms=true;this.line('rooms');
    }
    if(this.state==='return'&&p.x> -219&&p.x< -197){
      this.state='gate';this.line('seat');
    }
    if(!dogs.escaped&&atCar&&this.cooldown<t){
      this.line('here');this.cooldown=t+12;
    }
    this.text.classList.toggle('show',!this.ui.clean&&t<this.noteEnd&&!choice);
    if(choice||t<5.34)this.guide('');
    else if(dogs.escaped)this.guide('waiting',...WALK.car);
    else if(gx<.45)this.guide('wayOut',...WALK.gate);
    else if(Math.abs(p.x-23.864)<1.43&&p.z>56.86&&p.z<68&&p.y<3.61)this.guide('standExit',23.864,56.46);
    else if(dogs.onSteps)this.guide('rubble',p.x<0?63:-63,p.z>0?63:-62);
    else if(p.x< -76&&!this.arcade)this.guide('longHall',-71,71.8);
    else if(this.arcade&&p.x<25.7&&p.z>=67.7&&p.z<76&&p.y<1)this.guide('passage',23.864,p.x<20?71.52:65.8);
    else if(Math.abs(p.x)<74.6&&p.z>59&&p.z<76&&p.y<3.9)this.guide('eastEnd',77,71.86);
    else this.guide('steps',p.x<0?-72.6:72.6,p.z<0?-45:45);
  }
}
