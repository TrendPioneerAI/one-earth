#version 300 es
precision highp float;
layout(location=0) in vec4 P;
layout(location=1) in vec4 atlas;
layout(location=2) in vec4 seal;
layout(location=3) in vec4 seed;
uniform vec2 center,res;
uniform vec4 reveal,lens,pointer;
uniform mat3 world,emblem;
uniform float unit,phase;
uniform sampler2D dayTex,lightTex,reliefTex,cloudTex;
uniform vec3 sun;
out vec2 xy;
flat out vec4 ink;
flat out float traceWeight;
const float D=7.8,TAU=6.28318530718;
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
#include <projection>
void main(){
 traceWeight=0.;
 float f=atlas.z,g=atlas.w,r=seed.x,q=seed.y;
 bool magnifier=lens.w>.0001;
 float s=reveal.x,m=reveal.y;
 vec3 n=world*P.xyz;
 vec3 east=normalize(cross(world[1],n)),up=cross(n,east);
 float mu=dot(n,normalize(vec3(0.,0.,D)-n));

 float unitScale=1.;
 vec2 lift=vec2(.0);
 if(magnifier){
   unitScale=clamp(lens.z*.127/(unit*P.w),3.35,15.0);
   lift=(1.-unitScale)*(lens.xy-center);
   vec2 px=center+lift+n.xy*unit*D/(D-n.z)*unitScale;
   float radius=length(px-lens.xy)/max(.1,lens.z);
   if(mu<-.034||radius>1.43){skip();return;}
   traceWeight=mix(.25+.52*smoothstep(.28,.94,g),1.,1.-smoothstep(.29,.624,radius))*(1.-smoothstep(.68,1.03,radius));
   s=.017;
 }else if(m<.001&&s<.38&&mu<-.08){skip();return;}

 float sw=sin(m*3.14159265);

 vec3 pos=n;
 vec3 rgb=vec3(.0);
 vec3 ax,ay,az;
 float alpha=1.;
 float stepSize=P.w;
 float height=0.;
 if(m<.9999){
   vec3 c=textureLod(dayTex,atlas.xy,1.18).rgb;
   height=textureLod(reliefTex,atlas.xy,.84).r;
   float light=textureLod(lightTex,atlas.xy,2.).r;
   float cloud=textureLod(cloudTex,atlas.xy,.62).r;
   float land=smoothstep(.036,.156,c.r+.56*c.g-.38*c.b);
   float d=dot(n,sun);
   vec3 rock=c*vec3(1.21,1.29,1.30)+.18*height;
   vec3 water=vec3(.047,.194,.48)+c.b*vec3(.17,.54,1.05);
   vec3 surface=mix(water,rock,land);
   surface=mix(surface,vec3(.826,.948,1.),cloud*cloud*.67);
   float day=smoothstep(-.094,.22,d);
   vec3 low=vec3(.009,.048,.128)+surface*.151;
   vec3 high=surface*(.62+.57*sqrt(max(0.,d)));
   vec3 fill=mix(low,high,day);
   fill+=vec3(1.,.49,.104)*max(.0,light-.012)*3.48*(1.-smoothstep(-.18,.039,d));
   fill+=vec3(.09,.34,.74)*pow(1.-sat(mu),3.54)*(.24+.63*day);
   float shine=pow(f,12.);
   float fog=smoothstep(.02,.48,s);
   rgb=fill*(.86+.24*r+1.19*shine*fog);
   rgb+=mix(vec3(.079,.297,.64),vec3(.93,.60,.26),smoothstep(.78,.91,g))*fog*(.18+.72*shine);
   float part=smoothstep(.0,.32,s);
   float peel=smoothstep(.12,1.,s);
   float rare=pow(q,4.);
   float plane=height*.054+.007*f;
   float k=seed.z*.38+rare*.57;
   vec3 eject=n*(plane+peel*(.047+(.35+1.24*rare)*k));
   float cycle=phase*.296+4.3*r;
   float stripe=sin(9.8*P.y+1.8*P.x+phase*.28);
   float helix=peel*(.27*stripe+.058*sin(11.*P.x+cycle)+.046*seed.z);
   float dist=peel*(.064*seed.z+.11*rare);
   pos=n+eject+east*helix+up*(dist+.12*rare*peel*sin(cycle));
   if(magnifier)pos=n*(1.+height*.009)+east*(seed.z*.0013);
   float angle=(.108+.66*part)*seed.z+.245*sin(P.y*14.+phase*.23+P.z*3.);
   float fac=stepSize*mix(.795,.27+.126*r,part);
   float minor=mix(.847,.46,part);
   float thick=.19;
  
   float front=smoothstep(-.09,.094,mu);
   alpha=mix(front,mix(.19,1.,front),peel);
   alpha*=mix(.956,.68+.32*f,part);
   if(magnifier){
     angle=.78*seed.z+.41*sin(P.y*18.+P.z*4.);
     fac=stepSize*(.242+.164*r);
     minor=.46+.228*g;
     thick=.176;
     alpha=front*lens.w*(.73+.27*f);
     rgb=rgb*1.26+.083;
     rgb=mix(rgb,vec3(.076,.48,.99)*(.52+.45*f),.14*(1.-day));
   }
   ax=(east*cos(angle)+up*sin(angle))*fac;
   ay=(up*cos(angle)-east*sin(angle))*fac*minor;
   az=n*fac*thick;
   if(magnifier){project(pos,ax,ay,az,rgb,alpha,.092,lift,unitScale);return;}
   alpha*=smoothstep(.004,.278,max(s,m));
 }else{
   ax=vec3(0.);ay=vec3(0.);az=vec3(0.);
 }
 if(m>.0001){
    float time=smoothstep(0.,1.,sat(m+sin(m*3.14159265)*(f-.5)*.37));
    float swirl=sin(time*3.14159265);
    vec3 target=emblem*seal.xyz;
    vec3 a=mix(pos,target,time);
    float r2=dot(a.xy,a.xy);
    float turn=swirl*(1.-.74*reveal.z)*(2.274-1.52*r2+.32*sin(a.z*4.+phase*.338));
    vec2 path=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*a.xy;
    vec2 dir=normalize(path+1.e-6);
    vec2 side=vec2(-dir.y,dir.x);
    float puff=(.027+.24*pow(f,6.))*seed.z;
    a.xy=path*(1.+.24*swirl)+swirl*(dir*puff+side*.039*seed.z);
    a.y+=.23*swirl*a.x;
    a.z+=swirl*(g-.5)*.76;
    // Each sample has a persistent arm and radial coordinate. The intermediate
    // arrangement is a shallow 3-D spiral, freely turnable at any point.
    float galaxy=smoothstep(.195,.956,swirl)*swirl*(1.-reveal.z);
    float radius=.065+1.887*pow(max(.0001,q),.759);
    float streamer=floor(r*3.)*(TAU/3.) + .17*phase;
    float twist=streamer+5.38-2.72*radius+swirl*1.019+.19*sin(6.*radius+streamer);
    float soft=.09+.522*pow(f,2.64);
    float arg=twist+soft*seed.z*1.45;
    float band=radius+soft*.31*(g-.5);
    vec2 axis=vec2(cos(arg),sin(arg));
    vec2 axy=axis*band;
    vec3 spiral=emblem*vec3(axy.x-.214*axy.y,.192*axy.x+.598*axy.y,.767*axy.y+(g-.5)*(.153+.39*soft));
    a=mix(a,spiral,galaxy);
    float core=exp(-radius*radius*5.14);
    pos=a;
    float lip=exp(-seal.w*.83);
    float plane=smoothstep(-.065,-.001,seal.z);
    float b=seal.w;
    float x=seal.x,y=seal.y;
    float bow=sin(x*1.11-y*.44);
    float sh=phase*.31+emblem[0].z*.88;
    float u=(x*.74+y*.71)+.40*bow+.37*sin(sh)+emblem[0].z;
    float slope=sin(1.37*u+sh*.41+.01*b);
    float edgeStrip=exp(-sq((b-2.54)*.63));
    float ridge=exp(-sq((b-4.61)*.31));
    float fillet=1.-smoothstep(1.,10.,b);
    float face=mix(.98,.43,fillet);
    float lay=pow(abs(cos(3.9*u+.8))*0.91+.09,13.);
    float key=exp(-sq((u+.27)*2.64));
    float rim=pow(.5+.5*cos(slope*5.23+.38*emblem[1].z+4.41),1.6);
    float streak=exp(-sq(6.7*(u+.104*sin(b*.5)-.67*sin(sh*1.15))));
    float ember=pow(.5+.5*cos(f*29.52+phase*(.45+.99*r)),16.);
    float glare=pow(q,8.);
    vec3 ice=mix(vec3(.016,.066,.143),vec3(.643,.873,.997),.046+.953*rim);
    vec3 gold=mix(vec3(.218,.08,.027),vec3(1.,.821,.516),.053+.931*rim);
    float warm=smoothstep(-1.29,1.56,x+y*.34);
    vec3 metal=mix(ice,gold,warm);
    vec3 pearl=metal*(.16+.616*face+.271*rim+.215*lay);
    pearl+=vec3(.73,.78,.82)*(.225*key+.67*streak+.168*glare);
    pearl=mix(pearl,metal*.37,edgeStrip*.88);
    pearl+=vec3(.94,.972,1.)*(.24*lip+.065*ridge);
    pearl*=.92+.11*g+.05*glare;
    pearl*=.53+.47*plane;
    pearl+=vec3(.83,.925,1.)*.38*ember*glare;
    pearl=1.084*(1.-exp(-pearl*1.26));
    rgb=mix(rgb,pearl,smoothstep(.09,.786,m));
    rgb+=mix(vec3(.29,.609,.961),vec3(1.,.621,.224),smoothstep(.57,.85,f))*swirl*(.29+.98*glare);
    float size=stepSize*(.48+.073*r)*mix(.48,1.,smoothstep(.99,2.7,b));
   
    vec3 bx=emblem[0]*size*1.09;
    vec3 by=emblem[1]*size*.88;
    vec3 bz=emblem[2]*size*.4;
    vec3 galaxyLight=mix(vec3(.118,.492,1.),vec3(.85,.959,1.),.17+.63*g);
    galaxyLight=mix(galaxyLight,vec3(1.,.599,.218),smoothstep(.48,.83,r));
    galaxyLight=mix(galaxyLight,vec3(1.,.892,.731),core);
    galaxyLight*=.63+.36*seed.x+.91*pow(f,16.)+.53*core;
    rgb=mix(rgb,galaxyLight,galaxy);
    vec3 arc=normalize(emblem*vec3(-axis.y-.214*axis.x,-.192*axis.y+.598*axis.x,.767*axis.x));
    vec3 drift=normalize(mix(vec3(side,.28*seed.z),arc,galaxy));
    float spark=pow(g,14.);
    ax=mix(mix(ax,bx,time),drift*stepSize*(.388+1.38*spark),swirl);
    ay=mix(mix(ay,by,time),vec3(dir,.041)*stepSize*(.14+.16*q),swirl);
    az=mix(mix(az,bz,time),vec3(.0,.0,.16*stepSize),swirl);
    alpha=mix(alpha,.56+.34*r+.53*lip,time);
    alpha=mix(alpha,.12+.685*spark,swirl);
    alpha*=smoothstep(.0001,.18,max(s,m));
 }
 if(pointer.z>.001&&pointer.w>.5){
    vec2 delta=pos.xy*D/(D-pos.z)-(pointer.xy-center)/unit;
    float r2=dot(delta,delta);
    float w=exp(-r2*11.36)*pointer.z;
    if(m<.05){
       float force=smoothstep(.045,.31,s)*w;
       vec2 flow=normalize(delta+vec2(.00001));
       pos.xy+=force*(flow*(.175+.172*q)+vec2(-flow.y,flow.x)*.081);
       pos.z+=force*(.27+.23*f);
       rgb+=force*mix(vec3(.32,.68,.97),vec3(1.,.56,.15),r);
       ax*=1.+force*1.423;
    }else{
       rgb+=pointer.z*(.59*exp(-r2*8.8)+.20*exp(-r2*1.15))*vec3(.971,.956,.898)*m;
    }
 }
 if(alpha<.003){skip();return;}
 project(pos,ax,ay,az,rgb,alpha,.123,vec2(0.),1.);
}