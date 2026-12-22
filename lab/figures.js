function newFigure(id){
  const c=el(id),w=c.clientWidth,h=c.clientHeight,pixel=Math.min(2.5,Math.max(1.4,devicePixelRatio||1));
  if(!w||!h)return null;
  c.width=Math.round(w*pixel);c.height=Math.round(h*pixel);
  const pen=c.getContext('2d');pen.setTransform(pixel,0,0,pixel,0,0);
  const base=pen.createRadialGradient(w*.45,h*.55,0,w*.45,h*.55,w*.72);
  base.addColorStop(0,'#101f30');base.addColorStop(1,'#040a11');pen.fillStyle=base;pen.fillRect(0,0,w,h);
  pen.fillStyle='#95bcde27';
  for(let y=12;y<h;y+=15)for(let x=9;x<w;x+=15)pen.fillRect(x,y,.9,.9);
  return {pen,w,h}
}
function strokePath(ctx,x1,y1,x2,y2,color,width=1){
  ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
}
let pointStyle='gauss',shotNo=2;
function drawBeam(){
  const box=newFigure('figOne');if(!box)return;
  const {pen:g,w,h}=box,T=Math.PI*2,d=+el('angle').value,t=d*T/360,ca=Math.cos(t),sa=Math.sin(t);
  const l=w*.236,r=w*.766,y=h*.545,rx=Math.min(w*.187,h*.353),ry=rx*.334,roll=-.385;
  const fx=Math.hypot(rx*ca,ry*sa),ar=fx/ry;
  const gauss=pointStyle==='gauss';
  el('angleVal').textContent=d+'°';
  el('angle').style.setProperty('--track',(100*d/90)+'%');
  el('aspect').textContent='轴比 '+(gauss?ar:1).toFixed(2)+' ∶ 1';
  el('kernelLabel').textContent=gauss?'屏幕上的投影':'固定半径圆点';
  el('angleClue').textContent=gauss?(d>=85?'沿着长轴看，两条短轴几乎一样长，投影就接近一个圆。再把角度调回去。':'长轴逐渐朝向镜头，屏幕上的椭圆会变圆。空间里的雾团并没有变小。'):'左侧视角在变，右侧的圆点一直等大。换回「高斯投影」，比较方向和边缘。';
  el('levelClue').textContent=gauss?'从中心向外走到 1σ、2σ 的位置，理想高斯权重分别约为中心的 61% 和 14%。多个柔和的边缘叠在一起，接缝就淡了。':'这个对照组在圆内权重相同，到了边界就降到零。这种硬边相互覆盖时，很容易留下可见的轮廓。';
  el('levelClue').previousElementSibling.textContent=gauss?'看两条虚线':'看圆的边界';
  function ovalGlow(x,y,a,b,kind){
    g.save();g.translate(x,y);g.rotate(roll);g.scale(a,b);
    const glow=g.createRadialGradient(0,0,0,0,0,1);
    for(let i=0;i<=32;i++){
      const dist=i/32,weight=Math.max(0,Math.exp(-4.5*dist*dist)-.009);
      glow.addColorStop(dist,kind==='gas'?'rgba(255,'+(166+82*weight)+','+(75+143*weight)+','+weight+')':'rgba(122,193,255,'+(weight*.64)+')')
    }
    g.fillStyle=glow;g.fillRect(-1,-1,2,2);g.restore();
  }
  const half=w/2;
  strokePath(g,half-10,y,half+10,y,'#91a8bdac',1.2);
  for(const s of [-1,1])strokePath(g,half+5,y+4*s,half+10,y,'#91a8bdac',1.2);
  ovalGlow(l,y,fx*1.36,ry*1.36,'mesh');
  g.save();g.translate(l,y);g.rotate(roll);
  const project=(u,v)=>{const x=rx*Math.sin(u),z=ry*Math.cos(u)*Math.sin(v);return [ca*x-sa*z,ry*Math.cos(u)*Math.cos(v),sa*x+ca*z]};
  for(const front of [false,true]){
    const draw=(fn,steps,weight)=>{
      g.beginPath();let last=null;
      for(let z=0;z<=steps;z++){
        const curr=fn(z/steps);
        if(last&&((last[2]+curr[2]>=0)===front)){g.moveTo(last[0],last[1]);g.lineTo(curr[0],curr[1])}
        last=curr
      }
      g.strokeStyle=front?'#b1dcfa9c':'#68a5ce44';g.lineWidth=weight;g.stroke();
    };
    for(let n=-5;n<=5;n++)draw(t=>project(n*T/24,t*T),72,.85);
    for(let n=0;n<12;n++)draw(t=>project((t-.5)*T/2,n*T/12),60,.7);
  }
  g.beginPath();g.ellipse(0,0,fx,ry,0,0,T);g.lineWidth=1.15;g.strokeStyle='#bce7ffdf';g.stroke();
  strokePath(g,0,0,rx*ca,0,'#ffd4a3',1.6);
  g.beginPath();g.arc(rx*ca,0,2.6,0,T);g.fillStyle='#f9d9a6';g.fill();
  g.beginPath();g.arc(0,0,2.1,0,T);g.fillStyle='white';g.fill();
  g.restore();
  if(gauss){
    ovalGlow(r,y,fx*1.19,ry*1.19,'gas');
    g.save();g.translate(r,y);g.rotate(roll);
    g.setLineDash([3.2,3]);g.lineWidth=.95;
    for(let i=1;i<=2;i++){
      g.beginPath();g.ellipse(0,0,fx*1.19*i/3,ry*1.19*i/3,0,0,T);
      g.strokeStyle=i===1?'#fff3d0d0':'#ffda90ad';g.stroke();
    }g.restore()
  }else{
    g.beginPath();g.arc(r,y,rx*.46,0,T);g.fillStyle='#f7c985';g.fill()
  }
  g.textAlign='center';g.font=(w<340?'10':'11')+'px Consolas, monospace';
  g.fillStyle='#8db4d2';g.fillText('3D   /   '+d+'°',l,h-14);
  g.fillStyle='#efcc98';g.fillText(gauss?'1σ  ·  2σ':'r = const',r,h-14)
}
function drawFieldMap(){
  const box=newFigure('figTwo');if(!box||!model)return;
  const {pen:g,w,h}=box,pts=model.grains;
  const tau=Math.PI*2,e=shotNo,step=Math.max(1,Math.floor(model.m/23600));
  const unit=e===2?Math.min(w*.21,h*.288):e===3?Math.min(w*.233,h*.28):e===1?Math.min(w*.265,h*.255):Math.min(w*.34,h*.39);
  g.save();g.translate(w*.5,h*(e===2?.535:.50));
  function halo(radius,opacity){
    const p=g.createRadialGradient(0,0,0,0,0,radius);
    p.addColorStop(0,'rgba(115,181,244,'+opacity+')');p.addColorStop(1,'#3e89df00');
    g.fillStyle=p;g.fillRect(-radius,-radius,radius*2,radius*2)
  }
  halo(unit*1.45,.18);
  if(e===0||e===1){
    g.setLineDash([3,5]);g.strokeStyle='#adedff59';g.lineWidth=.85;
    g.beginPath();g.arc(0,0,unit,0,tau);g.stroke();g.setLineDash([])
  }
  const palette=['#a0d6ff','#ffcd85','#e4f3ff','#5aafff'];
  g.globalCompositeOperation='lighter';
  let count=0;
  for(let i=0;i<pts.length;i+=16*step){
    const f=pts[i+6],v=pts[i+7],r=pts[i+12],q=pts[i+13],j=pts[i+14];
    let x=pts[i],y=pts[i+1],z=pts[i+2],col=0,a=.2,rad=.83;
    if(e<2){
      const rare=q**4,spread=e?1+.08+(.21+.70*rare)*(.36*j+.62*rare):1;
      x=x*spread+(e?.15*Math.sin(10*y)*z:0);y*=spread;z*=spread;
      col=(v>.84&&e)?1:z>.66?3:0;
      a=(z<0?.11:.38)*(.33+.76*f);rad=(e?.74:.91)+.54*v;
    }else if(e===2){
      const R=.065+1.887*q**.759,arm=Math.floor(r*lessonArms),start=arm*tau/lessonArms+.54;
      const soft=.09+.522*f**2.64;
      const angle=start+5.38-2.72*R+1.019+.19*Math.sin(6*R+start)+soft*j*1.45;
      const d=R+soft*.31*(v-.5),u=d*Math.cos(angle),h=d*Math.sin(angle);
      x=u-.214*h;y=.192*u+.598*h;z=.767*h+(v-.5)*(.153+.39*soft);
      a=.133+.37*v;rad=.64+1.05*f**4;col=arm===0?1:arm===2?2:0;
    }else{
      x=pts[i+8];y=pts[i+9];z=pts[i+10];
      col=x+y*.34>0?1:0;rad=1.22;a=pts[i+11]<2?.57:.35
    }
    const zoom=unit*7.8/(7.8-z);
    g.fillStyle=palette[col];g.globalAlpha=a;
    g.fillRect(x*zoom-rad*.5,-y*zoom-rad*.5,rad,rad);count++
  }
  g.restore();el('sampleKey').textContent=count.toLocaleString('zh-CN')+' 个采样点 · 坐标示意'
}
