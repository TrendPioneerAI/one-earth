// Covariance C=A*A^T is represented by the three oriented 3-D axes in A.
// Apply the projection Jacobian and a pixel variance, then factor the 2x2
// screen covariance to draw a parallelogram enclosing the 3-sigma ellipse.
void skip(){gl_Position=vec4(-3.,-3.,0.,1.);ink=vec4(0.);xy=vec2(0.);}
void project(vec3 c,vec3 a,vec3 b,vec3 k,vec3 color,float alpha,float variance,vec2 offset,float magnify){
  float s=unit*D/(D-c.z);
  vec2 q=c.xy/(D-c.z);
  vec3 u=(vec3(a.x,b.x,k.x)+q.x*vec3(a.z,b.z,k.z))*s*magnify;
  vec3 v=(vec3(a.y,b.y,k.y)+q.y*vec3(a.z,b.z,k.z))*s*magnify;
  float aa=dot(u,u),ab=dot(u,v),bb=dot(v,v);
  float det=max(1.e-10,aa*bb-ab*ab);
  aa+=variance;bb+=variance;
  float ax=sqrt(aa),ay=ab/ax,by=sqrt(max(.000001,bb-ay*ay));
  float aae=sqrt(det/max(.000001,aa*bb-ab*ab));
  xy=vec2((gl_VertexID&1)==0?-3.:3.,(gl_VertexID&2)==0?-3.:3.);
  vec2 px=center+offset+c.xy*s*magnify+vec2(ax*xy.x,ay*xy.x+by*xy.y);
  gl_Position=vec4(px*2./res-1.,0.,1.);
  ink=vec4(color,alpha*(.59+.41*aae));
}