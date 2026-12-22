#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D map;
uniform vec2 stride;
uniform float gate;
void main(){
 vec3 a=texture(map,uv).rgb*.227027;
 a+=.316216*(texture(map,uv+stride*1.384615).rgb+texture(map,uv-stride*1.384615).rgb);
 a+=.070270*(texture(map,uv+stride*3.230769).rgb+texture(map,uv-stride*3.230769).rgb);
 float br=max(a.x,max(a.y,a.z));
 a*=mix(1.,smoothstep(.20,.82,br),gate);
 frag=vec4(a,1.);
}