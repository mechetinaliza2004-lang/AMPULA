/* An audio-clock look-ahead schedules notes. React only receives UI updates. */
const session = (() => {
  const {voices,patterns,pitches}=AmpulaScore;
  const engine=new AmpulaAudio(voices), watchers=new Set();
  const paint=voices.map((_,i)=>({x:[.55,.38,.16,.78][i],y:[.52,.40,.37,.69][i],
    pitch:.5,power:0,analyser:null,samples:new Float32Array(512)}));
  const memory=patterns.map(p=>p.rows.map(hits=>Array.from({length:16},(_,i)=>({on:hits.includes(i),chance:100}))));
  let state={playing:false,scene:0,pending:null,bpm:88,depth:24,step:-1,bar:0,
    selected:0,patches:Atlas.patches.map(p=>({...p})),pans:[...engine.pans],muted:[false,false,false,false],chanceMode:false,rows:memory[0],last:null,lit:[],live:[],mapNote:null,error:''};
  let timer=0, visual=0, generation=0, starting=false, tick=0, nextTime=0, scheduledScene=0, queue=[];
  let fade=0, lastStroke=0;
  function update(patch) { state={...state,...patch};watchers.forEach(fn=>fn()); }
  async function unlock(){
    try{
      let timeout;
      try {
        const ready=await Promise.race([engine.unlock(),new Promise(resolve=>{timeout=setTimeout(()=>resolve(false),2500)})]);
        if(!ready) throw Error();
      } finally {clearTimeout(timeout)}
      for(const [i,p] of paint.entries()){
        if(p.analyser?.context===engine.ctx) continue;
        p.analyser=engine.ctx.createAnalyser();p.analyser.fftSize=512;
        engine.channels[i].gain.connect(p.analyser);
      }
      if(state.error) update({error:''});
      return true;
    } catch {update({error:'Звук недоступен. Открой инструмент в браузере.'});return false;}
  }
  function light(notes) {
    if(!notes.length) return;
    for(const n of notes){
      Object.assign(paint[n.voice],{x:Atlas.pitchX(n.midi),y:1-n.level/100,pitch:(n.midi-57)/36});
    }
    const lit=notes.flatMap(n=>state.patches.map((p,i)=>p.voice===n.voice&&p.midi===n.midi?i:-1).filter(i=>i>=0));
    clearTimeout(fade);update({last:notes[notes.length-1],lit});
    fade=setTimeout(()=>update({lit:[]}),280);
  }
  async function playNote(n,index=null){
    const token=generation;
    update({selected:n.voice,mapNote:{...n,index}});
    if(!await unlock() || token!==generation) return;
    if(state.muted[n.voice] || n.level===0) return;
    engine.trigger(n.voice,[n.midi],engine.ctx.currentTime+.006,n.level/100);
    light([n]);
  }
  function movePatch(i,midi,level){
    const old=state.patches[i]; if(old.midi===midi&&old.level===level)return;
    const p={...old,midi,level};
    update({patches:state.patches.map((q,j)=>i===j?p:q),selected:p.voice,mapNote:{...p,index:i}});
    const now=performance.now();
    if(now-lastStroke>55){ lastStroke=now;playNote(p,i); }
  }
  function resetPatches(){update({patches:Atlas.patches.map(p=>({...p})),mapNote:null});}
  function choose(i){
    if(!state.playing){scheduledScene=i;update({scene:i,pending:null,rows:memory[i]});return;}
    update({pending:i===scheduledScene&&i===state.scene?null:i});
  }
  function edit(v,i){
    const sc=state.scene, row=[...memory[sc][v]], cell=row[i];
    row[i]=state.chanceMode ? {on:true,chance:!cell.on?100:cell.chance===25?100:cell.chance-25} : {...cell,on:!cell.on};
    memory[sc]=memory[sc].map((r,j)=>v===j?row:r);
    update({rows:memory[sc]});
  }
  function schedule(){
    if(!state.playing)return;
    const now=engine.ctx.currentTime;
    if(engine.ctx.state!=='running') {stop();update({error:'Аудио прервано. Нажмите «Пуск» ещё раз.'});return;}
    if(nextTime<now) nextTime=now+.015;
    while(nextTime<now+.05) {
      const step=tick%16, bar=Math.floor(tick/16);
      if(step===0 && state.pending!==null)scheduledScene=state.pending;
      const notes=[];
      for(let v=0;v<voices.length;v++){
        const cell=memory[scheduledScene][v][step];
        if(!cell.on||state.muted[v]||Math.random()*100>=cell.chance) continue;
        const chord=pitches(v,step,bar,scheduledScene);
        engine.trigger(v,chord,nextTime);notes.push({voice:v,midi:chord[0],level:engine.levels[v]});
      }
      queue.push({step,bar,scene:scheduledScene,at:nextTime,notes});
      tick++;nextTime+=60/state.bpm/4;
    }
  }
  function draw(){
    if(!state.playing) return;
    while(queue.length && queue[0].at<=engine.ctx.currentTime){
      const e=queue.shift();
      e.notes=e.notes.filter(n=>!state.muted[n.voice]);
      update({step:e.step,bar:e.bar,scene:e.scene,rows:memory[e.scene],live:e.notes,pending:state.pending===e.scene&&e.scene===scheduledScene?null:state.pending});light(e.notes);
    }
    visual=requestAnimationFrame(draw);
  }
  function stop(){
    generation++;starting=false;clearInterval(timer);cancelAnimationFrame(visual);clearTimeout(fade);
    engine.stop();queue=[];scheduledScene=state.scene;
    update({playing:false,step:-1,bar:0,pending:null,lit:[],last:null,live:[]});
  }
  async function toggle(){
    if(state.playing||starting){stop();return;}
    starting=true;const request=++generation;
    if(!await unlock()||request!==generation){if(request===generation)starting=false;return;}
    starting=false;scheduledScene=state.scene;tick=0;nextTime=engine.ctx.currentTime+.025;queue=[];
    update({playing:true});schedule();
    if(!state.playing) return;
    timer=setInterval(schedule,22);draw();
    setTimeout(()=>{
      if(request===generation && state.playing && engine.ctx.currentTime===0){
        stop();update({error:'Нет аудиовыхода. Откройте файл в браузере со звуком.'});
      }
    },900);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(state.playing||starting)) stop();});
  return {paint, subscribe(fn){watchers.add(fn);return ()=>watchers.delete(fn);}, snapshot:()=>state,
    toggle,playNote,choose,edit,movePatch,resetPatches,pan(i,v){engine.setPan(i,v);update({pans:[...engine.pans]});},select:i=>update({selected:i}),chance:()=>update({chanceMode:!state.chanceMode}),
    mute(i){engine.muted[i]=!engine.muted[i];engine.mix(i);update({muted:[...engine.muted],live:state.live.filter(n=>n.voice!==i),lit:state.lit.filter(k=>state.patches[k].voice!==i)});},
    depth(v){engine.setDepth(v);update({depth:v});},tempo:bpm=>update({bpm})};
})();

