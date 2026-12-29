const {createElement:h, useEffect, useRef, useState, useLayoutEffect, useSyncExternalStore}=React;
const {voices,patterns,keys}=AmpulaScore;
const range=n=>Array.from({length:n},(_,i)=>i);
const btn=(label,props)=>h('button',{type:'button',...props},label);
const nameFor=p=>voices[p.voice].name+', '+Atlas.noteName(p.midi);
const design=document.documentElement.dataset.design;
const pad=n=>String(n).padStart(2,'0');
const tint=v=>({'--ink':Atlas.inks[v]});
function Icon({name}) {
  const paths={
    map:'M2 5h16M2 15h16M5 2v16M15 2v16M10 8a2 2 0 1 0 .01 4A2 2 0 0 0 10 8Z',
    score:'M3 6h2v8H3z M9 3h2v8H9z M15 9h2v8h-2z',
    undo:'M3 3v5h5 M3 8a7 7 0 1 1 .8 6',
    play:'M5 3.5 16.5 10 5 16.5Z',stop:'M4 4h12v12H4Z',
    sound:'M3 8h3l5-4v12l-5-4H3Z M14 7q3 3 0 6 M16.5 4.5q5 5.5 0 11',
    mute:'M3 8h3l5-4v12l-5-4H3Z M14 8l4 4m0-4-4 4',
    back:'M5 5l10 10M5 15 15 5',
    hand:'M9 10V4a1.5 1.5 0 1 0-3 0v9L4 11q-3-1-2 2l4 5h9l2-5V9q0-2-2-1l-1 1V7q-1-2-3 0L9 8'
  };
  return h('svg',{viewBox:'0 0 20 20',className:'icon','aria-hidden':true},
    h('path',{d:paths[name],fill:['play','stop'].includes(name)?'currentColor':'none',stroke:'currentColor',strokeWidth:1.45,strokeLinejoin:'round',strokeLinecap:'round'}));
}
function Slider({name,value,min,max,label,action}){
  return h('input',{type:'range',min,max,value,'aria-label':name,'aria-valuetext':label,
    onChange:e=>action(Number(e.target.value))});
}
function Masthead({s,score,setScore,help}) {
  return h('header',null,
    h('div',{className:'brand'},h('h1',null,h('img',{src:'images/logo.svg',alt:'Ампула',width:1227,height:154,
      onError:e=>{e.currentTarget.onerror=null;if(!e.currentTarget.src.startsWith('data:'))e.currentTarget.src=logoFallback;}})),h('span',null,'Атлас звука')),
    h('nav',{'aria-label':'Режим просмотра'},['Карта','Партитура'].map((v,i)=>btn(
      [h(Icon,{key:'i',name:i?'score':'map'}),h('span',{key:'n'},v)],
      {key:v,className:'mode','aria-pressed':score===!!i,onClick:()=>setScore(!!i)}))),
    h('div',{className:'transport'},
      btn('?',{className:'info',title:'Как играть','aria-label':'Как играть',onClick:()=>help.current.showModal()}),
      h('label',{className:'tempo'},h('span',null,s.bpm,' BPM'),h(Slider,{name:'Темп',value:s.bpm,label:s.bpm+' BPM',min:60,max:144,action:session.tempo})),
      btn([h(Icon,{key:'i',name:s.playing?'stop':'play'}),h('span',{key:'t'},s.playing?'Стоп':'Пуск')],
      {id:'transport','aria-pressed':s.playing,title:(s.playing?'Остановить':'Запустить')+' «'+patterns[s.scene].name+'»',onClick:session.toggle})));
}
function Field(){
  const ref=useRef(null);useLayoutEffect(()=>mountField(ref.current),[]);
  return h('div',{className:'field','aria-hidden':true},h('canvas',{ref}),h('div',{className:'paper'}));
}
function Points({s}){
  const drag=useRef(null),root=useRef(null);
  const [dimensions,setSize]=useState([0,0]);
  useLayoutEffect(()=>{
    const node=root.current;
    const measure=()=>setSize([node.clientWidth,node.clientHeight]);
    const ro=new ResizeObserver(measure);ro.observe(node);measure();return ()=>ro.disconnect();
  },[]);
  const [w,y]=dimensions;
  const places=React.useMemo(()=>w&&y?placeKeys(s.patches,w,y,design):[],[w,y,s.patches,design]);
  function start(e,i) {
    if(e.button!==0||drag.current)return;
    const b=e.currentTarget;
    if(b.hasPointerCapture && window.PointerEvent && e.isTrusted)b.setPointerCapture(e.pointerId);
    const p=s.patches[i];
    drag.current={id:e.pointerId,i,x:e.clientX,y:e.clientY,moved:false,p};
    session.playNote(p,i);
  }
  function move(e,i){
    const d=drag.current;
    if(!d||d.i!==i||d.id!==e.pointerId)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(!d.moved&&Math.hypot(dx,dy)<3)return;
    d.moved=true;
    const r=root.current.getBoundingClientRect();
    const p=Atlas.position(Atlas.pitchX(d.p.midi)+dx/r.width,1-d.p.level/100+dy/r.height);
    session.movePatch(i,p.midi,p.level);
  }
  function end(e,play){
    const d=drag.current;
    if(!d||d.id!==e.pointerId)return;
    drag.current=null;
    if(play&&d.moved)session.playNote(session.snapshot().patches[d.i],d.i);
  }
  return h('div',{className:'points',ref:root},
    h('svg',{className:'leaders','aria-hidden':true},places.map((q,i)=>
      Math.hypot(q.x-q.ax,q.y-q.ay)>q.size/2 && h('g',{key:i,style:tint(s.patches[i].voice)},
        h('line',{x1:q.ax,y1:q.ay,x2:q.x,y2:q.y,stroke:'var(--ink)',strokeWidth:1}),
        h('circle',{cx:q.ax,cy:q.ay,r:3,fill:'var(--ink)'})))),
    places.map((q,i)=>{
      const p=s.patches[i],caption=nameFor(p)+' · '+Atlas.midiHz(p.midi).toFixed(1)+' Гц · '+p.level+'%';
      return btn([h('kbd',{key:'k'},keys[i]),
        q.side!==0&&h('span',{key:'n',className:'name','data-side':q.side,style:{width:q.width}},voices[p.voice].name,h('small',null,Atlas.noteName(p.midi)))],
        {key:i,className:'pin',style:{left:q.x,top:q.y,width:q.size,height:q.size,...tint(p.voice)},
        'data-hit':s.lit.includes(i),'data-muted':s.muted[p.voice],'aria-label':keys[i]+', '+caption,title:caption,
        onPointerDown:e=>start(e,i),onPointerMove:e=>move(e,i),onPointerUp:e=>end(e,true),
        onPointerCancel:e=>end(e,false),onLostPointerCapture:e=>end(e,false),
        onKeyDown:e=>{
          const k=e.key;if(!k.startsWith('Arrow'))return;
          e.preventDefault();const p=session.snapshot().patches[i];
          session.movePatch(i,Math.max(21,Math.min(93,p.midi+(k==='ArrowRight')-(k==='ArrowLeft'))),
            Math.max(0,Math.min(100,p.level+(k==='ArrowUp')-(k==='ArrowDown'))));
        },onClick:e=>{if(e.detail===0)session.playNote(p,i);}});
    }));
}
function LiveMarks({s}){
  return h('div',{className:'live','aria-hidden':true},s.live.map(n=>h('i',{key:s.step+'-'+n.voice,
    style:{left:Atlas.pitchX(n.midi)*100+'%',top:100-n.level+'%',...tint(n.voice)}})));
}
function AtlasMap({s}){
  function freeNote(e){
    if(e.target.closest('button'))return;
    const r=e.currentTarget.getBoundingClientRect();
    session.playNote({voice:s.selected,...Atlas.position((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)});
  }
  return h('div',{className:'atlas','aria-label':'Карта высоты и громкости'},
    h('div',{className:'yaxis'},range(6).map(i=>h('span',{key:i,style:{top:i*20+'%'}},100-i*20))),
    h('div',{className:'plot',onClick:freeNote},h(Field),h('div',{className:'grid','aria-hidden':true},
      range(11).map(i=>h('i',{key:'v'+i,className:'v',style:{left:(i+1)/12*100+'%'}})),
      range(9).map(i=>h('i',{key:'h'+i,className:'h',style:{top:(i+1)*10+'%'}}))),
      h(LiveMarks,{s}),h(Points,{s})),
    h('div',{className:'xaxis'},['27,5',55,110,220,440,880,1760].map((n,i)=>h('span',{key:i,style:{left:i/6*100+'%'}},n))));
}
function Track({voice,row,s,bank}){
  const v=voices[voice],mute=s.muted[voice];
  return h('div',{className:'track','data-muted':mute,style:tint(voice)},
    h('span',{className:'trackname'},h('i'),v.name),
    h('div',{className:'sequence'},row.map((cell,i)=>{
      const label=v.name+' · шаг '+(i+1)+' · '+(cell.on?cell.chance+'%':'пауза');
      return btn(cell.on&&cell.chance!==100?h('span',null,cell.chance,h('small',null,'%')):h('i',{'aria-hidden':true}),{
        key:i,className:'cell','data-away':Math.floor(i/8)!==bank,'data-current':s.step===i,
        'aria-label':label,'aria-pressed':cell.on,title:label,onClick:()=>session.edit(voice,i)});
    })));
}
function Score({s,bank}){
  return h('section',{className:'score','aria-label':'Партитура'},h(Field),
    h('div',{className:'sheet'},h('div',{className:'ruler'},h('span',null,'Шаг'),h('div',{className:'sequence'},
      range(16).map(i=>h('span',{key:i,'data-away':Math.floor(i/8)!==bank,'data-current':s.step===i},pad(i+1))))),
      s.rows.map((row,i)=>h(Track,{key:i,voice:i,row,s,bank}))));
}
function Keyboard({s}) {
  const n=s.mapNote;
  return h('div',{className:'keyboard'},
    h('div',{className:'keys',role:'group','aria-label':'Клавиши синтезатора'},
      s.patches.map((p,i)=>btn(keys[i],{key:i,className:'key','aria-label':nameFor(p)+', клавиша '+keys[i],
        'data-hit':s.lit.includes(i),'data-muted':s.muted[p.voice],title:nameFor(p),style:tint(p.voice),onClick:()=>session.playNote(p,i)}))),
    h('output',{className:'reading'},n?
      [h('b',{key:0,style:tint(n.voice)},(n.index!==null?keys[n.index]+'  ':'')+voices[n.voice].name),
      h('span',{key:1},Atlas.noteName(n.midi)+' · '+Number(Atlas.midiHz(n.midi).toFixed(1)).toLocaleString('ru-RU')+' Гц · '+n.level+'%'+(s.muted[n.voice]?' · выкл.':''))]:
      'Играйте клавишами A–K'));
}
function Stage({s,score}){
  const [bank,setBank]=useState(0);
  return h('section',{className:'stage'},
    h('div',{className:'tools'},score?h(React.Fragment,null,
      h('div',{className:'edit'},btn('Шанс шага',{id:'chance','aria-pressed':s.chanceMode,onClick:session.chance}),
        h('span',null,s.chanceMode?'Клик меняет вероятность звучания':'Нажмите на шаг, чтобы изменить ритм')),
      h('div',{className:'banks'},[0,1].map(i=>btn(i?'9–16':'1–8',{key:i,'aria-pressed':i===bank,onClick:()=>setBank(i)}))),
      h('span',{className:'axes score-label'},'4 голоса × 16 шагов')):
      h(React.Fragment,null,
        h('div',{className:'hint'},h(Icon,{name:'hand'}),h('span',null,'Нажмите или перетащите точку')),
        h('span',{className:'axes'},h('span',null,'↑ Громкость, %'),h('em'),h('span',null,'Частота, Гц →')),
        btn([h(Icon,{key:'a',name:'undo'}),h('span',{key:'b'},'Сбросить')],{className:'reset',onClick:session.resetPatches,'aria-label':'Сбросить точки'}))),
    score?h(Score,{s,bank}):h(AtlasMap,{s}),
    h('div',{className:'strip'},h(Keyboard,{s}),
      h('div',{className:'counter'},h('span',null,'Такт ',pad(s.bar+1)),h('span',null,'Шаг ',s.step<0?'––':pad(s.step+1),' / 16'))));
}
function Pulse({s}){
  return h('div',{className:'pulse','aria-hidden':true},s.rows.map((r,v)=>h('div',{key:v,style:tint(v)},
    r.map((c,i)=>h('i',{key:i,'data-on':c.on&&!s.muted[v],'data-current':s.step===i,style:{opacity:c.on?.32+.68*c.chance/100:1}})))));
}
function Scenes({s}){
  return h('section',{className:'scenes','aria-label':'Сцены'},
    h('div',{className:'scene-title'},h('span',null,'Сцены · вручную'),h(Pulse,{s})),
    h('div',{className:'scene-list'},patterns.map((p,i)=>btn([h('small',{key:'n'},pad(i+1)),h('span',{key:'t'},p.name)],
      {key:i,'aria-pressed':s.scene===i,'data-pending':s.pending===i,onClick:()=>session.choose(i)}))),
    h('div',{className:'rules',role:'status'},
      s.pending!==null?h('strong',null,'Со следующего такта — '+patterns[s.pending].name):
      s.playing?'Смена со следующего такта. Точки остаются.':'Меняются ритм, мелодия и цвет. Точки остаются.'));
}
function formatPan(v){const n=Math.round(v*100);return n===0?'C':(n<0?'L ':'R ')+Math.abs(n)+'%';}
function VoiceCard({s,i}){
  const v=voices[i],mute=s.muted[i];
  const title=(mute?'Включить ':'Заглушить ')+v.name;
  return h('section',{className:'voice','data-muted':mute,style:tint(i)},
    h('div',{className:'voice-head'},
      btn([h('i',{key:0}),h('span',{key:1},v.name)],{className:'select','aria-pressed':s.selected===i,onClick:()=>session.select(i),title:'Играть тембром «'+v.name+'» на свободном поле'}),
      btn(h(Icon,{name:mute?'mute':'sound'}),{className:'mute','aria-label':title,title,'aria-pressed':mute,onClick:()=>session.mute(i)})),
    h('div',{className:'pan'},h(Slider,{name:'Панорама '+v.name,min:-100,max:100,value:Math.round(s.pans[i]*100),label:formatPan(s.pans[i]),action:n=>session.pan(i,n/100)}),
      h('span',null,formatPan(s.pans[i]))));
}
function Mixer({s}){
  return h('section',{className:'mixer','aria-label':'Микшер'},
    voices.map((v,i)=>h(VoiceCard,{s,i,key:v.id})),
    h('label',{className:'voice depth'},h('span',{className:'voice-head'},'Глубина',h('small',null,'FX')),
      h('span',{className:'pan'},h(Slider,{name:'Глубина эффекта',min:0,max:100,value:s.depth,label:s.depth+'%',action:session.depth}),h('span',null,s.depth+'%'))));
}
function Guide({node}){
  return h('dialog',{ref:node,'aria-label':'Как играть'},
    h('div',null,h('h2',null,'Как играть'),btn(h(Icon,{name:'back'}),{onClick:()=>node.current.close(),'aria-label':'Закрыть'})),
    h('p',null,'Выберите тембр в микшере и коснитесь поля. Вправо — выше нота, вверх — громче. Точки можно перетаскивать или сдвигать стрелками после выбора клавишей Tab.'),
    h('p',null,'Нажмите «Пуск». Цвет усиливается со звуком каждого голоса. Кольца показывают вступления партий, а миниатюра у сцен — их ритм.'),
    h('p',null,'Сцены выбираете вы. При остановке они меняются сразу, во время игры — с нового такта. Меняются ритм, мелодия и отклик цвета. Точки ручной игры остаются на месте.'),
    h('p',null,'В партитуре включайте и убирайте шаги на ходу. В режиме «Шанс шага» повторное нажатие меняет вероятность от 100 до 25% и обратно.'),
    h('p',null,'Динамик отключает голос. Слайдер под ним задаёт панораму, глубина FX меняет фильтр и эхо. A–K играют ноты, пробел запускает или останавливает сет, Esc возвращает карту.'));
}
function App(){
  const s=useSyncExternalStore(session.subscribe,session.snapshot);
  const [score,setScore]=useState(false),help=useRef(null);
  useEffect(()=>{
    function key(e){
      if(help.current.open||e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target.closest?.('textarea,select,[contenteditable=true]'))return;
      const i=keys.indexOf(e.code.replace('Key',''));
      if(i>=0){e.preventDefault();session.playNote(session.snapshot().patches[i],i);}
      if(e.code==='Space'&&!e.target.closest?.('button:focus-visible,input:focus-visible')){e.preventDefault();session.toggle();}
      if(e.code==='Escape')setScore(false);
    }
    document.addEventListener('keydown',key);return ()=>document.removeEventListener('keydown',key);
  },[]);
  return h('main',{'data-view':score?'score':'map'},h(Masthead,{s,score,setScore,help}),h(Stage,{s,score}),h(Mixer,{s}),h(Scenes,{s}),
    h(Guide,{node:help}),s.error&&h('div',{className:'error',role:'alert'},s.error));
}
const logoFallback='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjI3IDE1NCIgZmlsbD0iIzAwMCI+PHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgwKSIgZD0iTTAgMTU0IDY2IDBIMTI2TDE5MyAxNTRIMTM2TDEyNyAxMjlINjRMNTUgMTU0Wk03NyA5NEgxMTRMOTUgNDVaIi8+PHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgyMDUpIiBkPSJNMCAxNTRWMEg2NkwxMDkgODIgMTUxIDBIMjE3VjE1NEgxNjVWNzZMMTI4IDE0Nkg5MEw1MiA3NlYxNTRaIi8+PHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSg0MzcpIiBkPSJNMCAxNTRWMEgxNzZWMTU0SDEyM1Y0MEg1M1YxNTRaIi8+PHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSg2MjUpIiBkPSJNMCAwSDYwTDEwMiA3MCAxMzggMEgxOTVMMTI5IDExN1ExMTEgMTU0IDcwIDE1NEgyNlYxMTRINTVRNjggMTE0IDczIDEwN1oiLz48cGF0aCBmaWxsLXJ1bGU9ImV2ZW5vZGQiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDgxOCkiIGQ9Ik0wIDE1NFYxMTRIMTBRMjEgMTE0IDI2IDk4TDU2IDBIMTU5TDIwNyAxNTRIMTUwTDExOCAzOUg5Nkw3MiAxMTlRNjEgMTU0IDI2IDE1NFoiLz48cGF0aCBmaWxsLXJ1bGU9ImV2ZW5vZGQiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDEwMzQpIiBkPSJNMCAxNTQgNjYgMEgxMjZMMTkzIDE1NEgxMzZMMTI3IDEyOUg2NEw1NSAxNTRaTTc3IDk0SDExNEw5NSA0NVoiLz48L3N2Zz4K';
ReactDOM.createRoot(document.getElementById('root')).render(h(App));
