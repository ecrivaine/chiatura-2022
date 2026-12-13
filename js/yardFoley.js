// The packed mono takes are decoded once. Short overlapping layers keep
// the latch, panel, vibration and reflection on the same WebAudio clock.
import { cues } from './yardCues.js';

let bank;
export function loadFoley(){
  return bank??=fetch(new URL('../assets/yard.mp3',import.meta.url)).then(async response=>{
    if(!response.ok)throw Error('yard.mp3 '+response.status);
    const offline=new OfflineAudioContext(1,1,44100);
    return offline.decodeAudioData(await response.arrayBuffer());
  }).catch(error=>{
    console.warn('Using the offline fallback for the yard',error);
    return null;
  });
}

// Sprites use seconds at native speed. Stop the gain before the next
// sprite even when a sound is slowed down for the large steel panels.
export class YardFoley {
  constructor(){
    this.ready=loadFoley().then(buffer=>this.buffer=buffer);
    this.cycle={};
  }
  pick(set,n){
    const previous=this.cycle[set];
    const index=previous===undefined?Math.floor(Math.random()*n):(previous+1+Math.floor(Math.random()*(n-1)))%n;
    this.cycle[set]=index;
    return index;
  }
  play(ctx,kind,pan,volume,at){
    const buffer=this.buffer;
    if(!buffer)return false;
    const vary=(amount=.054)=>1+(Math.random()-.5)*amount*2;
    function take(key,offset,rate,scale,hz=12000,side=pan,skip=0,cut=Infinity){
      const [start,length]=cues[key];
      const secs=Math.min(cut,length-skip)/rate;
      const when=at+offset;
      const src=ctx.createBufferSource(),env=ctx.createGain();
      const filter=ctx.createBiquadFilter(),p=ctx.createStereoPanner();
      src.buffer=buffer;src.playbackRate.value=rate;
      filter.type='lowpass';filter.frequency.value=hz;filter.Q.value=-2;
      p.pan.value=Math.max(-.97,Math.min(.97,side));
      const level=volume*scale;
      env.gain.setValueAtTime(0,when);
      env.gain.linearRampToValueAtTime(level,when+.0018);
      env.gain.setValueAtTime(level,when+secs*.74);
      env.gain.linearRampToValueAtTime(0,when+secs);
      src.connect(filter).connect(env).connect(p).connect(ctx.destination);
      src.onended=()=>{src.disconnect();filter.disconnect();env.disconnect();p.disconnect();};
      src.start(when,start+skip);src.stop(when+secs);
    }
    const pick=(name,n)=>name+this.pick(name,n);
    switch(kind){
      case 'swing':
        take('rattle',0,.93,.31,5800);
        take('hinge',.015,.89,.084,3910,pan,0,.355);
        break;
      case 'hinge':
        take('hinge',0,1.013,.079,4360,pan,.046,.38);
        take('latch',.034,.86,.11,6550,pan,.205,.251);
        break;
      case 'seat':
        take('lock',0,.76,.47,7780);
        take('rod',.027,.65,.11,5720);
        break;
      case 'gate':
        take('body',0,.875,.57,4770);
        take('gate',.013,.824,.32,7830);
        take('rattle',.062,1.03,.19,6740);
        break;
      case 'impact':
        take('body',0,.595,.72,3470);
        take('iron',.012,.709,.41,8640);
        take('crash',.029,.88,.45,8650);
        take('crash',.126,.83,.082,2050,-pan);
        break;
      case 'stopA':
        take('stop',0,.735,.36,6190);
        take('rattle',.017,.753,.23,7120);
        break;
      case 'stopB':
        take('lock',0,.669,.32,5300);
        take('latch',.054,1.02,.12,6450,pan,.341);
        break;
      // Slightly heavier, lower steps from the walker to the left.
      // Keep a common Web Audio clock for sole, moving grit and glass.
      case 'shoeL':case 'shoeR':case 'bootL':case 'bootR': {
        const boot=kind[0]==='b',side=kind.at(-1);
        const key='Stone'+side;
        take(key+(1+this.pick(key,3)),boot?.011:0,
          (boot?.844:1.024)*vary(.062),boot?.335:.29,boot?1870:2890);
        break;
      }
      // One secondary knock when a loose piece reaches a lower tread.
      case 'stoneLand':
        take('grit'+(1+this.pick('tread impact',4)),0,vary(.15)*1.26,.54,7820,pan,0,.137);
        break;
      case 'shardLand':
        take('glass2',0,vary(.15)*1.19,.372,10100,pan,0,.164);
        break;
      case 'pebbles': {
        const k=this.pick('small stone',5);
        // In grit0 the principal clack starts 0.22 s into the take.
        take('grit'+k,.016+Math.random()*.018,vary(.14)*.968,.373,7630,pan,k?0:.207,.235);
        take('Sand'+(pan<0?'L':'R')+(1+this.pick('scuff',3)),.029,
          vary(.119)*1.174,.121,3150,pan,0,.214);
        break;
      }
      case 'shards': {
        // Short portions of the glass recordings: the tick of a shard
        // settling under a sole rather than a whole pane being broken.
        const k=this.pick('chip',4);
        take('glass'+k,.018+.011*Math.random(),.97*vary(.122),
          [.183,.31,.328,.194][k],10300,pan,[.082,.042,0,.088][k],[.148,.161,.234,.176][k]);
        if(volume>.295)take('glass1',.07+.039*Math.random(),.86*vary(.15),.173,8930,pan*.79,.267,.144);
        break;
      }
      case 'grit':
        take(pick('grit',5),0,vary(.16)*.83,.27,7000);
        take('SandL2',.024,vary()*.71,.135,5200);
        break;
      case 'glass':
        take(pick('grit',5),0,vary(.13)*.91,.22,5950);
        // Most steps shift grit. A few disturb the sharper slivers.
        if(Math.random()<.38)take(pick('glass',4),.016+.026*Math.random(),
          vary(.172)*.817,.083*vary(.39),7490);
        break;
      case 'paw': {
        const i=this.pick('paws',6);
        take('Sand'+(i<3?'L':'R')+(i%3+1),0,1.36*vary(.14),.168*vary(.18),2470);
        if(Math.random()>.33)take('grit2',.023+.022*Math.random(),1.41*vary(.13),.039,4950,pan,0,.104);
        break;
      }
      case 'step':
      case 'echo': {
        const boot=pan<0?'StoneL':'StoneR';
        const note=boot+(1+this.pick(boot,3));
        take(note,0,.839*vary(.104),.283*vary(.17),3410);
        if(kind==='echo')take(note,.113,.801,.099,1590,-pan);
        break;
      }
      case 'door':take('body',0,.853,.54,4810);take('pin',.049,.78,.13,3920);break;
      default:return false;
    }
    return true;
  }
}
