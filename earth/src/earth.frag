#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 frag;
uniform sampler2D dayTex,cloudTex,reliefTex,lightTex;
uniform mat3 world;
uniform vec2 res, center;
uniform vec3 sun;
uniform float unit, phase, cloudShift;
uniform vec4 reveal, lens;
const float D=7.8, PI=3.14159265359, TAU=6.28318530718;
const float rad=1.0083207;
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float yOf(vec3 c){return dot(c,vec3(.25,.61,.14));}
// A spatially indexed surface field. At a given LOD, each texel holds
// the albedo of one 3-D Gaussian. Reconstruct centers and its three axes
// locally in the ENU frame. Only visit the support around the visible hit.
// Mapping a ray to that chart is much cheaper than sorting the entire planet.
struct Grain{vec3 c;float w;float z;};
Grain grain(ivec2 coord,vec2 off,int lev,ivec2 sz,vec3 metric,vec2 Z){
  float d=metric.x*off.x*off.x+metric.z*off.y*off.y+metric.y*off.x*off.y;
  coord=ivec2((coord.x+sz.x)%sz.x,clamp(coord.y,0,sz.y-1));
  vec3 C=texelFetch(dayTex,coord,lev).rgb;
  return Grain(C,exp2(-.72134752*d),dot(Z,off));
}
void order(inout Grain a,inout Grain b){
  if(a.z<b.z){Grain t=a;a=b;b=t;}
}
vec3 gatherField(vec2 co,vec3 surf,vec3 east,vec3 south,float cl,int lev,float mu,vec3 V){
  ivec2 sz=textureSize(dayTex,lev);
  vec2 t=co*vec2(sz)-.5, a=fract(t);
  ivec2 k=ivec2(floor(t));
  // Perspective differential of 3-D principal axes, in screen pixels.
  float f=unit*D/(D-surf.z),pitch=TAU/float(sz.x);
  vec2 ratio=surf.xy/(D-surf.z);
  vec2 u=(east.xy+ratio*east.z)*(pitch*cl*f);
  vec2 v=(south.xy+ratio*south.z)*(pitch*f);
  vec2 w=(surf.xy+ratio*surf.z)*(pitch*f*.128);
  float su=.246,sv=.216;
  float A=su*sq(u.x)+sv*sq(v.x)+sq(w.x)+.055;
  float B=su*u.x*u.y+sv*v.x*v.y+w.x*w.y;
  float C=su*sq(u.y)+sv*sq(v.y)+sq(w.y)+.055;
  mat2 inv=mat2(C,-B,-B,A)/max(1.e-12,A*C-B*B);
  vec3 M=vec3(dot(u,inv*u),2.*dot(u,inv*v),dot(v,inv*v));
  vec2 Z=vec2(dot(east,V)*cl,dot(south,V));
  Grain a0=grain(k,-a,lev,sz,M,Z);
  Grain a1=grain(k+ivec2(1,0),vec2(1.,0.)-a,lev,sz,M,Z);
  Grain a2=grain(k+ivec2(0,1),vec2(0.,1.)-a,lev,sz,M,Z);
  Grain a3=grain(k+ivec2(1),vec2(1.)-a,lev,sz,M,Z);
  // Sort the four overlapping kernels. Soft optical weights keep the
  // filtered opaque surface stable when the sampling level changes.
  order(a0,a1);order(a2,a3);order(a0,a2);order(a1,a3);order(a1,a2);
  vec4 weight=vec4(a0.w,a1.w,a2.w,a3.w);
  vec3 trans=1.-.28*weight.xyz;
  weight.yzw*=vec3(trans.x,trans.x*trans.y,trans.x*trans.y*trans.z);
  return (a0.c*weight.x+a1.c*weight.y+a2.c*weight.z+a3.c*weight.w)/max(.001,dot(weight,vec4(1.)));
}
void main(){
  vec2 p=(gl_FragCoord.xy-center)/unit;
  float rr=dot(p,p);
  if(rr>1.01672)discard;
  float l=distance(lens.xy,gl_FragCoord.xy);
  float inspect=(1.-smoothstep(lens.z-2.,lens.z+2.,l))*lens.w;
  float dense=(1.-smoothstep(.02,.29,reveal.x))*(1.-smoothstep(.0,.28,reveal.y));
  if(dense<.001||inspect>.999)discard;
  // Analytic lookup of a tile of centers on the near hemisphere.
  float z=(rr/D+sqrt(max(0.,1.-rr*(1.-1./(D*D)))))/(1.+rr/(D*D));
  vec3 n=normalize(vec3(p*(1.-z/D),z));
  vec3 local=transpose(world)*n;
  float cl=max(.00001,length(local.xz));
  vec3 V=normalize(vec3(0.,0.,D)-n);
  float mu=sat(dot(n,V)), limb=1.-mu;
  vec3 east=world*vec3(local.z/cl,0.,-local.x/cl);
  vec3 south=cross(east,n);
  vec2 co=vec2(.5+atan(local.x,local.z)/TAU,.5-asin(clamp(local.y,-1.,1.))/PI);
  float level=clamp(log2(float(textureSize(dayTex,0).x)/(TAU*unit*1.28)) + .48*(1.-mu),0.,4.);
  int low=int(floor(level));
  vec3 albedo=gatherField(co,n,east,south,cl,low,mu,V);
  vec3 coarse=gatherField(co,n,east,south,cl,low+1,mu,V);
  vec3 base=mix(albedo,coarse,smoothstep(.12,.92,fract(level)));
  vec3 soft=textureLod(dayTex,co,level+1.6).rgb;
  base=max(vec3(0.),base+.55*(base-soft));
  float land=smoothstep(.025,.136,base.r+.56*base.g-.38*base.b);
  float elev=textureLod(reliefTex,co,max(0.,level-.92)).r;
  float hStep=exp2(max(0.,level-1.1))/4096.;
  vec2 d=vec2(hStep,hStep*2.);
  float hx=textureLod(reliefTex,co+d.xy*vec2(1.,0.),max(0.,level-1.)).r-textureLod(reliefTex,co-d.xy*vec2(1.,0.),max(0.,level-1.)).r;
  float hy=textureLod(reliefTex,co+d.xy*vec2(0.,1.),max(0.,level-1.)).r-textureLod(reliefTex,co-d.xy*vec2(0.,1.),max(0.,level-1.)).r;
  float rel=clamp(-(hx*dot(sun,east)+hy*dot(sun,south))*2.95,-.5,.49);
  float ldot=dot(sun,n), day=smoothstep(-.105,.23,ldot), lit=sqrt(max(0.,ldot));
  float twilight=exp(-sq((ldot-.024)*8.4));
  float frost=smoothstep(.46,.73,elev+rel*.16);
  vec3 rock=base*vec3(1.07,1.126,1.145);
  rock=rock*(1.+rel)+vec3(.046,.048,.055)*elev;
  rock=mix(rock,vec3(.9,.91,.94)*(1.+rel*.67),frost*.42);
  vec3 water=vec3(.007,.067,.137)+vec3(.062,.38,.90)*base.b+base.g*vec3(.08,.39,.55);
  vec3 ground=mix(water,rock,land);
  vec3 spec=normalize(V+sun);
  float glint=pow(max(.0,dot(n,spec)),91.)*(1.-land);
  float lowSun=smoothstep(.01,.26,ldot);
  vec3 light=mix(vec3(1.1,.64,.37),vec3(.995,1.,1.),lowSun);
  vec3 noon=(ground*(.394+.71*lit)+vec3(.002,.026,.064))*light;
  noon+=vec3(.45,.61,.82)*glint;
  vec3 dark=vec3(.004,.014,.037)+ground*vec3(.042,.067,.115);
  float city=textureLod(lightTex,co,max(level-.58,0.)).r;
  float halo=textureLod(lightTex,co,level+1.64).r;
  float urban=1.-smoothstep(-.16,.053,ldot);
  vec3 cities=vec3(.96,.548,.157)*max(.0,city-.017)*1.37+vec3(.624,.261,.073)*sqrt(max(0.,halo-.018))*.59;
  vec2 cuv=co-vec2(cloudShift,.0);
  float cloudLOD=clamp(level-2.,.0,4.);
  float cld=textureLod(cloudTex,cuv,cloudLOD).r;
  float shade=textureLod(cloudTex,cuv+vec2(dot(east,sun)/max(.23,cl)*.0018,dot(south,sun)*.0034),cloudLOD+.23).r;
  float vapor=smoothstep(.12,.95,cld);
  float ridge=clamp(cld-shade,-.33,.58);
  vec3 cloud=mix(vec3(.037,.075,.135),light*(.635+.45*lit+.45*ridge),day);
  vec3 col=mix(dark,noon*(1.-shade*shade*.30),day)+twilight*vec3(.082,.042,.038);
  col=mix(col,cloud,vapor*(.27+.52*day));
  col+=cities*urban*(1.-.55*vapor);
  float rim=pow(limb,3.);
  col+=vec3(.072,.32,.68)*rim*(.31+.67*day);
  col+=mix(vec3(.104,.233,.425),vec3(.47,.72,.96),day)*pow(limb,9.);
  float edgeSun=pow(max(0.,dot(normalize(p+1.e-6),normalize(sun.xy))),18.);
  col+=vec3(.22,.44,.56)*edgeSun*pow(limb,1.53);
  col=mix(col,vec3(.012,.023,.042),.01);
  float a=smoothstep(0.,1.2,(rad-length(p))*unit)*dense*(1.-inspect);
  frag=vec4(col*a,a);
}