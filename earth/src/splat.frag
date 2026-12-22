#version 300 es
precision highp float;
in vec2 xy;
flat in vec4 ink;
out vec4 frag;
void main(){
  float q=dot(xy,xy);
  float f=max(.0,exp2(-.72134752*q)-.009);
  float alpha=min(.997,f*ink.a);
  frag=vec4(ink.rgb*alpha,alpha);
}