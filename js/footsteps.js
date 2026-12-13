import { YardFoley } from './yardFoley.js';
import { mulberry32 } from './util.js';

// A single rough exhalation when the lead animal closes the gap. The
// irregular pulse train feeds a few broad resonances and a noisy tail.
function warning(ctx){
  const rate=ctx.sampleRate,buf=ctx.createBuffer(1,Math.ceil(1.34*rate),rate);
  const samples=buf.getChannelData(0),rand=mulberry32(4021);
  const resonator=(hz,width)=>{
    const r=Math.exp(-Math.PI*width/rate);
    const a=2*r*Math.cos(2*Math.PI*hz/rate),b=r*r;
    let older=0,previous=0;
    return x=>{
      const y=(1-r)*x+a*previous-b*older;
      const out=y-older;older=previous;previous=y;return out;
    };
  };
  const chest=resonator(134,86),throat=resonator(383,177),rasp=resonator(823,375),air=resonator(1410,642);
  let phase=0,speed=1,gain=1,index=0,noise=0;
  const gauss=(t,center,w)=>Math.exp(-(((t-center)/w)**2));
  for(let i=0;i<samples.length;i++){
    const t=i/rate;
    const swell=.46*gauss(t,.23,.083)+.97*gauss(t,.51,.238)+.67*gauss(t,.83,.142);
    const effort=Math.min(1,t*22,(1.34-t)*12)*swell;
    phase+=(40+13*effort-18*t+6*Math.sin(25*t))*speed/rate;
    if(phase>=1){
      phase--;speed=.63+.75*rand();gain=(.49+.69*rand())*(index++%3?.74:1);
    }
    noise+=.57*(rand()*2-1-noise);
    const pulse=Math.exp(-phase*16)*(1-phase*16)*gain;
    const voice=pulse+noise*(.274+.84*Math.exp(-phase*5)*gain);
    const body=1.01*chest(voice)+.58*throat(voice)+.263*rasp(voice);
    const hiss=.113*gauss(t,.906,.129)+.094*effort;
    samples[i]=.79*effort*body+.48*hiss*air(noise);
  }
  return buf;
}

