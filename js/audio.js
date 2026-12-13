// Procedural ambience: wind + river noise via WebAudio. Zero assets. Mutable.
export class Ambience {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.windGain = null;
    this.riverGain = null;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = new (window.AudioContext || window.webkitAudioContext)();
    this.ctx = A;
    const len = A.sampleRate * 2;
    const buf = A.createBuffer(1, len, A.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;      // brown-ish
      d[i] = last * 3.2;
    }
    const mkSrc = () => {
      const s = A.createBufferSource();
      s.buffer = buf; s.loop = true;
      return s;
    };
    // wind
    const wind = mkSrc();
    const windF = A.createBiquadFilter();
    windF.type = 'bandpass'; windF.frequency.value = 320; windF.Q.value = 0.6;
    this.windGain = A.createGain(); this.windGain.gain.value = 0.05;
    wind.connect(windF).connect(this.windGain).connect(A.destination);
    wind.start();
    // river
    const riv = mkSrc();
    riv.playbackRate.value = 1.7;
    const rivF = A.createBiquadFilter();
    rivF.type = 'highpass'; rivF.frequency.value = 900;
    this.riverGain = A.createGain(); this.riverGain.gain.value = 0.0;
    riv.connect(rivF).connect(this.riverGain).connect(A.destination);
    riv.start();
    // wind LFO
    const lfo = A.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoG = A.createGain(); lfoG.gain.value = 0.028;
    lfo.connect(lfoG).connect(this.windGain.gain);
    lfo.start();
  }

  setRiverProximity(d) {
    if (!this.riverGain || this.muted) return;
    const g = Math.max(0, 1 - d / 90) * 0.10;
    this.riverGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.4);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.ctx) return this.muted;
    if (this.muted) this.ctx.suspend();
    else this.ctx.resume();
    return this.muted;
  }
}
