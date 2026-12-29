// The map samples the four post-effect audio buses as the notes decay.
function mountField(field) {
  const plot=field.parentElement, ctx=field.getContext('2d',{alpha:false});
  if(!ctx)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const paint=session.paint, dyes=Atlas.dyes;
  let frame=0, lastTime=0, phase=0, image, xSines, ySines;
// A low-resolution lattice of colour stops keeps the grain independent of the motion.
  const stops=[["fdebf5","fdecf5","fdf1f8","fef6fa","fefbfd","fffeff","ffffff","ffffff","ffffff","ffffff","ffffff","ffffff","ffffff","ffffff"],["fbd0e4","fac1dd","f9bddd","f8c9e5","f6ddf1","f6effa","fbfbfe","fefeff","ffffff","ffffff","ffffff","ffffff","feffff","fefeff"],["f7a7ca","f58abc","f48bc0","f29fd0","edb7e2","e8d1f1","e8e6fa","eef3fd","f2f9fe","f5fbfe","f4fbfe","f2fafe","f1f9fe","f1f9fe"],["f58ab0","f573a0","f279ac","ed86c1","e79bd6","dfb5e9","dacdf6","d9dffb","dbeafc","dcf0fc","dcf2fd","ddf3fc","dff3fc","e3f3fd"],["f693a8","f47790","f2799b","ee80b3","e78dcc","dda1e2","d4b8f3","ceccf9","cadaf9","c8e5fa","c7eafb","c9ecfb","cdedfb","d5effb"],["f8b4b5","f59091","f4848d","f387a5","f08cc0","e897d8","dca9ee","cfbcf7","c2cbf7","bad7f9","b5e0f9","b3e5fa","bae8fa","c6ebfb"],["fbd7ce","f8bbaa","f3a089","f19991","f497b0","f396cc","ee9ee6","e3acf5","cebff8","b5cdf8","a5d6f8","9eddf8","a0e2f8","b2e7f9"],["fcf3ed","f7e3d1","efcca7","e4b882","eab291","f1a7b8","f69fda","f4a2f0","e8aff5","c9c5f6","a2d3f5","8bd9f6","86dff6","9ee6f5"],["fefefe","fbfaf3","efefd7","dadfa6","c8d17b","d2c78a","eab9bb","f5aae3","f5a9f3","e2bdf3","b1d6eb","80e2e7","75e9e7","97efde"],["ffffff","ffffff","fafcf5","e6f7d8","beef9c","aae876","c0db85","e1c8b9","f1bbdf","e8c1e7","bbd8d9","7eecc6","74f6c0","a1f9ba"],["ffffff","ffffff","fefffe","f3fdf1","cafac1","93f67a","99f16e","b8e381","d9d5af","dcd4be","bbe5aa","95f58d","99f983","c2fa7b"],["ffffff","ffffff","ffffff","f8fef7","d3fccf","93f984","8bf86c","9df768","bcee78","caea81","bbf36b","bafa58","cafb53","e3fa50"],["ffffff","ffffff","ffffff","fafff9","dffdde","b1fba9","95f980","9bfa6e","adf865","bef760","cbfb53","dafc4a","e9fd43","f8fd3e"],["ffffff","ffffff","ffffff","fbfefa","ecfeeb","d4fcd1","b9fbb2","affb9d","b2fa85","c0fb68","dafc5e","effd53","f9fd46","fdfd41"],["ffffff","ffffff","ffffff","fdfefc","f4fef4","e8fde6","dcfdd9","d2fdcd","d0fcc6","d1fcb6","dcfc9b","f4fd88","fcfd69","fdfd5c"],["ffffff","ffffff","ffffff","fffffe","fbfefa","f5fef5","f2fef1","f1fef1","f2fef1","f3fef0","f3feeb","f8fedd","fefdb8","fdfd98"],["ffffff","ffffff","ffffff","ffffff","ffffff","fefffe","fefffe","ffffff","ffffff","ffffff","ffffff","fffffe","fffff6","feffe2"]], columns=stops[0].length, rows=stops.length, side=224;
  const colors=stops.map(row=>row.map(hex=>[0,2,4].map(k=>parseInt(hex.slice(k,k+2),16))));
  const lut=new Uint8ClampedArray(side*side*3);
  function cubic(a,b,c,d,t) {
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  }
  function four(index,limit) {
    return [-1,0,1,2].map(n=>Math.max(0,Math.min(limit-1,index+n)));
  }
  for(let y=0;y<side;y++){
    const gy=y/(side-1)*(rows-1), iy=Math.floor(gy), ys=four(iy,rows);
    for(let x=0;x<side;x++){
      const gx=x/(side-1)*(columns-1), ix=Math.floor(gx), xs=four(ix,columns);
      for(let c=0;c<3;c++){
        const samples=ys.map(j=>cubic(...xs.map(k=>colors[j][k][c]),gx-ix));
        lut[(y*side+x)*3+c]=cubic(...samples,gy-iy);
      }
    }
  }
  const decays=Array.from({length:769},(_,i)=>Math.exp(-i/96));
  function resize() {
    const rect=plot.getBoundingClientRect();
    field.width=Math.max(120,Math.min(400,Math.round(rect.width*.48)));
    field.height=Math.max(110,Math.min(236,Math.round(rect.height*.48)));
    image=ctx.createImageData(field.width,field.height);
    xSines=new Float32Array(field.width*2); ySines=new Float32Array(field.height*2);
  }
  function listen(dt) {
    for (const p of paint) {
      let target=0;
      if (p.analyser) {
        p.analyser.getFloatTimeDomainData(p.samples);
        let sum=0;
        for(const sample of p.samples) sum+=sample*sample;
        target=Math.min(1,Math.sqrt(sum/p.samples.length)*39);
      }
      p.power+=(target-p.power)*(1-Math.exp(-dt/(target > p.power ? .038 : .68)));
    }
  }
  function render(now,force=false) {
    frame=requestAnimationFrame(render);
    if (!force && now-lastTime<1000/(reduced.matches?15:30)) return;
    const dt=Math.min(.12,(now-lastTime)/1000);
    lastTime=now; listen(dt);
    if (!reduced.matches) phase+=dt*.43;
    const design=document.documentElement.dataset.design;
    const t=phase, w=field.width,h=field.height, pixels=image.data;
    const active=paint.map((p,i)=>({...p,i})).filter(p=>p.power>.012);
    const accent=active.map(p=>dyes[p.i].map((v,c)=>Math.max(0,Math.min(255,v+p.pitch*[24,-28,34][c]))));
    for(let x=0;x<w;x++){
      const u=x/(w-1);
      xSines[x]=Math.sin(7.5*u+t*1.1);xSines[w+x]=Math.sin(11*u-t*.89);
    }
    for(let y=0;y<h;y++){
      const v=y/(h-1);
      ySines[y]=Math.sin(7*v-t*.93);ySines[h+y]=Math.cos(10*v+t*.8);
    }
    for(let y=0;y<h;y++){
      const v=y/(h-1);
      for(let x=0;x<w;x++){
        const u=x/(w-1), dx=xSines[x], dy=ySines[y];
        let sx=u+.056*dy+.027*xSines[w+x]*ySines[h+y];
        let sy=v+.058*dx+.031*xSines[w+x]*dy;
        // Different crops of the original atlas; energy is always sampled at the actual note.
        if(design==='B'){sx=u*.82+.02+.08*dy;sy=.11+.65*v+.22*Math.sin(5.3*u-.55*t);}
        if(design==='C'){sx=.92-.85*u+.052*dy;sy=.15+.74*v+.105*dx;}
        if(design==='D'){sx=.17+.66*v+.06*dx;sy=.96-.9*u+.05*dy+.075*Math.cos(v*5-.8*t);}
        let red=0,green=0,blue=0,weight=0;
        for(let j=0;j<active.length;j++){
          const p=active[j], ax=u-p.x, ay=v-p.y;
          const radius=Math.min(768,Math.round(96*(ax*ax*16+ay*ay*14)));
          const strength=decays[radius]*p.power;
          sx-=strength*ax*.89; sy-=strength*ay*.89;
          const pigment=strength*1.1;
          weight+=pigment; red+=pigment*accent[j][0]; green+=pigment*accent[j][1]; blue+=pigment*accent[j][2];
        }
        sx=Math.max(0,Math.min(side-1.001,sx*(side-1))); sy=Math.max(0,Math.min(side-1.001,sy*(side-1)));
        const ix=sx|0, iy=sy|0, fx=sx-ix, fy=sy-iy;
        const k=(iy*side+ix)*3, bottom=k+3*side;
        const a=(1-fx)*(1-fy), b=fx*(1-fy), c=(1-fx)*fy, d=fx*fy;
        const ink=Math.min(.83,weight), mix=weight?ink/weight:0;
        const out=(y*w+x)*4;
        pixels[out]=(lut[k]*a+lut[k+3]*b+lut[bottom]*c+lut[bottom+3]*d)*(1-ink)+red*mix;
        pixels[out+1]=(lut[k+1]*a+lut[k+4]*b+lut[bottom+1]*c+lut[bottom+4]*d)*(1-ink)+green*mix;
        pixels[out+2]=(lut[k+2]*a+lut[k+5]*b+lut[bottom+2]*c+lut[bottom+5]*d)*(1-ink)+blue*mix;
        // Quiet the paper at rest, restore richer pigment as the signal rises.
        const chroma=(design==='A' ? .56 : design==='B' ? .48 : design==='C' ? .50 : .55)+.30*ink;
        const light=.22*pixels[out]+.65*pixels[out+1]+.13*pixels[out+2];
        const white=.34*light+.66*249;
        for(let channel=0;channel<3;channel++)pixels[out+channel]=pixels[out+channel]*chroma+white*(1-chroma);
        pixels[out+3]=255;
      }
    }
    ctx.putImageData(image,0,0);
  }

  // Paint immediately, even in a hidden or throttled embedded preview.
  const observer=new ResizeObserver(()=>{
    cancelAnimationFrame(frame);resize();render(performance.now(),true);
  });observer.observe(plot);
  function visibility() {
    cancelAnimationFrame(frame);
    if (!document.hidden) { lastTime=performance.now(); frame=requestAnimationFrame(render); }
  }
  document.addEventListener('visibilitychange',visibility);
  resize(); render(performance.now(),true);
  return () => { observer.disconnect(); cancelAnimationFrame(frame); document.removeEventListener('visibilitychange',visibility); };
}