// All cues use the same context and mute switch as the valley ambience.
// Stereo position follows the source, even when the player won't look back.
export class Footsteps {
  constructor(ambience){
    this.amb=ambience;
    this.foley=new YardFoley();
    this.walkDistance=0;this.paws=0;this.left=false;this.lastBreath=0;
  }
  pan(source,player){
    const dx=source.x-player.pos.x,dz=source.z-player.pos.z;
    return .85*(dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw))/Math.max(1,Math.hypot(dx,dz));
  }
  emit(kind,pan=0,volume=1,scheduled=null){
    const ctx=this.amb.ctx;
    if(!ctx||this.amb.muted)return;
    const at=scheduled??ctx.currentTime;
    if(this.foley.play(ctx,kind,pan,volume,at))return;
    if(kind==='shards'||kind==='shardLand')kind='glass';
    if(kind==='pebbles'||kind==='stoneLand')kind='grit';
    if(kind.startsWith('shoe')||kind.startsWith('boot'))kind='step';
    if(kind==='growl'){
      const source=ctx.createBufferSource(),p=ctx.createStereoPanner(),env=ctx.createGain();
      source.buffer=this.warning??=warning(ctx);
      p.pan.value=pan;env.gain.value=volume;
      source.connect(env).connect(p).connect(ctx.destination);
      source.onended=()=>{source.disconnect();env.disconnect();p.disconnect();};
      source.start(at);return;
    }
    if(!this.noise){
      this.noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
      const ch=this.noise.getChannelData(0);
      for(let i=0;i<ch.length;i++)ch[i]=Math.random()*2-1;
    }
    const make=(delay,time,peak,frequency,width,tone=false)=>{
      const start=at+delay,env=ctx.createGain(),node=tone?ctx.createOscillator():ctx.createBufferSource();
      const p=ctx.createStereoPanner();p.pan.value=pan;
      if(tone){
        node.type='sine';node.frequency.setValueAtTime(frequency,start);
        node.frequency.exponentialRampToValueAtTime(width,start+time);
        node.connect(env);
      }else{
        node.buffer=this.noise;node.loop=true;
        const band=ctx.createBiquadFilter();band.type='bandpass';
        band.frequency.value=frequency;band.Q.value=width;
        node.connect(band).connect(env);
      }
      env.gain.setValueAtTime(0,start);
      env.gain.linearRampToValueAtTime(volume*peak,start+Math.min(time*.17,.029));
      env.gain.exponentialRampToValueAtTime(.00007,start+time);
      env.connect(p).connect(ctx.destination);
      node.onended=()=>{env.disconnect();node.disconnect();p.disconnect();};
      if(tone)node.start(start);else node.start(start,Math.random()*.61);
      node.stop(start+time+.03);
    };
    // Short rubber slap, ball cavity and a quieter return off the wall.
    // Keep the metallic response separate from the much duller backboard.
    if(kind==='bounce'||kind==='board'){
      const board=kind==='board',pitch=1+Math.random()*.035;
      make(0,.041,.39,board?851:1347,.88);
      make(.001,.154,.124,board?147:107,board?85:74,true);
      make(.001,.104,.234,244*pitch,175*pitch,true);
      make(.006,.116,.107,418*pitch,2.77);
      make(.071,.187,.091,481,1.12);
      make(.131,.254,.027,282,.7);
    }else if(kind==='hoop'){
      make(0,.069,.262,196,121,true);
      make(.003,.058,.27,913,.648);
      for(const hz of [391,683,1195,2402])make(.008,.446,.045,hz,hz*.994,true);
    }else if(kind==='leather'||kind==='swish'){
      const net=kind==='swish';
      make(0,net?.254:.149,net?.112:.07,net?3171:1604,.843);
      make(.036,net?.193:.085,.134,net?5307:772,1.31);
      if(net)for(let i=0;i<8;i++)make(.153*Math.random(),.032+.033*Math.random(),.091,1551+Math.random()*5520,1.2);
    }else if(kind==='grit'||kind==='glass'){
      make(0,.24,.154,327,.69);make(.009,.173,.138,2283,.78);
      for(let i=0;i<9;i++)make(.124*Math.random(),.018+.096*Math.random(),.046,1270+Math.random()*4933,1.2);
      if(kind==='glass')for(let i=0;i<4;i++){
        const freq=1870+Math.random()*3679;
        make(.14*Math.random(),.107+.14*Math.random(),.023,freq,freq*.77,true);
      }
    }else if(kind==='gate'||kind==='impact'||kind==='door'){
      const crash=kind==='impact';
      make(0,.29,crash?.255:.16,122,44,true);
      make(.01,.52,.294,crash?477:244,.82);
      for(const f of [168,322,516,845,1308]){
        if(kind!=='door')make(.018,crash?1.57:.69,.033,f,f*.972,true);
      }
      if(kind!=='door')for(let j=0;j<6;j++)make(.055+j*.068,.107,.112/(1+j*.24),1372+Math.random()*1570,1.31);
    }else if(kind==='sheave'){
      make(0,.53,.045,183,.42);
      make(.033,.31,.017,616,543,true);
      make(.174,.27,.034,954,2.6);
    }else if(kind==='breath'){
      make(0,.78,.084,550,1.36);make(.39,.594,.05,1038,1.01);
    }else if(kind==='engine'){
      make(0,.87,.106,51,63,true);make(.6,2.87,.131,66,133,true);
      make(.5,3,.082,143,.67);
    }else{
      const dog=kind==='paw',corridor=kind==='echo';
      make(.0,.116,dog?.08:.14,dog?168:126,.61);
      make(.037,.108,dog?.065:.072,dog?1649:826,.91);
      if(dog)make(.096,.065,.058,2456,1.16);
      if(corridor)make(.126,.397,.087,357,2.21);
    }
  }
  // Sole events are generated by the landing controller, including
  // while exploring alone without triggering the encounter.
  terrace(contacts,player){
    for(const hit of contacts){
      const companion=hit.size>1;
      const foot=(companion?'boot':'shoe')+(hit.side>0?'L':'R');
      const pan=this.pan(hit,player)*(companion?.75:1);
      const glass=hit.glass,grit=Math.max(hit.grit,Math.min(1,hit.top*6));
      const weight=Math.min(1.18,.59+.35*Math.min(1,hit.travel/.57)+.47*hit.fall);
      const gain=(companion?.415:.552)*weight*(hit.pace>4.9?.83:1);
      // A short placement on loose fragments has a softer heel strike.
      this.emit(foot,pan,gain*(1-.29*grit-.28*glass));
      if(grit>.042)this.emit('pebbles',pan,gain*(.29+.69*Math.sqrt(grit)));
      if(glass>.057)this.emit('shards',pan,gain*(.21+.78*Math.sqrt(glass)));
    }
  }
  update(dt,t,player,lead,walked,pawDistance,glass,inside,hasFootfalls=false){
    this.walkDistance=hasFootfalls?0:this.walkDistance+walked;this.paws+=pawDistance;
    if(this.walkDistance>.97){
      this.left=!this.left;this.walkDistance%=.97;
      this.emit(glass?'glass':inside?'echo':'step',this.left?.08:-.08,glass?.63:.42);
      this.emit('step',-.38,.22);
    }
    const d=lead.pos.distanceTo(player.pos),pan=this.pan(lead.pos,player);
    const careful=lead.status==='hesitate'&&lead.rig.legs.legs.some(leg=>leg.landed);
    if(lead.status==='hesitate'?careful&&t-(this.lastContact??-1)>.104:this.paws>.588){
      this.lastContact=t;
      this.paws=careful?0:this.paws%.588;
      if(d<24)this.emit('paw',pan,Math.min(1.3,4.67/Math.max(.7,d)));
      if(lead.status==='hesitate'&&d<15){
        // His paws disturb the loose chips even if the walker stops.
        this.emit('glass',pan,.57*(1-d/15));
      }
      if(inside&&d<16)this.emit('echo',pan,.22);
    }
    if(t-this.lastBreath>3.53&&d<7.84&&lead.status!=='lost'){
      this.emit('breath',pan,.42);this.lastBreath=t;
    }
  }
}
