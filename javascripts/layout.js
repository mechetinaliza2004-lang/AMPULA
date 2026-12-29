// The musical anchor stays exact. Only the handle moves when labels collide.
function placeKeys(patches,width,height,design) {
  const anchors=patches.map(p=>({x:Atlas.pitchX(p.midi)*width,y:(100-p.level)*height/100}));
  const size=width<440?32:design==='B'?38:design==='C'?32:36;
  const full=width>860 && height>290 && design!=='C';
  const gap=4;
  const inside=(x,n)=>Math.max(size/2+gap,Math.min(n-size/2-gap,x));
  const result=[];
  // Place the least displaced labels first, keeping a clear margin around each.
  for(const a of anchors){
    const limit=inside;
    const test=(x,y)=>result.every(q=>Math.abs(x-q.x)>=size+gap || Math.abs(y-q.y)>=size+gap);
    let x=limit(a.x,width),y=limit(a.y,height),distance=Infinity;
    if(!test(x,y)){
      for(let j=size/2+gap;j<=height-size/2-gap;j+=4){
        for(let i=size/2+gap;i<=width-size/2-gap;i+=4){
          const cost=(a.x-i)**2+(a.y-j)**2;
          if(cost<distance && test(i,j)){x=i;y=j;distance=cost;}
        }
      }
    }
    result.push({x,y,ax:a.x,ay:a.y,size,side:0});
  }
  if(full) {
    // All label widths are bounded by CSS. Keep captions clear of every key and caption.
    const boxes=result.map(q=>[q.x-size/2,q.y-size/2,q.x+size/2,q.y+size/2]);
    for(const [i,p] of result.entries()) {
      const w=design==='B'?104:patches[i].voice===1?90:78, d=size/2+8;
      for(const side of (p.x>width*.74?[-1,1]:[1,-1])){
        const left=side>0?p.x+d:p.x-d-w;
        const b=[left,p.y-20,left+w,p.y+20];
        if(b[0]<4||b[1]<4||b[2]>width-4||b[3]>height-4) continue;
        if(boxes.some(z=>b[0]<z[2]+3&&b[2]+3>z[0]&&b[1]<z[3]+3&&b[3]+3>z[1]))continue;
        boxes.push(b);p.side=side;p.width=w;break;
      }
    }
  }
  return result;
}
