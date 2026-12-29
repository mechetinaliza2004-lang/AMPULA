const AmpulaScore = (() => {
  const voices = [
    { id: 'glass', name: 'Стекло', color: '#7137aa', pan: -.52, level: 71 },
    { id: 'box', name: 'Шкатулка', color: '#bc2b6d', pan: .38, level: 79 },
    { id: 'eel', name: 'Угорь', color: '#bd451d', pan: -.12, level: 74 },
    { id: 'drops', name: 'Капли', color: '#006e88', pan: .62, level: 61 }
  ];
  const patterns = [
    { name: 'Дрейф', rows: [[0,8],[2,6,10,14],[0,10],[4,12,15]] },
    { name: 'Течение', rows: [[0,6,10,14],[1,3,6,8,11,14],[0,5,8,13],[0,3,4,7,10,12,14]] },
    { name: 'Бездна', rows: [[0,12],[4,10,15],[0,6,10],[2,8,14]] }
  ];
  const notes=[57,60,62,64,67,69,72,74];

  const keys=['A','S','D','F','G','H','J','K'];
  const roots=[45,41,38,40];
  const melody=[[0,2,1,3,5,4,3,1],[1,3,5,4,7,6,4,2],[5,4,2,1,3,2,0,1]];
  function pitches(voice, step, bar, scene) {
    const root=roots[bar%4], third=bar%4===1||bar%4===3 ? 4 : 3;
    if(voice===0) return [root+12, root+12+third, root+19];
    if(voice===1) return [notes[melody[scene][(Math.floor(step/2)+bar)%8]]+12];
    if(voice===2) return [root-12+(step>=12?7:0)];
    return [step%4===0?44:66+((step+bar)%4)*3];
  }
  return {voices, patterns, notes, keys, pitches};
})();

const Atlas = (()=>{
  const midiHz = midi => 440 * 2 ** ((midi - 69) / 12);
  const pitchX = midi => Math.max(0, Math.min(1, (midi - 21) / 72));
  const names = ['До','До♯','Ре','Ми♭','Ми','Фа','Фа♯','Соль','Ля♭','Ля','Си♭','Си'];
  const noteName = midi => names[midi % 12] + (Math.floor(midi / 12) - 1);
  const patches = [
    {voice:2, midi:40, level:74}, {voice:2, midi:45, level:51},
    {voice:1, midi:52, level:40}, {voice:1, midi:60, level:67},
    {voice:0, midi:64, level:47}, {voice:3, midi:69, level:28},
    {voice:0, midi:76, level:56}, {voice:3, midi:81, level:19}
  ];
  const inks = AmpulaScore.voices.map(v=>v.color);
  const dyes = [[179,90,248],[252,72,172],[251,90,79],[51,212,237]];
  // Six octaves, including the lowest bass notes produced by pitches().
  function position(x,y) {
    const clamp=n=>Math.max(0,Math.min(1,n));
    return {midi:21+Math.round(72*clamp(x)),level:Math.round(100*(1-clamp(y)))};
  }
  return {midiHz,pitchX,noteName,patches,inks,dyes,position};
})();

