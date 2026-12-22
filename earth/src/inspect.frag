#version 300 es
precision highp float;
in vec2 xy;
flat in vec4 ink;
flat in float traceWeight;
uniform vec4 lens;
out vec4 frag;
void main(){
 float q=dot(xy,xy);
 float f=max(.0,exp2(-.72134752*q)-.009);
 float alpha=min(.997,f*ink.a);
 vec3 rgb=ink.rgb;
 if(lens.w>0.){
    float clip=1.-smoothstep(lens.z-1.,lens.z+1.,length(gl_FragCoord.xy-lens.xy));
    float outline=1.-smoothstep(.13,max(.184,.79*fwidth(q)),abs(q-3.21));
    float core=1.-smoothstep(.009,.086,q);
    float debug=mix(outline*.61,1.,core)*traceWeight*lens.w;
    rgb=mix(rgb,vec3(.807,.951,1.),debug);
    alpha=max(alpha,debug)*clip;
 }
 frag=vec4(rgb*alpha,alpha);
}