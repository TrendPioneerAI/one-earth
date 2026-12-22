#version 300 es
precision highp float;
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
uniform vec2 res,drift;
uniform float phase;
out vec2 xy;
flat out vec4 ink;
void main(){
 float h=min(res.x,res.y),k=max(.76,pow(h/890.,.58));
 vec2 uv=a.xy+.0102*(b.w+.17)*drift;
 vec2 p=uv*h;
 float m=.82+.18*sin(phase*(.28+.62*a.z)+b.w*62.);
 xy=vec2((gl_VertexID&1)==0?-3.:3.,(gl_VertexID&2)==0?-3.:3.);
 float r=a.z*k;
 ink=vec4(b.rgb*a.w*m,1.);
 gl_Position=vec4((p+xy*r)*2./res,0.,1.);
}