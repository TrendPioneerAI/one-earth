#version 300 es
precision highp float;
layout(location=0) in vec4 P;
layout(location=1) in vec4 o;
layout(location=2) in vec4 tint;
layout(location=3) in vec4 tags;
uniform mat3 world,wing,emblem;
uniform float unit,phase;
uniform vec2 center,res;
uniform vec4 reveal,lens,pointer;
uniform vec3 sun;
out vec2 xy;
flat out vec4 ink;
const float D=7.8,TAU=6.28318530718;
float sq(float x){return x*x;}
float pulse(float x,float fall){return exp(-fall*sq(fract(x+.5)-.5));}
#include <projection>
void main(){
  if(P.w>2.5){
     float on=smoothstep(.677,.994,reveal.y);
     if(on<.001){skip();return;}
     vec3 c=P.xyz;
     vec3 along=vec3(cos(o.x),sin(o.x),0.),normal=vec3(-along.y,along.x,0.);
     float k=sin(c.x*3.38+c.y*1.9-phase*.761+emblem[0].z);
     float bright=pow(.5+.5*k,5.);
     float shine=pulse(c.x*.213+c.y*.19-phase*.18+.4,308.);
     float warm=smoothstep(-.56,1.02,c.x+.31*c.y);
     vec3 hue=mix(vec3(.254,.647,1.),vec3(1.,.678,.315),warm);
     vec3 col=mix(hue,vec3(.952,.967,1.),.23+.59*bright);
     float gain=.38+.61*bright+.46*shine;
     if(P.w>3.5){
        c+=o.y*vec3(.025*sin(phase*.59+o.z*27.1),.035*cos(phase*.47+o.y*18.2),.026*k);
        float wave=pow(.5+.5*cos(phase*(1.12+.41*tags.x)+o.w*37.),4.);
        gain=.20+.76*wave+.36*shine;
        col=mix(hue,vec3(1.),.4*wave);
     }
     c=emblem*c;
     float a=min(1.,tint.z*gain*on);
     project(c,emblem*along*tint.x,emblem*normal*tint.y,emblem[2]*.0019,col,a,.084,vec2(0.),1.);
     return;
  }
  if(P.w<.5){
    vec3 n=world*P.xyz;
    float facing=n.z-.129;
    float night=1.-smoothstep(-.15,.045,dot(sun,n));
    float a=night*smoothstep(-.018,.05,facing)*(1.-smoothstep(.06,.61,reveal.x))*(1.-smoothstep(.0,.32,reveal.y));
    if(a<.003||abs(n.x)*unit>res.x*.60||abs(n.y)*unit>res.y*.60){skip();return;}
    float seed=o.y;
    float twinkle=.87+.13*sin(phase*(1.12+seed)+seed*48.);
    float bright=o.x;
    float sz=.00070+.00116*bright*bright;
    vec3 east=normalize(cross(world[1],n));
    vec3 south=cross(east,n);
    float alpha=a*bright*twinkle*.64;
    vec3 col=mix(vec3(1.,.394,.091),tint.rgb,smoothstep(.35,1.,bright));
    vec3 c=n*1.0029;
    vec2 px=center+c.xy*(D*unit/(D-c.z));
    alpha*=1.-lens.w*(1.-smoothstep(lens.z-1.,lens.z+1.,distance(lens.xy,px)));
    project(c,east*sz*1.20,south*sz*.96,n*sz*.57,col,alpha,.127,vec2(0.),1.);
    return;
  }
  float t=o.y,z=o.z,s=o.w;
  float energy=pulse(t*.63-phase*.049-.149+s*.55,158.);
  float flash=pulse(t*.63-phase*.049-.149+s*.55,2400.);
  float wick=pulse(t*.68+phase*.037-.58+s*.42,109.);
  float wave=sin(phase*.49+z*5.3+t*8.6+s);
  float u=1.-smoothstep(.02,.74,reveal.x);
  float fade=u*(1.-smoothstep(.0,.42,reveal.y))*reveal.w;
  vec3 c=P.xyz;
  vec3 along=vec3(cos(o.x),sin(o.x),.0),across=vec3(-along.y,along.x,0.);
  c+=across*(wave*(.018+.029*z)+.017*sin(t*12.+phase*.4+s));
  c+=along*(.017*sin(phase*.62+2.4*t+z*4.4)*z);
  c.z+=.098*sin(phase*.43+t*7.1+z*3.41);
  vec3 sky=vec3(.24,.559,1.);
  vec3 ice=vec3(.73,.899,1.);
  vec3 honey=vec3(1.,.605,.246);
  float amber=smoothstep(.39,.79,t+z*.15+(.22*s-.1)*wave);
  if(s>.5)amber=smoothstep(.22,.70,t+z*.25-.13);
  vec3 base=mix(mix(sky,ice,.28+.68*z),mix(honey,vec3(1.,.874,.626),z*z),amber);
  vec3 rgb=mix(base,vec3(1.,.975,.916),.35*flash+.14*wick);
  float alpha=tint.z;
  float d=pow(abs(t-.5)*2.,1.64);
  float stretch=1.;
  float gain=1.;
  if(P.w<1.5){
    float lit=pow(.5+.5*cos(t*16.56+3.49*z+phase*.44),3.);
    alpha*=.44+.57*lit+.66*energy+.81*flash+.46*wick;
    alpha*=.39+.61*pow(abs(tint.w-.51)*2.,1.22);
    alpha*=smoothstep(.0,.051,t)*smoothstep(.0,.051,1.-t);
    alpha*=.98;
  }else{
    c+=across*(.043*wave+.03*sin(phase*.51+t*18.+z*4.5)+tags.y*.035);
    c+=along*(.077*sin(phase*.26+z*15.+t*7.)+tags.y*.036*wave);
    float scintilla=pow(.5+.5*cos(phase*(.7+1.6*z)+z*74.),5.);
    rgb=mix(base,vec3(.996),.47*scintilla);
    gain=1.+.23*flash+.47*scintilla;
    stretch=1.+.65*flash;
    alpha*=.158+.29*z+.88*scintilla+.37*energy+.37*flash;
    alpha*=.81;
  }
  float scatter=1.-fade;
  c+=scatter*(across*(.148+.63*tags.x)*(1.-s*2.)+along*(tags.x-.5)*.37);
  c=wing*c;
  if(pointer.z>.001&&pointer.w>.5){
    vec2 delta=c.xy*D/(D-c.z)-(pointer.xy-center)/unit;
    float weight=exp(-8.21*dot(delta,delta))*pointer.z;
    float deflect=weight*(P.w>1.5?.152+.102*o.z:.033+.014*o.z);
    c+=vec3(normalize(delta+vec2(.001))*deflect,weight*.092);
    alpha*=1.+weight*1.82;
    rgb=mix(rgb,vec3(1.,.885,.667),weight*.65);
  }
  alpha*=fade*(1.-.12*d);
  if(alpha<.003){skip();return;}
  vec3 a=wing*along*tint.x*stretch*gain;
  vec3 b=wing*across*tint.y*gain;
  vec3 k=wing[2]*tint.y*.51;
  project(c,a,b,k,rgb,alpha,.119,vec2(.0),1.);
}