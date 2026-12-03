const {createElement:h, useEffect, useRef, useState, useSyncExternalStore}=React;
const {voices,patterns,keys}=AmpulaScore;
const range=n=>Array.from({length:n},(_,i)=>i);
const btn=(label,props)=>h('button',{type:'button',...props},label);
const nameFor=p=>voices[p.voice].name+', '+Atlas.noteName(p.midi);
function Masthead({s,score,setScore}) {
  return h('header',null,
    h('h1',null,h('img',{src:'images/logo.svg',alt:'Ампула'})),h('p',{className:'subtitle'},'Атлас звука'),
    h('div',{className:'head-actions'},
      !score&&btn('Сброс точек',{className:'view reset',onClick:session.resetPatches}),
      btn(score?'К карте':'Партитура',{id:'view',className:'view','aria-pressed':score,onClick:()=>setScore(!score)}),
      btn([h('span',{key:'c',className:'circle','aria-hidden':true},h('i',{className:'symbol'})),
        h('span',{key:'t'},s.playing?'Остановить':'Слушать «'+patterns[s.scene].name+'»')],
      {id:'transport',className:'transport','aria-pressed':s.playing,onClick:session.toggle})));
}
function Field(){
  const ref=useRef(null);useEffect(()=>mountField(ref.current),[]);
  return h(React.Fragment,null,h('canvas',{ref,'aria-hidden':true}),h('div',{className:'paper'}));
}
function Points({s}){
  const drag=useRef(null);
  return h('div',{className:'points'},s.patches.map((p,i)=>
    btn([h('span',{key:'dot',className:'dot','aria-hidden':true}),h('span',{key:'n',className:'name'},voices[p.voice].name,h('small',null,Atlas.noteName(p.midi)))],
      {key:i,className:'pin',style:{left:Atlas.pitchX(p.midi)*100+'%',top:100-p.level+'%','--ink':Atlas.inks[p.voice]},
       'data-end':Atlas.pitchX(p.midi)>.58,'data-hit':s.lit.includes(i),'aria-label':nameFor(p)+', клавиша '+keys[i],
       title:nameFor(p)+' · '+Math.round(Atlas.midiHz(p.midi))+' Гц',
       onPointerDown:e=>{if(e.button!==0)return;e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);drag.current={i,x:e.clientX,y:e.clientY,moved:false};session.playNote(p);},
       onPointerMove:e=>{const d=drag.current;if(!d||d.i!==i)return;if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<4)return;d.moved=true;const r=e.currentTarget.closest('.plot').getBoundingClientRect();const clamp=x=>Math.max(0,Math.min(1,x));session.movePatch(i,33+Math.round(60*clamp((e.clientX-r.left)/r.width)),Math.round(100*(1-clamp((e.clientY-r.top)/r.height))));},
       onPointerUp:()=>{drag.current=null;},onPointerCancel:()=>{drag.current=null;},onLostPointerCapture:()=>{drag.current=null;},onClick:e=>{if(e.detail===0)session.playNote(p);}})));
}
function AtlasMap({s}){
  function freeNote(e){
    if(e.target.closest('button')) return;
    const r=e.currentTarget.getBoundingClientRect();
    const x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)), y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));
    session.playNote({voice:s.selected,midi:33+Math.round(60*x),level:Math.round((1-y)*100)});
  }
  return h('section',{className:'atlas','aria-label':'Карта высоты и громкости'},
    h('div',{className:'x-title'},h('span',{className:'hint'},'Перетаскивай точки · X — высота, Y — громкость'),h('span',null,'Частота (Гц) →')),
    h('div',{className:'y-gutter'},h('span',{className:'y-title'},'Громкость (%) →'),
      range(6).map(i=>h('span',{key:i,className:'y-tick',style:{top:i*20+'%'}},100-i*20))),
    h('div',{className:'plot',onClick:freeNote},h(Field),
      h('div',{className:'grid','aria-hidden':true},range(9).flatMap(i=>[
        h('i',{key:'h'+i,className:'h',style:{top:(i+1)*10+'%'}}),h('i',{key:'v'+i,className:'v',style:{left:(i+1)*10+'%'}})])),h(Points,{s})),
    h('div',{className:'x-ticks'},range(6).map(i=>h('span',{key:i,className:'x-tick',style:{left:i*20+'%'}},55*2**i))));
}
function Slider({name,value,min,max,unit,onChange}) {
  return h('label',{className:'fader'},h('span',null,name,' ',h('output',null,value,' ',unit)),
    h('input',{type:'range','aria-label':name,min,max,value,onChange:e=>onChange(Number(e.target.value))}));
}
function Track({voice, row, s, bank}){
  const v=voices[voice], mute=s.muted[voice];
  return h('div',{className:'track','data-muted':mute,style:{'--ink':Atlas.inks[voice]}},
    btn(v.name,{className:'mute','aria-label':(mute?'Включить ':'Заглушить ')+v.name,'aria-pressed':mute,onClick:()=>session.mute(voice)}),
    h('div',{className:'sequence'},row.map((cell,i)=>{
      const label=v.name+' · шаг '+(i+1);
      return btn(cell.on&&cell.chance!==100?cell.chance+'%':h('i',{'aria-hidden':true}),{
        key:i,className:'cell','data-half':Math.floor(i/8),'data-bank':bank,'data-current':s.step===i,'data-prob':cell.on&&cell.chance<100,
        'aria-label':label,'aria-pressed':cell.on,title:label+' · '+(cell.on?cell.chance+'%':'пауза'),onClick:()=>session.edit(voice,i)});
    })));
}
function Score({s}){
  const [bank,setBank]=useState(0);
  return h('section',{className:'score','aria-label':'Партитура'},
    h('div',{className:'score-tools'},
      h('div',{className:'scenes'},h('div',{className:'tool-label'},'Сцена'),h('div',{className:'choices'},patterns.map((p,i)=>
        btn(p.name,{key:p.name,className:'text-button','aria-pressed':s.scene===i,'data-pending':s.pending===i,onClick:()=>session.choose(i)})))),
      h(Slider,{name:'Темп',value:s.bpm,min:60,max:144,unit:'BPM',onChange:session.tempo}),
      h(Slider,{name:'Глубина',value:s.depth,min:0,max:100,unit:'%',onChange:session.depth})),
    h('div',{className:'score-field'},h(Field),h('div',{className:'veil'}),
      h('div',{className:'sheet'},h('div',{className:'ruler'},h('span',null,'Голос'),h('div',{className:'sequence'},
         range(16).map(i=>h('span',{key:i,'data-half':Math.floor(i/8),'data-bank':bank,'data-current':s.step===i},i+1)))),
        s.rows.map((row,i)=>h(Track,{key:i,voice:i,row,s,bank})))),
    h('div',{className:'score-bottom'},
      btn('Шанс шага',{id:'chance',className:'view','aria-pressed':s.chanceMode,onClick:session.chance}),
      h('span',{className:'mode-hint'},s.chanceMode?'Клик по шагу меняет вероятность.':'Клик по шагу меняет ритм.'),
      h('div',{className:'banks','aria-label':'Половина такта'},[0,1].map(i=>btn(i?'9–16':'1–8',{key:i,'aria-pressed':i===bank,onClick:()=>setBank(i)}))),
      h('output',{className:'beat'},s.pending!==null?'Далее · '+patterns[s.pending].name:s.playing?'Такт '+(1+s.bar)+' · '+String(s.step+1).padStart(2,'0')+'/16':'16 шагов')));
}
function formatPan(v){const n=Math.round(v*100);return Math.abs(n)<=2?'C 0%':(n<0?'L ':'R ')+Math.abs(n)+'%';}
function VoiceCard({s,i}){
 const v=voices[i],mute=s.muted[i];
 return h('section',{className:'voice-card','data-muted':mute,style:{'--ink':Atlas.inks[i]}},
  h('div',{className:'voice-card-head'},h('span',{className:'voice-card-title'},h('i',null),v.name),btn('M',{className:'mute-pill','aria-label':(mute?'Включить ':'Заглушить ')+v.name,'aria-pressed':mute,onClick:()=>session.mute(i)})),
  h('div',{className:'pan-row'},h('span',null,'L'),h('input',{type:'range',min:-100,max:100,value:Math.round(s.pans[i]*100),'aria-label':'Панорама '+v.name,onChange:e=>session.pan(i,Number(e.target.value)/100)}),h('span',null,'R')),
  h('div',{className:'pan-readout'},'Pan '+formatPan(s.pans[i])));
}
function Keyboard({s,score}){
 const n=s.last;
 const info=s.error||(n?nameFor(n)+' · '+Math.round(Atlas.midiHz(n.midi))+' Гц · '+n.level+'%':'4 тембра · 8 нот · A–K');
 return h('footer',{className:'console-grid'},h('div',{className:'voice-cards'},voices.map((v,i)=>h(VoiceCard,{key:v.id,i,s}))),
 h('div',{className:'master-panel'},h('div',{className:'master-top'},h('div',{className:'scenes','aria-label':'Сцены'},patterns.map((p,i)=>btn(p.name,{key:p.name,className:'scene-btn','aria-pressed':s.scene===i,'data-pending':s.pending===i,onClick:()=>session.choose(i)}))),
 h('label',{className:'depth-box'},'Глубина',h('input',{type:'range',min:0,max:100,value:s.depth,'aria-label':'Глубина на пульте',onChange:e=>session.depth(Number(e.target.value))}),h('span',null,s.depth+'%'))),
 h('div',{className:'master-bottom'},h('div',{className:'readout'},info,s.pending!==null?' · Далее: '+patterns[s.pending].name:''),h('div',{className:'keys',role:'group','aria-label':'Клавиши синтезатора'},s.patches.map((p,i)=>btn(keys[i],{key:i,className:'key','aria-label':nameFor(p)+', клавиша '+keys[i],'data-hit':s.lit.includes(i),title:nameFor(p),style:{'--tint':Atlas.inks[p.voice]+'24'},onClick:()=>session.playNote(p)}))))));
}
function App(){
  const s=useSyncExternalStore(session.subscribe,session.snapshot);
  const [score,setScore]=useState(false);
  useEffect(()=>{
    function key(e){
      if(e.altKey||e.ctrlKey||e.metaKey||e.repeat) return;
      const i=keys.indexOf(e.code.replace('Key',''));
      if(i>=0){e.preventDefault();session.playNote(session.snapshot().patches[i]);}
      if(e.code==='Space'&&!e.target.closest('button,input')){e.preventDefault();session.toggle();}
      if(e.code==='Escape')setScore(false);
    }
    document.addEventListener('keydown',key);return ()=>document.removeEventListener('keydown',key);
  },[]);
  return h('main',null,h(Masthead,{s,score,setScore}), score?h(Score,{s}):h(AtlasMap,{s}),h(Keyboard,{s,score}));
}
ReactDOM.createRoot(document.getElementById('root')).render(h(App));
