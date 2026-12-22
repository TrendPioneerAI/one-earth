// No network and no dependency on a GPU driver. The software path uses a
// cached spherical atlas and rasterizes the active splats to ImageData.
// All input, interaction and camera state is shared with the WebGL path.
class SoftRenderer {
 constructor(canvas,m){
   this.canvas=canvas;this.m=m;this.webgl=false;this.passNo=0;
   this.ctx=canvas.getContext('2d',{alpha:false});
   this.w=4096;this.h=2048;this.width=0;this.height=0;
   this.ramp=Float32Array.from({length:581},(_,i)=>max(0,exp(-i/128)-.009));
   this.attrs=this.sample(m.source);
 }
 sample(src){
   const w=this.w,h=this.h,n=w*h;
   const scratch=document.createElement('canvas');
   scratch.width=w;scratch.height=h;
   const c=scratch.getContext('2d',{willReadFrequently:true});
   function rgba(source){
     c.drawImage(source,0,0,w,h);
     return c.getImageData(0,0,w,h).data;
   }
   function gray(source){
     const a=rgba(source),o=new Uint8Array(n);
     for(let i=0;i<n;i++)o[i]=a[i*4];
     return o;
   }
   const a=rgba(src.day),cloud=gray(src.cloud),night=gray(src.night),height=gray(src.height);
   const l=n*4;
   for(let j=0,i=0;i<n;i++,j+=4){
     const m=cloud[i]/255,thin=m*m*.78;
     const gradient=((height[i+w+1]||0)-(height[i-w-1]||0))*.0072;
     const rel=1+cut(gradient,-.45,.49);
     const elev=height[i]*.10;
     if(a[j]+.56*a[j+1]-.38*a[j+2]<15){
       a[j]=3+.067*a[j+2];a[j+1]=18+.39*a[j+2]+.24*a[j+1];a[j+2]=39+.846*a[j+2]+.27*a[j+1];
     }else{
       a[j]=a[j]*1.07*rel+elev;a[j+1]=a[j+1]*1.126*rel+elev;a[j+2]=a[j+2]*1.15*rel+elev;
     }
     a[j]=lerp(a[j],239,thin);a[j+1]=lerp(a[j+1],247,thin);a[j+2]=lerp(a[j+2],255,thin);
     a[j+3]=max(0,night[i]-4);
   }
   scratch.width=scratch.height=1;
   return a;
 }
 size(w,h){
    if(this.width===w&&this.height===h)return;
    const c=this.ctx;
    this.width=this.canvas.width=w;this.height=this.canvas.height=h;
    this.image=c.createImageData(w,h);this.output=new Uint32Array(this.image.data.buffer);
    this.bg=this.output.slice();this.buf=this.output;this.key='';this.bKey='';
    this.surf=new Uint32Array(w*h);this.shade=new Uint8Array(w*h*4);this.packed=new Uint32Array(this.shade.buffer);this.skyPixels=null;this.iris=null;
    this.map=new Uint32Array(w*h);this.saved=new Uint32Array(w*h);this.sealID=null;this.lensKey=null;
    this.key='';this.bKey='';this.kernels=this.makeKernels();
 }
 // Analytic inverse of the 2x2 screen covariance, evaluated on a bounded tile.
 spot(x,y,a,b,c,d,R,G,B,alpha,add=0){
    const W=this.width,H=this.height;
    let u=a*a+c*c+.135,v=b*b+d*d+.135,q=a*b+c*d,det=u*v-q*q;
    const rx=2.81*sqrt(u),ry=2.81*sqrt(v);
    const left=max(0,Math.ceil(x-rx)),high=min(W-1,floor(x+rx));
    const lower=max(0,Math.ceil(y-ry)),upper=min(H-1,floor(y+ry));
    if(left>high||lower>upper)return;
    const A=v*64/det,C=u*64/det,Y=-128*q/det,lut=this.ramp,out=this.buf;
    for(let j=lower;j<=upper;j++){
       let dy=j-y,m=dy*dy*C,p=dy*Y,ii=j*W+left;
       for(let i=left;i<=high;i++,ii++){
         const dx=i-x,t=(m+dx*(p+dx*A))|0;
         if(t>=574)continue;
         const o=out[ii],k=lut[t]*alpha,k2=add?1:1-k;
         const r=min(255,(o&255)*k2+R*k)|0,g=min(255,((o>>8)&255)*k2+G*k)|0,b0=min(255,((o>>16)&255)*k2+B*k)|0;
         out[ii]=0xff000000|b0<<16|g<<8|r;
       }
    }
 }
 makeKernels(){
   const list=[],stride=this.width;
   for(let u of [.435,.625,.837,1.042,1.325,1.67])for(let j=0;j<8;j++){
      const theta=PI*j/8,a=cos(theta),b=sin(theta);
      for(let v of [.54,.87])for(let j=0;j<4;j++)for(let i=0;i<4;i++){
         const k=[],op=[];
         for(let y=-4;y<=5;y++)for(let x=-4;x<=5;x++){
            const r=x-(i+.5)/4,s=y-(j+.5)/4;
            let t=(sq(r*a+s*b)/(u*u+.129)+sq(s*a-r*b)/(u*u*v*v+.129));
            if(t<6.25){k.push(y*stride+x);op.push(exp(-.5*t))}
         }
         list.push({k:new Int32Array(k),a:new Float32Array(op)})
      }
   }
   return list;
 }
 kernel(x,y,s,angle,ratio,R,G,B,alpha){
    let W=this.width,i=x|0,j=y|0;
    if(i<5||j<5||i>=W-6||j>=this.height-6)return;
    const level=s<.53?0:s<.73?1:s<.94?2:s<1.18?3:s<1.49?4:5;
    const id=(level<<8)|((round(angle*8/PI)&7)<<5)|(ratio>.68?16:0)|(((y-j)*4|0)<<2)|((x-i)*4|0);
    const table=this.kernels[id],k=table.k,weights=table.a,out=this.buf;
    let n=i+W*j;
    for(let z=0;z<k.length;z++){
       const idx=n+k[z],v=out[idx],q=alpha*weights[z],a=1-q;
       out[idx]=0xff000000|(min(255,(v&255)*a+q*R)|0)|(min(255,(v>>8&255)*a+q*G)<<8)|(min(255,(v>>16&255)*a+q*B)<<16)
    }
 }
 sparkle(f){
   const A=f.emblem,p=this.m.grains,u=f.unit;
   const cx=this.width*.5,cy=this.height-f.center[1],beam=1.66*sin(f.time*.54);
   for(let i=0;i<p.length;i+=16*23){
     const x=p[i+8],y=p[i+9],z=p[i+10];
     const v=A[0]*x+A[3]*y+A[6]*z,w=A[1]*x+A[4]*y+A[7]*z,r=A[2]*x+A[5]*y+A[8]*z;
     const b=max(0,1-abs(v+w*.28-beam)*1.46,f.pointer[2]*exp(-8.7*(sq(v-(f.pointer[0]-cx)/u)+sq(w-(f.pointer[1]-f.center[1])/u)))),flash=pow(.5+.5*cos(p[i+6]*34+f.time*2.51),10);
     const k=b*(.073+.73*flash);
     if(k<.048)continue;
     const t=D*u/(D-r);
     this.spot(cx+t*v,cy-t*w,.008*u+.45,0,0,.006*u+.44,255,230,182,k,1)
   }
 }
 sky(f){
    const {center,unit:U}=f,{width:W,height:H}=this,m=this.m;
    const id=round(U)+','+round(center[1])+','+round(f.reveal[0]*13)+','+round(f.reveal[1]*13)+','+round(f.reveal[3]*16);
    if(id===this.bKey)return;
    if(this.skyPixels&&(f.reveal[0]>.75||f.reveal[1]>.45)){if(this.bKey!=='sky'){this.bg.set(this.skyPixels);this.bKey='sky'}return}
    this.bKey=id;this.buf=this.bg;const W2=center[0],H2=H-center[1],dot=m.stars;
    const mode=f.reveal,fade=(1-smooth(.035,.75,mode[0]))*(1-smooth(.01,.45,mode[1]));
    const airy=(1-smooth(.05,.48,mode[0]))*(1-smooth(.0,.39,mode[1]));
    const base=this.iris;
    if(base&&mode[3]>.999&&U/base.unit>.6&&U/base.unit<1.55){
       this.bg.set(this.skyPixels);
       if(fade>.002||airy>.002)this.compositeSky(base,U,H2,fade,airy);
       this.buf=this.output;return;
    }
    if(!this.skyPixels){
      this.bg.fill(0xff090401);
      for(let i=0;i<dot.length;i+=8){
       const u=W*.5+dot[i]*min(W,H),v=H*.5-dot[i+1]*min(W,H);
       if(u<0||u>W||v<0||v>H)continue;
       this.spot(u,v,dot[i+2],0,0,dot[i+2],240*dot[i+4],245*dot[i+5],255*dot[i+6],dot[i+3],1);
      }
      this.skyPixels=this.bg.slice();
      this.halo=new Float32Array(8194);
      for(let i=0;i<4097;i++){
        const d=i/6100;
        this.halo[i*2]=.12*exp(-d*5.5)+.46*exp(-d*26)+1.21*exp(-d*113);
        this.halo[i*2+1]=.51*exp(-d*62)
      }
    }else this.bg.set(this.skyPixels);
    const bake=!this.iris&&mode[0]===0&&mode[1]===0&&mode[3]>.999&&state.z===1;
    if(airy>.01){
     const minX=max(0,floor(W2-1.65*U)),maxX=min(W,Math.ceil(W2+1.65*U)),inv=1/U;
     const coeff=this.halo,src=this.bg,X=f.sun[0],Y=f.sun[1];
     for(let j=max(0,floor(H2-1.64*U));j<min(H,H2+1.64*U);j++){
       const y=(H2-j)*inv,yy=y*y,v=y*Y,invY=12*sq(y-.36);
       for(let i=minX;i<maxX;i++){
         const x=(i-W2)*inv,r2=x*x+yy;
         if(r2<1.006009||r2>2.6896)continue;
         const r=sqrt(r2),z=max(0,((r-1.008)*6100)|0)*2,g=max(0,(x*X+v)/r),g2=g*g,g4=g2*g2;
         const glow=(.14+.86*g2)*coeff[z]*airy;
         const h=12*sq(x+.926)+invY;
         const a=(coeff[z+1]*g4*g4*g2*g+(h<6?.39*exp(-h):0))*airy;
         const k=j*W+i,p=src[k];
         src[k]=0xff000000|min(255,(p&255)+48*glow+94*a)|min(255,(p>>8&255)+139*glow+170*a)<<8|min(255,(p>>16&255)+255*glow+253*a)<<16;
       }
     }
    }
    const glow=bake?this.bg.slice():null;
    const data=m.detail;
    if(fade*mode[3]>.002){
     for(let i=m.lamps*16;i<data.length;i+=16){
        const z=data[i+2],size=U*D/(D-z),x=W2+data[i]*size,y=H2-data[i+1]*size;
        const b=data[i+4],sx=cos(b),sy=sin(b),s=size*data[i+8],t=size*data[i+9];
        const w=smooth(.41,.79,data[i+5]+data[i+6]*.14);
        const l=.64+.36*data[i+6];
        const a=fade*mode[3]*data[i+10]*(data[i+3]===1?.6:.388)*l;
        this.spot(x,y,s*sx,-s*sy,t*sy,t*sx,112+w*142,173+w*12,255-w*151,a,1);
     }
    }
    if(bake){
      const glints=this.bg.slice();
      for(let i=0;i<glints.length;i++){glints[i]-=glow[i];glow[i]-=this.skyPixels[i]}
      this.iris={unit:U,y:H2,glints,glow}
    }
    this.buf=this.output;
 }
 // During the reveal, resample stationary CPU layers instead of splatting
 // both eye arcs again for every change in opacity. Stars remain fixed.
 compositeSky(eye,U,cy,fade,airy){
    const W=this.width,H=this.height,glow=eye.glow,arcs=eye.glints,out=this.bg;
    const a=round(256*fade),b=round(256*airy),sc=eye.unit/U;
    const x0=max(0,Math.ceil(W*.5-min(2.45*U,W*.5/sc))),x1=W-x0;
    const y0=max(0,floor(cy-1.74*U)),y1=min(H,Math.ceil(cy+1.74*U));
    if(sc===1&&cy===eye.y){
      for(let k=y0*W;k<y1*W;k++){
        const r=arcs[k],s=glow[k];if(!(r|s))continue;
        out[k]+=(((r&0xff00ff)*a>>>8)&0xff00ff)+(((s&0xff00ff)*b>>>8)&0xff00ff)
                 +(((r&0xff00)*a>>>8)&0xff00)+(((s&0xff00)*b>>>8)&0xff00)
      }
      return
    }
    for(let y=y0;y<y1;y++){
       const v=round(eye.y+(y-cy)*sc);
       if(v<0||v>=H)continue;
       const shift=v*W;let xsrc=W*.5+(x0-W*.5)*sc+.5;
       for(let i=y*W+x0,end=y*W+x1;i<end;i++,xsrc+=sc){
          const at=shift+(xsrc|0),q=arcs[at],r=glow[at];
          if(!(q|r))continue;
          const c=out[i];
          const R=(c&255)+(((q&255)*a+(r&255)*b)>>>8);
          const G=(c>>8&255)+(((q>>8&255)*a+(r>>8&255)*b)>>>8);
          const B=(c>>16&255)+(((q>>16&255)*a+(r>>16&255)*b)>>>8);
          out[i]=0xff000000|min(255,R)|min(255,G)<<8|min(255,B)<<16
       }
    }
 }
 // The sphere and its illumination are invariant under user rotation.
 // Store the view-space shading in a compact LUT. Evaluate the texture
 // chart accurately at the limb and poles, interpolate short runs inside.
 lighting(sun){
   if(this.light)return;
   const N=1024,K=500,M=512,T=this.light=new Uint32Array(N*N);
   for(let y=0;y<N;y++){
     const v=(y-M)/K;
     for(let i=0;i<N;i++){
       const a=(i-M)/K,rr=v*v+a*a;
       if(rr>1.01671)continue;
       const nz=(rr/D+sqrt(max(0,1-rr*(1-1/(D*D)))))/(1+rr/(D*D));
       const nx=a*(1-nz/D),ny=v*(1-nz/D);
       const light=nx*sun[0]+ny*sun[1]+nz*sun[2],day=smooth(-.095,.21,light);
       const t=1-cut((nz*D-1)/sqrt(D*D+1-2*D*nz)),l=t*t*t;
       const r=round(214*(.055+(.325+.71*sqrt(max(0,light)))*day));
       const g=round(255*(.31+.69*day)*l);
       const b=round(255*(1-smooth(-.16,.035,light)));
       const h=max(0,-.62*nx+.24*ny+.744*nz),h2=h*h,h4=h2*h2,h16=h4*h4*h4*h4;
       const q=round(174*h16*h16*h16*h16*h16*h4*h2+56*l*l*l);
       T[y*N+i]=r|g<<8|b<<16|q<<24
     }
   }
   for(let i=1024;i<T.length-1024;i++)if(!T[i])T[i]=i%1024<512?T[i+1]:T[i-1];
 }
 chart(f){
   const {width:W,height:H}=this,{unit:U,world:m,sun,center}=f;
   const id=U.toFixed(2)+','+center[1].toFixed(2)+','+m[5].toFixed(5)+','+m[4].toFixed(5);
   if(this.key===id)return;
   this.key=id;this.lighting(sun);
   const light=this.light,rgba=this.packed;
   let n=0;
   const A=rot(.383+state.tilt,0,-.155);
   const mid=H-center[1],cx=center[0]-.5,inv=1/U,steps=U>350?14:U>220?9:6;
   const S=this.surf,V=this.map,s0=1/(1+1/(D*D)),s1=1-1/(D*D);
   const ay=min(H,Math.ceil(mid+1.009*U)),ys=500*inv,sub=4096/TAU;
   for(let y=max(0,floor(mid-1.009*U));y<ay;y++){
     const v=(mid-y-.5)*inv,v2=v*v;
     if(v2>1.01671)continue;
     const lo=sqrt(1.01671-v2)*U,r=min(W-1,floor(cx+lo)),l=max(0,Math.ceil(cx-lo));
     const row=(round(512+500*v)<<10)+512;
     const x1=A[1]*v,y1=A[4]*v,z1=A[7]*v;
     let x=l,u=0,t=0;
     let i=x;
     while(i<=r){
       const a=(i-cx)*inv,rr=v2+a*a;
       const nz=(rr/D+sqrt(max(0,1-rr*s1)))*s0,d=1-nz/D;
       const xx=(a*A[0]+x1)*d+nz*A[2],yy=(a*A[3]+y1)*d+nz*A[5],zz=(a*A[6]+z1)*d+nz*A[8];
       const uu=2048+sub*atan2(xx,zz),vv=cut(1024-sub*Math.asin(cut(yy,-1,1)),0,2047.9999);
       if(i>x){
         const ds=i-x;
         const delta=uu-u,du=(delta>2048?delta-4096:delta< -2048?delta+4096:delta)/ds,dv=(vv-t)/ds;
         let q=(x-cx)*ys+.5;
         for(;x<i;x++,q+=ys){
           S[n]=x+y*W;V[n]=(t<<12)|(floor(u)&4095);rgba[n]=light[row+floor(q)];
           n++;u+=du;t+=dv
         }
       }
       if(i===r){
          S[n]=x+y*W;V[n]=(vv<<12)|((uu|0)&4095);rgba[n]=light[row+round((x-cx)*ys)];n++;break;
       }
       u=uu;t=vv;
       const run=abs(yy)>.987||rr>1.003?1:abs(yy)>.91||rr>.91?3:steps;
       i+=min(r-i,run)
     }
   }
   this.length=n;
 }
 planet(f,alpha){
   this.chart(f);
   const s=this.shade,d=this.output,a=this.attrs,w=this.map,out=this.surf,N=this.length;
   const angle=1.79-state.yaw-state.spin;
   const offset=angle*4096/TAU;
   const shift=floor(offset),frac=offset-shift;
   const z=1/(1+exp((1-2*frac)*2.06));
   for(let k=0;k<N;k++){
     const i=out[k],p=w[k],x=p+shift;
     const j=((p&~4095)|(x&4095))<<2,j1=((p&~4095)|((x+1)&4095))<<2;
     const key=k*4;
     const l=s[key]/214,t=s[key+1],urban=s[key+2]/255,glare=s[key+3]*(a[j]<35?1:.14);
     const city=(a[j+3]+(a[j1+3]-a[j+3])*z)*urban;
     let r=(a[j]+(a[j1]-a[j])*z)*l+.16*t+.71*glare+2.36*city+1;
     let g=(a[j+1]+(a[j1+1]-a[j+1])*z)*l+.51*t+.91*glare+1.38*city+5;
     let b=(a[j+2]+(a[j1+2]-a[j+2])*z)*l+.88*t+glare+.51*city+11;
     d[i]=0xff000000|(min(255,b)*alpha<<16)|(min(255,g)*alpha<<8)|(min(255,r)*alpha|0);
   }
 }
 elements(f){
   const {world:A,emblem:B,center,unit:U,lens:L,reveal,sun}=f;
   const W=this.width,H=this.height,s=reveal[0],m=reveal[1],lens=L[3]>.001;
   const x0=center[0],y0=H-center[1];
   const a=this.attrs,data=this.m.grains,baseStep=this.m.step;
   const front=1-smooth(.01,.33,s+m);
   const lift=smooth(.12,1,s),sw=sin(m*PI);
   if(lens){
    const aa=L[3],out=this.buf,v=1-aa;
    for(let j=max(0,floor(H-L[1]-L[2]));j<min(H,H-L[1]+L[2]);j++){
      const dx=sqrt(max(0,L[2]*L[2]-sq(H-j-L[1])));
      for(let i=max(0,floor(L[0]-dx));i<min(W,L[0]+dx);i++){
        const idx=j*W+i,h=out[idx];
        out[idx]=0xff000000|((h&255)*v+4*aa)|(((h>>8&255)*v+8*aa)<<8)|(((h>>16&255)*v+14*aa)<<16)
      }
    }
   }
   const mag=lens?cut(L[2]*.092/(U*baseStep),2.43,13):1;
   const intro=smooth(.0,.26,s),liftWave=smooth(.045,.31,s);
   const swirl=smooth(.18,1,sw)*sw*(1-reveal[2]);
   const uv=smooth(.25,1,sw)*sw;
   // A progressive, spatially interleaved subset while the software renderer
   // is in motion. The lens and the settled mark use all their source points.
   const jump=lens?1:m>.001?(m>=.999&&!f.active?1:f.active?4:state.playing?3:1):1;
   const grow=jump===4?1.53:jump===3?1.41:1;
   for(let i=0;i<data.length;i+=16*jump){
     const x=data[i],y=data[i+1],z=data[i+2];
     const u=A[0]*x+A[3]*y+A[6]*z,r=A[1]*x+A[4]*y+A[7]*z,t=A[2]*x+A[5]*y+A[8]*z;
     if(t<.074&&m<.002&&(lens||s<.48))continue;
     const p=data[i+6],g=data[i+7],f0=data[i+12],k=data[i+13];
     let sx=u,sy=r,sz=t;
     let gx=data[i+8],gy=data[i+9],gz=data[i+10];
     const c=(floor(data[i+5]*2048)*4096+floor(data[i+4]*4096))*4;
     if(m>0){
       const b=B[0]*gx+B[3]*gy+B[6]*gz,h=B[1]*gx+B[4]*gy+B[7]*gz,v=B[2]*gx+B[5]*gy+B[8]*gz;
       const q=m+(p-.5)*.32*sw;
       sx=lerp(u,b,q);sy=lerp(r,h,q);sz=lerp(t,v,q)+sw*(g-.5)*.76;
       if(sw>.01){
          const twist=sw*(1-.74*reveal[2])*(2.25-1.48*(sx*sx+sy*sy)),co=cos(twist),si=sin(twist);
          const j=sx*co-sy*si;
          sy=(sx*si+sy*co)*(1+.12*sw)+j*.23*sw;
          sx=j*(1+.24*sw)+data[i+14]*sw*.13;
          const spiral=swirl;
          const radius=.065+1.887*pow(max(.0001,k),.759);
          const init=floor(f0*3)*(TAU/3)+.17*f.time;
          const pitch=init+5.38-2.72*radius+sw*1.019+.19*sin(6*radius+init);
          const soft=.09+.522*pow(p,2.64),arg=pitch+soft*data[i+14]*1.45;
          const mass=radius+soft*.31*(g-.5),ax=mass*cos(arg),ay=mass*sin(arg);
          const bx=ax-.214*ay,by=.192*ax+.598*ay,bz=.767*ay+(g-.5)*(.153+.39*soft);
          sx=lerp(sx,B[0]*bx+B[3]*by+B[6]*bz,spiral);
          sy=lerp(sy,B[1]*bx+B[4]*by+B[7]*bz,spiral);
          sz=lerp(sz,B[2]*bx+B[5]*by+B[8]*bz,spiral);
       }
     }else if(!lens){
        const q=1.015+lift*(.20*data[i+14]+k*k*k*k*.54);
        const l=.246*lift*sin(9.8*y+1.8*x+f.time*.28);
        sx=sx*q+t*l;sy=sy*q+.077*lift*g;sz=sz*q-u*l;
     }
     let wave=0;
     if(s>.04&&m<.05&&!lens&&f.pointer[2]>.001){
       const dx=sx*D/(D-sz)-(f.pointer[0]-x0)/U,dy=sy*D/(D-sz)-(f.pointer[1]-center[1])/U;
       const r=dx*dx+dy*dy;
       if(r<.55){
         wave=f.pointer[2]*exp(-r*11.36)*liftWave;
         const d=wave/sqrt(r+.0001);
         sx+=d*(dx*(.175+.172*k)-dy*.081);sy+=d*(dy*(.175+.172*k)+dx*.081);sz+=wave*.34
       }
     }
     const sc=D*U/(D-sz),px=x0+sx*sc,py=y0-sy*sc;
     const cx=lens?L[0]+(px-L[0])*mag:px,cy=lens?H-L[1]+(py-H+L[1])*mag:py;
     if(lens&&sq(cx-L[0])+sq(cy+L[1]-H)>sq(L[2]))continue;
     if(cx<0||cx>W||cy<0||cy>H)continue;
     const brightness=smooth(-.08,.43,u*sun[0]+r*sun[1]+t*sun[2]),J=a[c+3]*2.11*(1-brightness);
     const l=(.21+.9*brightness)*(.87+.23*p);
     let R=a[c]*l+J+13,G=a[c+1]*l+J*.56+24,Hue=a[c+2]*l+J*.28+48;
     let opacity=intro*(t<.065?.19:.84);
     let size=baseStep*sc*mag*(.31+.107*f0+front*.098),angle=data[i+14]*.75+.24*sin(y*12),ratio=.49;
     if(lens){opacity=.83*L[3];size*=.55}
     else if(m>0){
       const v=cos(gx*2.6+gy*1.76+B[2]),e=.59+.408*v*v+.57*exp(-data[i+11]*.51);
       const mix=smooth(-1.,1.23,gx);
       R=lerp(R,110+155*mix,m)*e;G=lerp(G,183+10*mix,m)*e;Hue=lerp(Hue,255-mix*137,m)*e;
       opacity=lerp(opacity,.83,m)*(1-.49*sw);
       size=lerp(min(1.2,size),min(2.57,baseStep*sc*.431),m)*(1.-.47*sw);ratio+=m*.39;
       if(sw>.001){
         angle+=sw*atan2(sy,sx);
         const mix=smooth(.48,.83,f0),t=uv;
         R=lerp(R,78+172*mix,t);G=lerp(G,174+30*p,t);Hue=lerp(Hue,249-168*mix,t)
       }
     }
     if(wave>.001){size*=1+wave;R+=156*wave;G+=138*wave;Hue+=102*wave}
     if(opacity<.003)continue;
     if(!lens&&(m<.998||f.active)){this.kernel(cx,cy,min(size*grow,1.57),angle,ratio,R,G,Hue,min(.98,opacity*(jump>1?1.38:1)));continue}
     const a1=cos(angle)*size,b1=sin(angle)*size;
     this.spot(cx,cy,a1,b1,-b1*ratio,a1*ratio,R,G,Hue,opacity);
   }
 }
 draw(f){
   this.sky(f);this.output.set(this.bg);
   const [s,m]=f.reveal,L=f.lens;
   const k=(1-smooth(.02,.29,s))*(1-smooth(.0,.28,m));
   if(k>.001)this.planet(f,k);
   if(m>.9999){
      const k=f.emblem.map(a=>round(a*5000)).join(',')+'-'+round(f.unit*50);
      if(this.sealID!==k||this.preview&&!f.active){
        this.elements(f);this.sealID=k;this.saved.set(this.output);this.preview=f.active;
      }else this.output.set(this.saved);
      this.sparkle(f);
   }else if(s>.002||m>.002||L[3]>.001)this.elements(f);
   this.ctx.putImageData(this.image,0,0);
   if(L[3]>.003){
      this.ctx.strokeStyle='rgba(223,239,255,'+L[3]*.74+')';
      this.ctx.lineWidth=1.2;this.ctx.beginPath();this.ctx.arc(L[0],this.height-L[1],L[2],0,TAU);this.ctx.stroke()
   }
   this.passNo++
 }
}