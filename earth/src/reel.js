// The render clock stays continuous, only the choreography wraps. The
// camera ends with the same position and velocity as the opening shot.
const reel={duration:12,at:0,manual:false,joining:null,tag:'',last:-1};
const cues=[0,1.24,2.47,3.78,5.16,6.73,8.30,10.54,12];
const marks=[0,0,.20,.49,.745,.745,1,1];
function shapeAt(a){
 const form=cut((a-.49)/.51);
 return {cloud:cut(a/.49)*(1-form),seal:form}
}
function positionForAmount(a){
 if(a<=.0001)return 0;
 if(a>=.9999)return cues[6];
 const i=a<=.2?1:a<=.49?2:a<=.745?3:5;
 const q=cut((a-marks[i])/(marks[i+1]-marks[i]));
 const u=.5-sin(Math.asin(1-2*q)/3);
 return lerp(cues[i],cues[i+1],u)
}
function frameAt(t){
 const f=(a,b)=>smooth(a,b,t);
 let amount=0,fold=0;
 if(t>=cues[7]){
   fold=1;amount=1-.51*f(cues[7],cues[8]);
 }else{
   let k=0;while(k<6&&t>=cues[k+1])k++;
   amount=lerp(marks[k],marks[k+1],f(cues[k],cues[k+1]));
 }
 const v=shapeAt(amount);
 const cloud=fold?0:v.cloud,form=v.seal;
 const spin=-.168*t+2.016*f(4.55,9.36);
 const yaw=.038*f(1.6,3.63)-.368*f(3.7,5.29)+.55*f(5.06,7.26)-.22*f(6.94,8.32);
 const tilt=.218*f(4.0,5.28)-.374*f(5.18,6.97)+.156*f(6.92,8.26);
 const z=1+(renderer.webgl?.066:0)*(f(1.54,2.54)-f(2.56,3.8))+.059*(f(4.24,5.97)-f(6.,7.9));
 return {amount,fold,separate:cloud,form,spin,yaw,tilt,z}
}
function category(s){
 if(s.fold>.5)return s.form>.21?'logo':'earth';
 if(s.form>=.754)return 'logo';
 if(s.form>.29)return 'spiral';
 return s.separate>.016||s.form>.016?'grains':'earth'
}
function ring(){
 const v=round(200*reel.at/reel.duration);
 if(v!==reel.last){reel.last=v;$('progress').style.strokeDashoffset=String(100-v*.5)}
}
function displayScene(tag,force=false){
 if(reel.tag===tag&&!force)return;
 reel.tag=tag;
 const name=tag==='spiral'?'grains':tag;
 state.mode=name;body.dataset.mode=name;body.dataset.scene=tag;
 modes.forEach(b=>b.setAttribute('aria-pressed',String(b.id===tag)));
 $('probe').hidden=name!=='earth';
 $('depth').hidden=name!=='grains'||state.playing;
 if(!$('depth').hidden){
    $('amount').value=state.amount*100;updateRange(false)
 }
 announce()
}
function advance(dt){
 const s=state;
 reel.at=(reel.at+dt)%reel.duration;
 const p=frameAt(reel.at),j=reel.joining;
 s.amount=p.amount;
 if(j){
    j.elapsed+=dt;
    const u=smooth(0,j.span,j.elapsed);
    s.spin=p.spin+j.spin*(1-u);
    s.tilt=p.tilt+j.tilt*(1-u);
    s.yaw=p.yaw+j.yaw*(1-u);
    s.z=lerp(j.z,p.z,u);
    s.separate=lerp(j.separate,p.separate,u);s.form=lerp(j.form,p.form,u);
    s.fold=lerp(j.fold,p.fold,u);
    if(u>=1)reel.joining=null
 }else{
    s.spin=p.spin;s.tilt=p.tilt;s.yaw=p.yaw;s.z=p.z;
    s.separate=p.separate;s.form=p.form;s.fold=p.fold
 }
 s.want=s.z;
 displayScene(category(s));
 ring()
}
function freezeForInput(){
 if(reel.manual&&!state.playing)return;
 reel.manual=true;reel.joining=null;state.playing=false;
 vx=vy=0;timePrev=0;
 playStatus();displayScene(reel.tag||category(state),true);fire()
}
function cue(t){
 reel.at=t;ring()
}
function startFromHere(){
 if(fingers.size)return;
 const s=state;
 if(reel.manual){
   const a=frameAt(reel.at);
   const diff=(v,u)=>atan2(sin(v-u),cos(v-u));
   reel.joining={elapsed:0,span:reduce.matches?.22:.62,spin:diff(s.spin,a.spin),yaw:diff(s.yaw,a.yaw),
      tilt:s.tilt-a.tilt,z:s.z,separate:s.separate,form:s.form,fold:s.fold};
 }
 hideLens();home=transition=settle=null;
 reel.manual=false;s.playing=true;vx=vy=0;
 s.want=s.z;timePrev=0;
 playStatus();displayScene(reel.tag||category(s),true);fire()
}