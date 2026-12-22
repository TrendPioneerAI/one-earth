class OpticalRenderer {
 static schedule(gl){
  const out={};
  gl.getExtension('KHR_parallel_shader_compile');
  const compile=(type,src,name)=>{
    const sh=gl.createShader(type);
    gl.shaderSource(sh,src);gl.compileShader(sh);

    return sh;
  };
  const link=(v,f,custom=null)=>{
    const h=gl.createProgram();
    const vs=compile(gl.VERTEX_SHADER,shaders[v],v),fs=compile(gl.FRAGMENT_SHADER,custom||shaders[f],f);
    gl.attachShader(h,vs);gl.attachShader(h,fs);gl.linkProgram(h);
    return {h,vs,fs,v,f};
  };
  out.space=link('screen.vert','space.frag');
  out.terrain=link('screen.vert','earth.frag');
  out.stars=link('stars.vert','splat.frag');
  const clipped=shaders['splat.frag'].replace('out vec4 frag;','out vec4 frag;uniform vec4 lens;').replace('float alpha=', 'if(lens.w>0.)f*=mix(1.,smoothstep(lens.z-1.,lens.z+1.,length(gl_FragCoord.xy-lens.xy)),lens.w);float alpha=');
  out.filaments=link('dust.vert','splat.frag',clipped);
  out.points=link('splat.vert','inspect.frag');
  out.tone=link('screen.vert','finish.frag');
  out.gaussian=link('screen.vert','glow.frag');
  gl.flush();
  return out;
 }
 constructor(canvas,gl,m,programs){
  this.canvas=canvas;this.g=gl;this.m=m;this.width=0;this.height=0;this.webgl=true;
  const links=programs||OpticalRenderer.schedule(gl);
  for(const name of Object.keys(links)){
    const {h,vs,fs,v,f}=links[name];
    if(!gl.getProgramParameter(h,gl.LINK_STATUS))throw Error(v+' '+f+' '+gl.getShaderInfoLog(vs)+' '+gl.getShaderInfoLog(fs)+' '+gl.getProgramInfoLog(h));
    gl.deleteShader(vs);gl.deleteShader(fs);
    const p={h};
    const n=gl.getProgramParameter(h,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++){
      const k=gl.getActiveUniform(h,i).name;p[k]=gl.getUniformLocation(h,k);
    }
    this[name]=p;
  }
  const T=gl.TEXTURE_2D;
  const texture=(mip=false,wrap=false,tile=false)=>{
    const id=gl.createTexture();gl.bindTexture(T,id);
    gl.texParameteri(T,gl.TEXTURE_WRAP_S,wrap?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(T,gl.TEXTURE_WRAP_T,tile?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return id;
  };
  const source=m.source;
  const lim=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  this.mapLimit=min(lim,source.day.width);
  function atlas(img,mono){
    const t=texture(true,true);
    let s=img;
    if(img.width>lim){
      const c=document.createElement('canvas');
      c.width=lim;c.height=lim/2;
      c.getContext('2d').drawImage(img,0,0,lim,lim/2);
      s=c;
    }
    if(mono)gl.texImage2D(T,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,s);
    else gl.texImage2D(T,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,s);
    gl.generateMipmap(T);
    return t;
  }
  this.noise=texture(true,true,true);
  gl.texImage2D(T,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,m.noise);gl.generateMipmap(T);
  this.day=atlas(source.day,false);this.night=atlas(source.night,true);this.cloud=atlas(source.cloud,true);this.heightField=atlas(source.height,true);
  this.targets=[1,3,3,9,9].map(q=>({q,t:texture(),fb:gl.createFramebuffer()}));
  gl.bindTexture(T,null);
  const field=(data,stride)=>{
    let vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    for(let i=0;i<stride/4;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,4,gl.FLOAT,false,stride*4,i*16);gl.vertexAttribDivisor(i,1);
    }
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
    return {vao,n:data.length/stride};
  };
  this.dots=field(m.stars,8);this.eye=field(m.detail,16);this.outline=field(m.filigree,16);this.grain=field(m.grains,16);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.DITHER);gl.clearColor(0,0,0,1);
  this.passNo=0;
  const setup=(p,names)=>{
    gl.useProgram(p.h);
    names.forEach((k,i)=>{if(p[k])gl.uniform1i(p[k],i)});
  };
  setup(this.space,['noiseTex']);
  setup(this.terrain,['dayTex','lightTex','cloudTex','reliefTex']);
  setup(this.points,['dayTex','lightTex','cloudTex','reliefTex']);
  setup(this.gaussian,['map']);setup(this.tone,['map','glow','haze']);
  const err=gl.getError();if(err)throw Error('Unable to allocate 3D field '+err);
 }
 size(w,h){
  if(w===this.width&&h===this.height)return;
  const g=this.g;
  this.canvas.width=this.width=w;this.canvas.height=this.height=h;
  g.activeTexture(g.TEXTURE0);
  for(const a of this.targets){
   a.w=Math.ceil(w/a.q);a.h=Math.ceil(h/a.q);
   g.bindTexture(g.TEXTURE_2D,a.t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,a.w,a.h,0,g.RGBA,g.UNSIGNED_BYTE,null);
   g.bindFramebuffer(g.FRAMEBUFFER,a.fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,a.t,0);
   if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Unable to allocate target');
  }
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindTexture(g.TEXTURE_2D,null);
 }
 draw(f){
  const g=this.g,W=this.width,H=this.height;
  const [main,mx,mid,bx,big]=this.targets;
  const screen=()=>g.drawArrays(g.TRIANGLES,0,3);
  const splats=(a,k)=>{g.bindVertexArray(a.vao);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,k||a.n);g.bindVertexArray(null)};
  const use=(n,id)=>{g.activeTexture(g.TEXTURE0+n);g.bindTexture(g.TEXTURE_2D,id)};
  const target=t=>{g.bindFramebuffer(g.FRAMEBUFFER,t?t.fb:null);g.viewport(0,0,t?t.w:W,t?t.h:H)};
  const state=p=>{
    g.useProgram(p.h);
    if(p.res)g.uniform2f(p.res,W,H);
    if(p.unit)g.uniform1f(p.unit,f.unit);
    if(p.phase)g.uniform1f(p.phase,f.time);
    if(p.cloudShift)g.uniform1f(p.cloudShift,f.shift);
    if(p.center)g.uniform2fv(p.center,f.center);
    if(p.drift)g.uniform2fv(p.drift,f.drift);
    if(p.sun)g.uniform3fv(p.sun,f.sun);
    if(p.reveal)g.uniform4fv(p.reveal,f.reveal);
    if(p.pointer)g.uniform4fv(p.pointer,f.pointer);
    if(p.lens)g.uniform4fv(p.lens,f.lens);
    if(p.world)g.uniformMatrix3fv(p.world,false,f.world);
    if(p.wing)g.uniformMatrix3fv(p.wing,false,f.wing);
    if(p.emblem)g.uniformMatrix3fv(p.emblem,false,f.emblem);
  };
  const x=f.reveal[0],y=f.reveal[1],look=f.lens[3]>.0001;
  target(main);g.disable(g.BLEND);
  state(this.space);use(0,this.noise);screen();
  g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);
  state(this.stars);splats(this.dots);
  use(0,this.day);use(1,this.night);use(2,this.cloud);use(3,this.heightField);
  g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);
  if(x<.291&&y<.281){
    const r=f.unit*1.01+2;
    g.enable(g.SCISSOR_TEST);
    g.scissor(floor(f.center[0]-r),floor(f.center[1]-r),Math.ceil(r*2)+2,Math.ceil(r*2)+2);
    state(this.terrain);screen();g.disable(g.SCISSOR_TEST);
  }
  if(x>.002||y>.002||look){
    state(this.points);splats(this.grain);
  }
  if(y<.42&&x<.74){
    g.blendFunc(g.ONE,g.ONE);
    state(this.filaments);splats(this.eye,(f.reveal[3]<.001||x>.737)?this.m.lamps:0);
  }
  if(y>.677){
    g.blendFunc(g.ONE,g.ONE);
    state(this.filaments);splats(this.outline)
  }
  g.disable(g.BLEND);
  const b=this.gaussian;g.useProgram(b.h);
  const blur=(src,dst,u,v,first)=>{
    target(dst);use(0,src.t);g.uniform1f(b.gate,first?1:0);g.uniform2f(b.stride,u/W,v/H);screen();
  };
  const scale=cut(min(W,H)/934,.84,2.4);
  blur(main,mx,scale*2.23,0,true);blur(mx,mid,0,scale*2.23);
  blur(mid,bx,9.7*scale,0);blur(bx,big,0,9.7*scale);
  target(null);state(this.tone);use(0,main.t);use(1,mid.t);use(2,big.t);screen();
  this.passNo++;
 }
}