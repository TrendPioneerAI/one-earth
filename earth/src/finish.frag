#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D map,glow,haze;
uniform vec2 res,center;
uniform vec4 lens;
uniform float unit;
float noise(vec2 v){return fract(52.982*fract(dot(v,vec2(.06711056,.00583715))));}
void main(){
 vec3 a=texture(map,uv).rgb;
 vec3 b=texture(glow,uv).rgb;
 vec3 c=texture(haze,uv).rgb;
 a+=((1.-a)*.9+.10)*(b*.218+c*.304);
 // A gentle shoulder for stars and narrow highlights. Never blur the dark field.
 vec2 d=uv-.5;
 a*=1.-.39*dot(d,d);
 a+=vec3(noise(gl_FragCoord.xy)-.46)*(.9/255.);
 if(lens.w>0.){
    vec2 r=gl_FragCoord.xy-lens.xy;
    float edge=abs(length(r)-lens.z),ang=atan(r.y,r.x);
    float ring=(1.-smoothstep(.42,1.58,edge))*.63;
    float ticks=smoothstep(.99947,.99998,cos(ang*4.))*(1.-smoothstep(6.,9.,edge));
    ticks=max(ticks,smoothstep(.18,.98,cos(ang*72.))*smoothstep(0.,1.,length(r)-lens.z-2.)*(1.-smoothstep(4.,6.,edge))*.39);
    a=mix(a,vec3(.89,.942,1.),max(ring,ticks)*lens.w);
 }
 frag=vec4(a,1.);
}