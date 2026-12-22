#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform vec2 res,center,drift;
uniform vec3 sun;
uniform vec4 reveal,lens;
uniform float unit,phase;
uniform sampler2D noiseTex;
float sq(float a){return a*a;}
float nebula(vec2 p){
 vec2 v=vec2(.728,.685);
 vec2 q=mat2(v.x,-v.y,v.y,v.x)*p;
 vec4 a=texture(noiseTex,q*.16);
 vec4 b=texture(noiseTex,vec2(.428,.72)+p*.81);
 return (.60*a.r+.27*a.b+.13*b.g)*(.46+.74*a.g);
}
void main(){
 vec2 screen=(gl_FragCoord.xy-center)/min(res.x,res.y);
 vec2 p=(gl_FragCoord.xy-center)/unit;
 float r=length(p),air=max(.0,r-1.006);
 float dotSun=dot(p/max(.001,r),normalize(sun.xy)),facing=max(0.,dotSun);
 float skyAir=(1.-smoothstep(.01,.57,reveal.x))*(1.-smoothstep(0.,.5,reveal.y));
 vec2 ph=screen+.013*drift;
 float mask=exp(-dot(ph,ph)*1.38);
 float neb=nebula(vec2(ph.x-1.,ph.y)+.014*drift);
 vec3 bg=vec3(.0019,.0039,.0101)+vec3(.010,.026,.047)*mask;
 float dust=exp(-sq((ph.x*.64-ph.y-.04+.034*sin(ph.x*4.+.5))*4.5));
 float dust2=exp(-sq((ph.x*.74-ph.y+.052)*2.));
 vec3 tint=mix(vec3(.101,.224,.39),vec3(.263,.216,.195),smoothstep(-.2,.7,ph.x));
 bg+=tint*(dust*.31+dust2*.17)*(.20+.80*mask)*neb*neb*1.8;
 float c=.112+.888*pow(facing,1.5);
 vec3 blue=mix(vec3(.044,.261,.787),vec3(.17,.56,1.),facing);
 vec3 aura=blue*(.13*exp(-air*4.1)+.38*exp(-air*19.)+1.36*exp(-air*123.))*c;
 aura+=vec3(.46,.68,.80)*exp(-air*67.)*pow(facing,12.);
 vec2 s=p-1.002*normalize(sun.xy);
 float sunrise=exp(-dot(s,s)*11.5);
 aura+=vec3(.095,.285,.45)*sunrise;
 float e=exp(-abs(s.y)*210.-abs(s.x)*5.5);
 aura+=vec3(.16,.396,.66)*e;
 aura*=skyAir*smoothstep(.984,1.007,r);
 bg+=aura;
 bg+=vec3(.012,.046,.09)*exp(-r*r*1.36)*reveal.x;
 bg+=vec3(.013,.029,.048)*exp(-r*r*.91)*reveal.y;
 bg*=1.-.73*lens.w*(1.-smoothstep(lens.z-1.,lens.z+2.,distance(gl_FragCoord.xy,lens.xy)));
 frag=vec4(bg,1.);
}