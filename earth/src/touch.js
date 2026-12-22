const body=document.body,reduce=matchMedia('(prefers-reduced-motion:reduce)'),coarse=matchMedia('(pointer:coarse)');
let stage=$('view'),renderer,model,gpu;
const state={time:0,spin:0,playing:!reduce.matches,yaw:0,tilt:0,z:1,want:1,mode:'earth',separate:0,form:0,fold:0,amount:0,loupe:0,anchor:[.5,.5],pin:true};
let scaleHint=1,scaleMax=1;
const cursor={x:.5,y:.5,goalX:.5,goalY:.5,energy:0,target:0,drop:0};
function touchField(x,y,boost=false){
 if(reduce.matches)return;
 if(!cursor.target&&cursor.energy<.06){cursor.x=x/innerWidth;cursor.y=y/innerHeight}
 cursor.goalX=x/innerWidth;cursor.goalY=y/innerHeight;cursor.target=boost?1:.77;
 cursor.drop=performance.now()+620;
 fire()
}
let fit={stack:false};
function frameBounds(){
 const w=innerWidth,h=innerHeight,stack=getComputedStyle(body).getPropertyValue('--stack').trim()==='1';
 const wide=w/h>=1.1&&h<=650;
 const title=document.querySelector('.identity').getBoundingClientRect();
 const topBar=document.querySelector('header').getBoundingClientRect();
 const dock=document.querySelector('.dock').getBoundingClientRect();
 const top=max(title.bottom*(stack?1:0),topBar.bottom)+min(h*.031,27);
 const low=dock.top-(stack?(h<516?13:h<=700?53:w/h>.666?90:104):15);
 const y=stack?(top+low)*.5:h*.477;
 const eye=stack?max(20,min(w*.222,(low-top)*.336)):min(w*.206,h*(wide?.228:.254));
 const logo=stack?min(eye*.878,max(33,(dock.top-top-93)*.32)):eye*.751;
 const markY=stack?max(top+logo*1.44+2,y-min(h*.03,24)):y-.064*h;
 const infoY=min(dock.top-68,markY+logo*1.431+max(14,h*.034));
 body.style.setProperty('--inscription',infoY+'px');
 $('poster').style.setProperty('--previewR',eye+'px');$('poster').style.setProperty('--previewY',y+'px');
 fit={stack,wide,y,eye,logo,markY,open:min(w*.306,h*(stack?.187:wide?.215:.255)),h}
}
function surfaceSize(){
 frameBounds();
 const w=innerWidth,h=innerHeight,d=devicePixelRatio||1;
 const soft=!renderer.webgl;
 const cap=soft?1080000:compact?2160000:4780000;
 scaleMax=min(soft?1.1:max(1.15,d),sqrt(cap/(w*h)),6370/max(w,h));
 const k=scaleMax*scaleHint;
 renderer.size(max(1,round(w*k)),max(1,round(h*k)));
 $('profile').textContent=(soft?'软件绘制':'WebGL 2')+' · '+renderer.width+' × '+renderer.height;
}
function pose(){
 const w=renderer.width,h=renderer.height,k=w/innerWidth;
 const {time:t,spin,yaw,tilt,z,separate:s,form:m,anchor:a,loupe:v}=state;
 const eye=fit.eye*k,open=fit.open*k;
 const soft=!renderer.webgl;
 let unit=lerp(eye,open,smooth(soft?.30:0,.68,s));
 unit=lerp(unit,fit.logo*k,smooth(soft?.29:.20,.97,m))*z;
 unit*=1.-(fit.stack?.167:0.)*sq(sin(PI*m))*(soft?smooth(.28,.48,m):1);
 const adjust=smooth(1.05,1.44,z);
 const base=lerp(fit.y/fit.h,.476,adjust);
 const y=lerp(base,fit.markY/fit.h,smooth(soft?.29:.26,.97,m));
 const center=[w*.5,h*(1.-y+smooth(soft?.30:0,.55,s)*(fit.stack?.016:.030))];
 const drift=[sin(yaw)*.45+sin(spin)*.57,tilt*.46];
 const world=rot(.383+tilt,-1.79+spin+yaw,-.155);
 const wing=rot(tilt*.17+.026*sin(t*.42),.15*sin(yaw)+.048*sin(t*.26),.018*sin(t*.247));
 const emblem=renderer.webgl?rot(tilt+.055*sin(t*.31),yaw+.145*sin(t*.33),.0):rot(tilt,yaw,0);
 const sun=[-.91,.351,.064],l=hypot(...sun);
 const show=1.-smooth(1.04,1.48,z);
 const lens=[a[0]*w,(1-a[1])*h,min(w*.299,h*.204,217*k)*(.45+.55*v),v];
 return {pointer:[cursor.x*w,(1-cursor.y)*h,cursor.energy,lensActive?0:1],active:!!(home||transition||settle||fingers.size||state.playing&&m>.001&&m<.9999||abs(vx)+abs(vy)>.01||abs(state.want-state.z)>.0005),unit,center,world,wing,emblem,sun:sun.map(q=>q/l),drift,time:t,shift:((.000092*t)%1),reveal:[s,m,state.fold,show],lens};
}
let timePrev=0,dirty=true,awake=0,counter=0,blocked=false;
const compact=coarse.matches&&min(screen.width,screen.height)<=1060;
const modes=[...document.querySelectorAll('[data-select]')];
let transition=null,home=null,lensActive=false,locked=false,settle=null;
let vx=0,vy=0,quiet=0,rest=0,tapping=false,holdTimeout=0,holdGesture=null,probeStart=0,hideAfter=0;
const fingers=new Map();
let lastTap=0,lastTapX=0,lastTapY=0,pinch=0,moveTime=0;
let meterStart=0,meterFrames=0,lastFPS=0,delays=[],lastDraw=0;
const fire=()=>{dirty=true;if(!awake&&!blocked&&!document.hidden)awake=requestAnimationFrame(tick)};
function icon(b,shape,label,key){
 b.setAttribute('aria-label',label);
 b.title=label+'（'+key+'）';
 b.querySelector('use').setAttribute('href','#i-'+shape);
}
function playStatus(){
 const label=state.playing?'暂停循环':'继续循环';
 body.dataset.driver=state.playing?'auto':reel.manual?'manual':'pause';
 icon($('play'),state.playing?'pause':'play',label,'空格');
 $('playText').textContent=label
}
function pinFPS(v){
 state.pin=v;$('monitor').hidden=!v;
 $('pin').setAttribute('aria-pressed',String(v));$('pin').textContent=v?'隐藏帧率':'显示帧率';
}
function displayFPS(x){
 const label=x?x.toFixed(0):'静止';
 $('rate').textContent=label;
 $('units').textContent=x?' FPS':'';
 $('monitor').textContent=(x?label:'0')+' FPS';
}
function count(ms,more){
 if(!meterStart)meterStart=ms;
 if(lastDraw&&ms>lastDraw){
  meterFrames++;
  if(delays.length<512)delays.push(ms-lastDraw);
 }
 lastDraw=ms;
 if(ms-meterStart>=978&&meterFrames){
   lastFPS=meterFrames*1000/(ms-meterStart);
   displayFPS(lastFPS);
   let slow=0,fast=0,hz=0;
   for(const dt of delays){if(dt>21)slow++;if(dt<9.3)fast++;if(dt>10)hz++}
   // Keep a 60 or 90 Hz display at native quality. Scale only under sustained
   // pressure, never on a single delayed browser callback or a hidden tab.
   if(renderer.webgl&&!transition&&!fingers.size&&!home&&state.playing){
     if(slow>delays.length*.38||fast>delays.length*.21&&hz>delays.length*.33){
       quiet=0;rest++;
     }else{rest=0;quiet+=slow<2&&fast>delays.length*.92?1:0}
     if(rest>=3&&scaleHint>.715){scaleHint=max(.71,scaleHint*.85);rest=0;surfaceSize()}
     if(quiet>=14&&scaleHint<.999){scaleHint=min(1,scaleHint*1.075);quiet=0;surfaceSize()}
   }
   meterStart=ms;meterFrames=0;delays.length=0;
 }
 if(!more){meterStart=0;meterFrames=0;lastDraw=0;delays.length=0;displayFPS(0)}
}
function play(v){
 if(v===state.playing)return;
 if(v){startFromHere();return}
 state.playing=false;vx=vy=0;timePrev=0;
 playStatus();displayScene(reel.tag||category(state),true);fire()
}
function hideLens(){
 clearTimeout(holdTimeout);holdGesture=null;
 locked=false;lensActive=false;
 body.classList.remove('probing');$('probe').querySelector('span').textContent='按住看高斯点';
 fire();
}
function focusAt(x,y){
 const f=pose(),u=f.unit;
 let X=x*renderer.width/innerWidth-f.center[0],Y=(1-y/innerHeight)*renderer.height-f.center[1];
 let r=hypot(X,Y)/u;
 if(r>.85){X*=.85/r;Y*=.85/r}
 state.anchor=[(f.center[0]+X)/renderer.width,1-(f.center[1]+Y)/renderer.height];
}
function showLens(x,y,lock=false){
 freezeForInput();
 if(state.mode!=='earth')return;
 if(state.form>.018||state.separate>.018){
   state.form=state.separate=state.fold=state.amount=0;
   transition=settle=null;cue(0)
 }
 clearTimeout(holdTimeout);
 vx=vy=0;holdGesture=null;
 if(x==null){
   const f=pose();
   x=innerWidth*.5-f.unit*.115*innerWidth/renderer.width;
   y=(1-(f.center[1]+f.unit*.21)/renderer.height)*innerHeight;
 }
 focusAt(x,y);lensActive=true;locked=lock;
 $('probe').querySelector('span').textContent=lock?'收起放大镜':'按住看高斯点';
 body.classList.add('probing');fire();
}
function setScene(next,resetZoom=true){
 if(!['earth','grains','spiral','logo'].includes(next))return;
 freezeForInput();
 const s=state,old=s.mode;
 hideLens();s.loupe=0;vx=vy=0;home=null;settle=null;
 if(resetZoom)s.want=1;
 const a=next==='earth'?0:next==='grains'?.20:next==='spiral'?.745:1;
 const point=shapeAt(a);
 s.amount=a;cue(positionForAmount(a));
 displayScene(next,true);
 const oldYaw=atan2(sin(s.yaw),cos(s.yaw));
 const straight=old==='logo'||next==='logo'||next==='spiral'||s.form>.003||next==='earth';
 const distance=abs(s.separate-point.cloud)+abs(s.form-point.seal);
 transition={elapsed:0,span:reduce.matches?0:cut(.422+distance*.345,.48,1.08),
   a:s.separate,b:point.cloud,m:s.form,n:point.seal,
   back:s.fold,ret:next==='earth'&&s.form>.875,
   y:oldYaw,l:s.tilt,straight,old,next};
 if(straight)s.yaw=oldYaw;
 fire()
}
function announce(){
 const touch=coarse.matches;
 $('manual').textContent=state.playing?(touch?'拖动接管　双指缩放':'拖动接管　滚轮缩放'):
   touch?'拖动旋转　双指缩放':(state.mode==='grains'?(reel.tag==='spiral'?'拖动星系　滚轮缩放':'划过拨开　拖动旋转'):'拖动旋转　滚轮缩放');
}
function goHome(all){
 freezeForInput();
 const s=state;vx=vy=0;hideLens();
 if(all)setScene('earth');
 s.want=1;s.yaw=atan2(sin(s.yaw),cos(s.yaw));
 if(all)s.spin=atan2(sin(s.spin),cos(s.spin));
 home={yaw:s.yaw,tilt:s.tilt,spin:all?s.spin:0,elapsed:0,all};
 if(transition)transition.straight=false;
 fire();
}
function mixTargets(amount){return shapeAt(amount)}
function updateRange(read=true){
 const v=+$('amount').value;
 if(read)state.amount=v/100;
 $('track').style.setProperty('--progress',v+'%');
 const msg=v<5?'高斯点紧密重叠，连成一片山海。':v<15?'拉开一点距离，海岸线还看得见。':
   v<34?'每一粒都是中心浓、边缘淡的半透明椭球。':v<50?'划过点群，看看近处和远处的点怎样分开。':
   v<64?'同一组高斯点，正在离开球面。':v<85?'转动星系，从侧面看高斯点的厚度。':
   v<98?'点群在重排，向右的三角逐渐显现。':'组成山海的高斯点，聚成了「AI眼界」。';
 $('amount').setAttribute('aria-valuetext',v+'%　'+msg);
 $('spacetext').textContent=msg;
}
function tick(ms){
 awake=0;if(!renderer||document.hidden||blocked)return;
 // Only bound the physics step. The visible playback clock must retain
 // elapsed time even when a software-drawn frame took longer than 75 ms.
 const elapsed=timePrev?max(0,(ms-timePrev)*.001):0;
 const dt=min(elapsed,.075);
 timePrev=ms;let more=false,s=state;
 if(cursor.drop<ms||lensActive)cursor.target=0;
 if(cursor.target>0||cursor.energy>.001){
   const k=1-exp(-dt*24);
   cursor.x=lerp(cursor.x,cursor.goalX,k);
   cursor.y=lerp(cursor.y,cursor.goalY,k);
   cursor.energy=lerp(cursor.energy,cursor.target,1-exp(-dt*(cursor.target?17:4.65)));
   if(cursor.target===0&&cursor.energy<.001)cursor.energy=0;
   dirty=true;more=true;
 }
 if(s.playing){
   s.time+=elapsed*1.23;
   advance(elapsed);
   dirty=true;more=true
 }
 if(transition){
   let k=transition;k.elapsed+=dt;
   let l=k.span>0?cut(k.elapsed/k.span):1;
   const f=l*l*(3.-2*l);
   s.separate=lerp(k.a,k.b,f);s.form=lerp(k.m,k.n,f);
   s.fold=k.ret?1:k.back*(1-f);
   if(k.straight){s.yaw=k.y*(1-f);s.tilt=k.l*(1-f)}
   if(l===1){transition=null;s.fold=0}
   more=true;dirty=true;
 }
 if(home){
   const h=home;h.elapsed+=dt;
   const l=reduce.matches?1:smooth(0,.84,h.elapsed);
   s.yaw=h.yaw*(1-l);s.tilt=h.tilt*(1-l);
   if(h.all)s.spin=h.spin*(1-l);
   if(l>=1)home=null;
   more=true;dirty=true
 }
 if(settle!==null&&!transition){
   const dx=settle.cloud-s.separate,dy=settle.seal-s.form;
   s.fold=0;
   if(abs(dx)+abs(dy)<.001||reduce.matches){s.separate=settle.cloud;s.form=settle.seal;settle=null}
   else {const f=1-exp(-dt*42);s.separate+=dx*f;s.form+=dy*f}
   more=true;dirty=true
 }
 if(abs(s.z-s.want)>.00002){
   const l=reduce.matches?1:1-exp(-dt*17);
   s.z=lerp(s.z,s.want,l);
   if(abs(s.z-s.want)<.00007)s.z=s.want;
   more=true;dirty=true;
 }
 if(!fingers.size&&(abs(vx)>.002||abs(vy)>.002)&&!home){
   s.yaw+=vx*dt;s.tilt=cut(s.tilt+vy*dt,-1.93,1.43);
   vx*=exp(-dt*6.7);vy*=exp(-dt*7.9);
   more=true;dirty=true;
 }
 const p=lensActive?1:0;
 if(s.loupe!==p){
   s.loupe=reduce.matches?p:lerp(s.loupe,p,1-exp(-dt*(p?20:26)));
   if(abs(s.loupe-p)<.002)s.loupe=p;
   more=true;dirty=true;
 }
 if(dirty){
   const close=s.z>1.22;
   if(body.classList.contains('nearby')!==close)body.classList.toggle('nearby',close);
   const flag=s.mode==='logo'&&s.form>.922&&s.z<1.068&&Math.abs(Math.sin(s.tilt))<.42;
   if(body.classList.contains('stamped')!==flag)body.classList.toggle('stamped',flag);
   renderer.draw(pose());counter++;dirty=false;
   count(ms,more)
 }
 if(more)awake=requestAnimationFrame(tick);else timePrev=0;
}
function dist2(){
 const p=Array.from(fingers.values());
 return p.length===2?hypot(p[0].x-p[1].x,p[0].y-p[1].y):0
}
function stopMotion(){
 home=null;vx=vy=0;if(transition)transition.straight=false
}
function clampZoom(k){
 freezeForInput();
 state.want=cut(k,.57,state.mode==='logo'?2.15:4.35);fire()
}
function interact(){
 pinFPS(state.pin);
 const later=e=>{
   if(document.fullscreenElement&&!$('notes').open&&!body.classList.contains('lockedOff')){
     body.classList.remove('clean');clearTimeout(hideAfter);
     if((state.playing||state.mode!=='grains')&&e?.target?.tagName!=='BUTTON'){
       hideAfter=setTimeout(()=>{if(!fingers.size&&!lensActive&&!$('notes').open&&document.fullscreenElement)body.classList.add('clean')},3100);
     }
   }
 };
 const full=async()=>{
  try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen({navigationUI:'hide'});
   else clean()
  }catch{clean()}
 };
 const clean=()=>{
   clearTimeout(hideAfter);
   const flag=body.classList.toggle('clean');
   body.classList.toggle('lockedOff',flag);
   if(flag)stage.focus({preventScroll:true})
 };
 const release=e=>{
   if(!fingers.has(e.pointerId))return;
   const f=fingers.get(e.pointerId);
   fingers.delete(e.pointerId);clearTimeout(holdTimeout);holdGesture=null;
   const now=performance.now();
   if(lensActive)hideLens();
   else if(!tapping&&!fingers.size&&e.type==='pointerup'&&now-f.when<298){
      if(now-lastTap<335&&hypot(lastTapX-e.clientX,lastTapY-e.clientY)<33){
        goHome(true);lastTap=0
       }else{
        lastTap=now;lastTapX=e.clientX;lastTapY=e.clientY;
        if(!transition&&state.mode==='earth'){
          const f=pose();
          const distance=hypot(e.clientX*renderer.width/innerWidth-f.center[0],(1-e.clientY/innerHeight)*renderer.height-f.center[1]);
          if(distance<=f.unit*1.1){
            const far=min(.388*renderer.height,.435*renderer.width)/(f.unit/state.z);
            clampZoom(state.want>1.12?1:far);
          }
        }
      }
   }
   if(fingers.size===1){moveTime=now;tapping=true}
   if(reduce.matches||e.type!=='pointerup'||now-moveTime>85)vx=vy=0;
   if(!fingers.size){tapping=false;pinch=0}
   later(e);fire();
 };
 stage.addEventListener('pointerdown',e=>{
    if(e.button!==0&&e.pointerType==='mouse')return;
    if(body.classList.contains('clean')){body.classList.remove('clean','lockedOff');later(e)}
    freezeForInput();
    if(locked){hideLens();return}
    stage.setPointerCapture(e.pointerId);touchField(e.clientX,e.clientY,true);
    let now=performance.now();
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,bx:e.clientX,by:e.clientY,when:now});
    moveTime=now;stopMotion();clearTimeout(holdTimeout);
    if(fingers.size===1){
      tapping=false;holdGesture=e.pointerId;
      if(state.mode==='earth'){
        const shot=pose();
        const d=hypot(e.clientX*renderer.width/innerWidth-shot.center[0],(1-e.clientY/innerHeight)*renderer.height-shot.center[1]);
        if(d<shot.unit*1.04)holdTimeout=setTimeout(()=>{
         const p=fingers.get(e.pointerId);
         if(!tapping&&holdGesture===e.pointerId&&p)showLens(p.x,p.y)
        },e.pointerType==='touch'?260:194);
      }
    }else{tapping=true;hideLens();pinch=dist2()}
    fire()
 });
 stage.addEventListener('pointermove',e=>{
   if(!lensActive)touchField(e.clientX,e.clientY,!!fingers.size);
   if(locked&&e.pointerType!=='touch'){focusAt(e.clientX,e.clientY);fire();return}
   if(!fingers.has(e.pointerId))return;
   const p=fingers.get(e.pointerId),now=performance.now();
   const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y;
   if(!tapping&&!lensActive&&hypot(x-p.bx,y-p.by)<(e.pointerType==='touch'?7:3))return;
   p.x=x;p.y=y;
   if(fingers.size===2){
     const d=dist2();if(pinch>3&&d>3)clampZoom(state.want*d/pinch);
     pinch=d;return
   }
   if(lensActive){focusAt(x,y);fire();return}
   if(fingers.size!==1)return;
   clearTimeout(holdTimeout);tapping=true;
   const dt=cut((now-moveTime)/1000,.005,.06),hard=state.mode==='logo';
   const n=pose().unit*innerWidth/renderer.width;
   const scale=(hard?.62:.93)/max(62,n);
   state.yaw+=dx*scale;state.tilt=cut(state.tilt+dy*scale,-1.93,1.43);
   vx=lerp(vx,cut(dx*scale/dt,-5,5),.47);
   vy=lerp(vy,cut(dy*scale/dt,-3,3),.46);
   moveTime=now;fire()
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,release);
 stage.addEventListener('wheel',e=>{
    e.preventDefault();
    if(lensActive)hideLens();
    const inc=e.deltaY*(e.deltaMode===0?1:e.deltaMode===1?19:440);
    clampZoom(state.want*exp(-cut(inc,-500,500)*(e.ctrlKey?.0064:.00142)))
 },{passive:false});
 stage.addEventListener('contextmenu',e=>e.preventDefault());
 $('probe').onpointerdown=e=>{
   if(e.button!==0)return;
   e.preventDefault();
   if(locked){hideLens();probeStart=0;return}
   $('probe').setPointerCapture(e.pointerId);
   probeStart=performance.now();showLens(null,null,false)
 };
 $('probe').onpointermove=e=>{
   if(probeStart&&lensActive&&e.clientY<innerHeight*.77){focusAt(e.clientX,e.clientY);fire()}
 };
 $('probe').onpointerup=e=>{
   if(!probeStart)return;
   if(performance.now()-probeStart<276)showLens(null,null,true);else hideLens();
   probeStart=0;
 };
 $('probe').onpointercancel=()=>{probeStart=0;hideLens()};
 $('probe').addEventListener('click',e=>{if(e.detail===0){if(lensActive)hideLens();else showLens(null,null,true)}});
 $('amount').oninput=()=>{
   updateRange();freezeForInput();cue(positionForAmount(state.amount));
   displayScene(state.amount>.64&&state.amount<.86?'spiral':'grains');
   home=transition=null;settle=mixTargets(state.amount);fire()
 };
 modes.forEach(b=>b.onclick=()=>{setScene(b.id);later({target:b})});
 $('reset').onclick=()=>goHome(true);
 $('play').onclick=()=>play(!state.playing);
 $('screen').onclick=full;
 $('pin').onclick=()=>pinFPS(!state.pin);
 $('about').onclick=()=>{
   hideLens();$('notes').showModal();$('notes').scrollTop=0;
   clearTimeout(hideAfter);body.classList.remove('clean','lockedOff')
 };
 $('close').onclick=()=>$('notes').close();
 $('notes').addEventListener('click',e=>{
    if(e.target!==$('notes'))return;
    const d=$('notes').getBoundingClientRect();
    if(e.clientX<d.left||e.clientX>d.right||e.clientY<d.top||e.clientY>d.bottom)$('notes').close();
 });
 $('notes').addEventListener('close',later);
 document.addEventListener('fullscreenchange',()=>{
    const yes=!!document.fullscreenElement;
    icon($('screen'),yes?'less':'full',yes?'退出全屏':'全屏','F');
    if(!yes)body.classList.remove('clean','lockedOff');
    later()
 });
 if(!document.fullscreenEnabled)icon($('screen'),'full','隐藏界面，轻点恢复','H');
 document.addEventListener('pointermove',later,{passive:true});
 document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||$('notes').open)return;
    const key=e.key.toLowerCase();
    if(e.target=== $('amount')&&['arrowleft','arrowright','arrowup','arrowdown','home','end','pageup','pagedown'].includes(key))return;
    if(e.target.tagName==='BUTTON'&&key==='enter')return;
    if(key===' '&&e.repeat){e.preventDefault();return}
    if(key==='escape'){hideLens();body.classList.remove('clean','lockedOff');return}
    if(key==='g'&&state.mode==='earth'){if(!e.repeat)showLens(null,null,false)}
    else if(key==='r')goHome(true);
    else if(key==='f'&&!e.repeat)full();
    else if(key==='h'&&!e.repeat)clean();
    else if(key==='p'&&!e.repeat)pinFPS(!state.pin);
    else if(key===' '&&!e.repeat)play(!state.playing);
    else if(key==='s'&&!e.repeat)setScene('spiral');
    else if(['1','2','3'].includes(key))setScene(['earth','grains','logo'][+key-1]);
    else if(['=','+','-','_'].includes(key))clampZoom(state.want*(key==='-'||key==='_'?1/1.18:1.18));
    else if(key.startsWith('arrow')){
       freezeForInput();stopMotion();hideLens();const d=.104/state.z;
       state.yaw+=(key==='arrowleft'?-d:key==='arrowright'?d:0);
       state.tilt=cut(state.tilt+(key==='arrowup'?-d:key==='arrowdown'?d:0),-1.93,1.43);
       fire()
    }else return;
    e.preventDefault()
 });
 document.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='g')hideLens()});
 function clearGestures(){
   stopMotion();fingers.clear();hideLens();moveTime=0;
   lastDraw=0;timePrev=0;meterStart=0;meterFrames=0;delays.length=0
 }
 window.addEventListener('blur',clearGestures);
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden){
      clearGestures();cancelAnimationFrame(awake);awake=0
   }else{surfaceSize();fire()}
 });
 window.addEventListener('resize',()=>{clearGestures();surfaceSize();fire()});
 reduce.addEventListener('change',()=>{if(reduce.matches)play(false)});
 playStatus();displayScene('earth',true);ring();
}
function recoverCanvas(){
 const c=stage.cloneNode(false);stage.replaceWith(c);stage=c;gpu=null;
 renderer=new SoftRenderer(stage,model)
}
async function start(){
 frameBounds();
 gpu=stage.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true});
 const links=gpu?OpticalRenderer.schedule(gpu):null;
 model=await loadData(compact||!gpu);
 if(gpu){
   try{renderer=new OpticalRenderer(stage,gpu,model,links);surfaceSize()}
   catch(e){console.warn(e.message);recoverCanvas()}
 }else renderer=new SoftRenderer(stage,model);
 $('pool').textContent=model.m.toLocaleString('zh-CN')+' 个高斯点';
 $('sampling').textContent='当前设备使用 '+model.m.toLocaleString('zh-CN')+' 个高斯点来拆解地表和重组标志。'+(renderer.webgl?'地表按视角从 '+(renderer.mapLimit>=8192?'8K':'4K')+' 影像中采样。':'当前为软件绘制，地表与放大镜使用简化显示。');
 surfaceSize();interact();
 stage.addEventListener('webglcontextlost',e=>{
    e.preventDefault();blocked=true;cancelAnimationFrame(awake);awake=0;
    body.classList.remove('ready');$('message').hidden=false;$('message').textContent='正在恢复画面'
 });
 stage.addEventListener('webglcontextrestored',()=>{
    try{
      renderer=new OpticalRenderer(stage,gpu,model);
      surfaceSize();blocked=false;timePrev=0;body.classList.add('ready');$('message').hidden=true;fire()
    }catch{location.reload()}
 });
 if(renderer.webgl){
    const warm=pose();
    // Exercise all program and blending combinations while the opening
    // still covers the canvas. Nothing is added to the user FPS meter.
    renderer.draw({...warm,reveal:[.42,.08,0,.18]});
    renderer.draw({...warm,reveal:[.18,.914,0,0]});
 }
 renderer.draw(pose());
 requestAnimationFrame(()=>{body.classList.add('ready');$('message').hidden=true;fire()});
}
start().catch(e=>{console.error(e);$('message').classList.add('failed');$('message').textContent='暂时无法打开互动视图，请用 Edge 或 Chrome 访问这个文件。'});