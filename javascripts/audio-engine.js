class AmpulaAudio {
  constructor(voices) {
    this.voices=voices;
    this.sources=new Set();
    this.levels=voices.map(voice=>voice.level);
    this.pans=voices.map(voice=>voice.pan);
    this.muted=voices.map(()=>false);
    this.depth=24;
  }
  async unlock() {
    if (!this.ctx || this.ctx.state==='closed') this.build();
    if (this.ctx.state!=='running') await this.ctx.resume();
    return this.ctx.state==='running';
  }
  build(context) {
    const ctx=this.ctx=context || new (window.AudioContext||window.webkitAudioContext)();
    this.master=ctx.createGain();
    this.master.gain.value=.78;
    const limiter=this.output=ctx.createDynamicsCompressor();
    limiter.threshold.value=-14; limiter.ratio.value=5; limiter.attack.value=.004;
    this.master.connect(limiter).connect(ctx.destination);
    this.noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.23),ctx.sampleRate);
    const data=this.noise.getChannelData(0);
    let seed=217; for (let i=0;i<data.length;i++){ seed=seed*16807%2147483647;data[i]=seed/1073741824-1; }
    this.channels=this.voices.map((voice,i)=>{
      const input=ctx.createBiquadFilter(), water=ctx.createBiquadFilter(), echo=ctx.createDelay(1);
      const send=ctx.createGain(), feedback=ctx.createGain(), sum=ctx.createGain(), gain=ctx.createGain(), pan=ctx.createStereoPanner();
      input.type=['highpass','highpass','lowpass','bandpass'][i];input.frequency.value=[190,410,580,1800][i];input.Q.value=[.6,.65,1.3,.55][i];
      water.type='lowpass';water.Q.value=.68;echo.delayTime.value=[.355,.255,.46,.185][i];feedback.gain.value=[.30,.26,.12,.33][i];
      input.connect(water);water.connect(sum);water.connect(send).connect(echo);echo.connect(sum);echo.connect(feedback).connect(echo);
      sum.connect(gain).connect(pan).connect(this.master);pan.pan.value=this.pans[i];
      gain.gain.value=this.muted[i]?0:this.levels[i]/100;
      return {input,water,send,gain,pan,echo,feedback,sum};
    });
    this.setDepth(this.depth);
  }
  setDepth(value) {
    this.depth=value;
    if (!this.ctx) return;
    const d=value/100, now=this.ctx.currentTime;
    this.channels.forEach((c,i)=>{
      c.water.frequency.setTargetAtTime(11600*Math.pow(.046,d),now,.045);
      c.send.gain.setTargetAtTime([.16,.19,.05,.22][i]+d*.42,now,.055);
    });
  }
  setPan(i, value) {
    this.pans[i]=value;
    if(this.ctx) this.channels[i].pan.pan.setTargetAtTime(value,this.ctx.currentTime,.025);
  }
  mix(i) {
    if (this.ctx) this.channels[i].gain.gain.setTargetAtTime(this.muted[i]?0:this.levels[i]/100,this.ctx.currentTime,.018);
  }
  tone(source,amp,when,attack,duration,channel) {
    const env=this.ctx.createGain();const start=when+.001;
    env.gain.setValueAtTime(.0001,when);
    env.gain.exponentialRampToValueAtTime(amp,start+attack);
    env.gain.exponentialRampToValueAtTime(.0001,start+duration);
    source.connect(env).connect(channel);
    const entry={source,env,when};
    this.sources.add(entry);
    source.onended=()=>{this.sources.delete(entry);source.disconnect();env.disconnect()};
    source.start(when);source.stop(start+duration+.01);
  }
  stop() {
    if(!this.ctx || !this.channels)return;
    const t=this.ctx.currentTime;
    this.stopped=true;
    const master=this.master.gain;
    master.cancelScheduledValues(t);
    master.setValueAtTime(master.value,t);
    master.linearRampToValueAtTime(0,t+.014);
    for(const {source,env,when} of this.sources) {
      // Cancel the look-ahead too. A short ramp avoids a hard cut on active notes.
      if(when>t) source.stop(t);
      else {
        const gain=env.gain, v=gain.value;
        gain.cancelScheduledValues(t);
        gain.setValueAtTime(v,t);
        gain.linearRampToValueAtTime(0,t+.012);
        source.stop(t+.014);
      }
    }
    // Clear the old delay tails without reusing the disconnected buses.
    this.channels.forEach(c=>{ c.send.disconnect(); c.feedback.disconnect(); c.echo.disconnect(); });
    this.channels.forEach((c,i)=>{
      c.echo=this.ctx.createDelay(1);
      c.echo.delayTime.value=[.355,.255,.46,.185][i];
      c.send.connect(c.echo);c.echo.connect(c.sum);c.echo.connect(c.feedback).connect(c.echo);
    });
  }
  osc(type,freq) {
    const source=this.ctx.createOscillator();source.type=type;source.frequency.value=freq;return source;
  }
  trigger(i,notes,when,velocity=1) {
    if (velocity<=0) return;
    if(this.stopped){
      const master=this.master.gain, t=this.ctx.currentTime;
      master.cancelScheduledValues(t);
      master.setValueAtTime(master.value,t);
      master.linearRampToValueAtTime(.78,t+.005);
      this.stopped=false;
    }
    const channel=this.channels[i].input;
    const frequency=Atlas.midiHz;
    for(const n of notes){
      const hz=frequency(n);
      if(i===0){
        this.tone(this.osc('sine',hz),.14*velocity,when,.011,.88,channel);
        this.tone(this.osc('sine',hz*2.013),.045*velocity,when,.005,.54,channel);
      }else if(i===1){
        this.tone(this.osc('triangle',hz),.19*velocity,when,.005,.44,channel);
        this.tone(this.osc('sine',hz*3.01),.043*velocity,when,.003,.20,channel);
      }else if(i===2){
        this.tone(this.osc('triangle',hz),.36*velocity,when,.026,.55,channel);
        this.tone(this.osc('sine',hz*2),.12*velocity,when,.016,.42,channel);
      }else{
        const drop=this.osc('sine',hz*2);drop.frequency.setValueAtTime(hz*2,when);drop.frequency.exponentialRampToValueAtTime(hz*.65,when+.105);
        this.tone(drop,.36*velocity,when,.004,.17,channel);
        const noise=this.ctx.createBufferSource();noise.buffer=this.noise;this.tone(noise,.09*velocity,when,.003,.085,channel);
      }
    }
  }
}

