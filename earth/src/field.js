'use strict';
const $=s=>document.getElementById(s),PI=Math.PI,TAU=2*PI;
const {min,max,sqrt,cos,sin,abs,round,floor,hypot,exp,pow,atan2}=Math;
const cut=(x,l=0,h=1)=>max(l,min(x,h)),lerp=(x,y,k)=>x+(y-x)*k,sq=x=>x*x;
const smooth=(a,b,t)=>{let x=cut((t-a)/(b-a));return x*x*(3-2*x)};
const vec=(m,a)=>[m[0]*a[0]+m[3]*a[1]+m[6]*a[2],m[1]*a[0]+m[4]*a[1]+m[7]*a[2],m[2]*a[0]+m[5]*a[1]+m[8]*a[2]];
const mul=(a,b)=>[...vec(a,b.slice(0,3)),...vec(a,b.slice(3,6)),...vec(a,b.slice(6,9))];
const rx=a=>[1,0,0, 0,cos(a),sin(a), 0,-sin(a),cos(a)];
const ry=a=>[cos(a),0,-sin(a), 0,1,0, sin(a),0,cos(a)];
const rz=a=>[cos(a),sin(a),0, -sin(a),cos(a),0, 0,0,1];
const rot=(x,y,z)=>mul(rz(z),mul(rx(x),ry(y)));
const D=7.8;
const randFor=seed=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
async function unpack(s){
 const raw=atob(s),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes;
}
function picture(data,kind='jpeg'){
 const img=new Image();
 img.src='data:image/'+kind+';base64,'+data;
 return img.decode().then(async()=>{
    if(compact&&img.width>4096&&(navigator.deviceMemory||4)<=4&&typeof createImageBitmap==='function'){
      try{return await createImageBitmap(img,{resizeWidth:4096,resizeHeight:2048,resizeQuality:'high'})}catch{}
    }
    return img;
 });
}
function unpackWorker(){
 return "const {min,max,sqrt,cos,sin,abs,round,floor,hypot,exp,pow,atan2}=Math;const PI=Math.PI,TAU=2*PI,D=7.8;"+
 ['cut','lerp','sq','smooth','randFor'].map((key,i)=>'const '+key+'='+[cut,lerp,sq,smooth,randFor][i].toString()+';').join('')+
 makeNoise.toString()+'\n'+makeField.toString()+
 "\nself.onmessage=function(e){const d=makeField(e.data.data,e.data.small);delete d.source;self.postMessage(d,[d.stars.buffer,d.noise.buffer,d.grains.buffer,d.filigree.buffer,d.detail.buffer])};";
}
async function prepareGrains(eye,lights,small){
 const data={eye,lights};
 let worker,url,timer;
 try{
    url=URL.createObjectURL(new Blob([unpackWorker()],{type:'text/javascript'}));
    worker=new Worker(url);
    return await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('Worker stalled')),8200);
      worker.onerror=e=>{e.preventDefault();reject(Error(e.message))};
      worker.onmessage=e=>resolve(e.data);
      worker.postMessage({data,small})
    });
 }catch{
    return makeField(data,small);
 }finally{
    clearTimeout(timer);worker?.terminate();if(url)URL.revokeObjectURL(url)
 }
}
async function loadData(small){
 const source=$('assets');
 const d=JSON.parse(source.textContent);
 source.remove();
 const assembly=Promise.all([unpack(d.eye),unpack(d.lights)]).then(([a,b])=>prepareGrains(a,b,small));
 const [field,day,height,night,cloud]=await Promise.all([
   assembly,picture(d.day),picture(d.height,'png'),picture(d.night),picture(d.cloud)
 ]);
 field.source={day,height,night,cloud};
 return field;
}
function makeNoise(){
 const n=512,b=new Uint8Array(n*n*4),rand=randFor(237946462);
 for(let k=0;k<4;k++){
   let size=(1<<((k+1)%4+3)),f=new Float32Array(n*n);
   for(let s=size;s<=512;s*=2){
     const map=Float32Array.from({length:s*s},rand),weight=pow(size/s,.68)*.41;
     for(let j=0;j<n;j++){
       let y=j*s/n,p=floor(y)*s,q=(p+s)%(s*s),v=smooth(0,1,y%1);
       for(let i=0;i<n;i++){
         let x=i*s/n,r=floor(x),t=(r+1)%s,u=smooth(0,1,x%1);
         f[j*n+i]+=weight*lerp(lerp(map[p+r],map[p+t],u),lerp(map[q+r],map[q+t],u),v);
       }
     }
   }
   for(let i=0;i<f.length;i++)b[i*4+k]=round(cut((f[i]-.51)*1.65+.48)*255);
 }
 return b;
}
function makeField(source,small){
 const rng=randFor(630802),bell=()=>rng()+rng()+rng()-1.5;
 const eye=source.eye;
 function mark(x,y){
   const i=(round(y)-380)*512+round(x)-284;
   return i>=0 && i<163840 && (eye[i>>3]>>(i&7)&1);
 }
 const ink=[],edge=[];
 const hi=new Float32Array(404),lo=hi.slice(),hin=hi.slice(),lin=hi.slice();
 for(let x=338;x<742;x++){
    let a=390,b=697;
    while(a<540&&!mark(x,a))a++;
    while(b>540&&!mark(x,b))b--;
    let c=a,d=b;
    while(c<540&&mark(x,c))c++;
    while(d>540&&mark(x,d))d--;
    if(x>=466&&x<=488){c=a+34-(x-466)*.07;d=b-33+(x-466)*.06}
    const j=x-338;
    hi[j]=a;hin[j]=c;lo[j]=b>540?b:569;lin[j]=b>540?d:569;
    for(let y=400;y<680;y++){
      if(!mark(x,y))continue;
      const k=(x-284)+(y-380)*512;
      ink.push(k);
      if(!mark(x-1,y)||!mark(x+1,y)||!mark(x,y-1)||!mark(x,y+1))edge.push(k);
    }
 }
 // Squared distance to the exact logo silhouette, used as a bevel on the solid.
 const dt=new Float32Array(512*320);
 for(let i of ink)dt[i]=60;
 for(let i of ink)dt[i]=min(dt[i-512]+1,dt[i-1]+1,dt[i-513]+1.414,dt[i-511]+1.414,dt[i]);
 for(let j=ink.length-1;j>=0;j--){
    const i=ink[j];
    dt[i]=min(dt[i+512]+1,dt[i+1]+1,dt[i+513]+1.414,dt[i+511]+1.414,dt[i]);
 }
 const stars=new Float32Array((small?9700:17300)*8);
 for(let i=0;i<stars.length;){
   const x=(rng()-.5)*4.4,y=rng()<.34?x*.651+.13*bell():(rng()-.5)*4.2;
   const u=rng(),t=pow(rng(),8),a=.38+.43*pow(rng(),5),b=(.095+.74*t)*(.72+.28*rng());
   stars[i++]=x;stars[i++]=y;stars[i++]=a;stars[i++]=b;
   stars[i++]=.55+.5*u;stars[i++]=.745+.19*u;stars[i++]=1.091-.31*u;stars[i++]=rng();
 }
 const detail=new Float32Array(16*210000);
 let n=0;
 function add(x,y,z,k,a,b,c,d,e,f,g,h,q,r,s,t){
   let i=n++*16;
   detail[i]=x;detail[i+1]=y;detail[i+2]=z;detail[i+3]=k;
   detail[i+4]=a;detail[i+5]=b;detail[i+6]=c;detail[i+7]=d;
   detail[i+8]=e;detail[i+9]=f;detail[i+10]=g;detail[i+11]=h;
   detail[i+12]=q;detail[i+13]=r;detail[i+14]=s;detail[i+15]=t;
 }
 const lights=source.lights;
 for(let j=0;j<lights.length;j+=4){
   const id=lights[j]+lights[j+1]*256+lights[j+2]*65536+((lights[j+3]&1)*16777216);
   const f=(lights[j+3]&254)/255;
   if(small&&f<.44)continue;
   const u=((id%8192+.5)/8192-.5)*TAU,v=(.5-((id>>13)+.5)/4096)*PI;
   const s=cos(v);
   add(s*sin(u),sin(v),s*cos(u),0,f,rng(),rng(),0,1,.58+.353*f,.19+.45*f,1,0,0,0,0);
 }
 const lamps=n;
 function path(a,x){
   let q=0;
   for(let k=-4;k<=4;k++){
     const i=cut(x+k-338,0,402.999),j=floor(i);
     q+=(5-abs(k))*lerp(a[j],a[j+1],i-j);
   }
   return q/25;
 }
 // Long, anisotropic Gaussians follow the two original eyelids. The spread
 // and depth of the filaments vary by strand, with no stroked SVG overlay.
 const ratio=2.067/202;
 for(let side=0;side<=1;side++){
   const a=side?lo:hi,b=side?lin:hin,sign=side?-1:1;
   const bands=small?40:66,steps=small?226:328;
   const curve=(x,v)=>lerp(path(a,x),path(b,x),v);
   for(let j=0;j<bands;j++){
     let pass=(j+.5)/bands,offset=bell(),k=rng();
     if(j%11===0)pass=j%22===0?.02:.964;
     const bright=(j%11===0?.82:.082+.53*pow(rng(),4))*(.6+.40*abs(pass*2-1));
     for(let i=0;i<steps;i++){
       const t=(i+.35*rng())/steps,x=339+401*t,u=t*2-1;
       const v=pass+.155*sin(pass*5.23+5.82*t+side*.91)+.042*offset+.007*bell();
       const y=curve(x,v);
       const z=.49*sign*(v-.5)-.18*sin(t*TAU+side)+.066*offset+.035;
       const px=(x-539.5)*ratio,py=(539.5-y)*ratio;
       const ang=atan2(curve(x-2,v)-curve(x+2,v),4);
       const len=(401/steps)*ratio/(max(.54,cos(ang)));
       const width=(.00074+.0013*rng())*(j%11===0?1.22:1.);
       add(px*(1-z/D),py*(1-z/D),z,1,ang,t,k,side,
            len*.724,width,bright*(.72+.28*rng()),pass,rng(),offset,0,0);
     }
   }
   const total=small?8800:17400;
   for(let j=0;j<total;j++){
     const t=rng(),x=341+397*t,u=t*2-1,v=rng();
     const depth=bell(),warm=rng(),p=pow(rng(),4);
     const scatter=bell()*(.092+p*.550)*(.42+.58*(1-u*u));
     const az=atan2(curve(x-2,v)-curve(x+2,v),4);
     const px=(x-539.5)*ratio-sin(az)*scatter+bell()*.048;
     const py=(539.5-curve(x,v))*ratio+cos(az)*scatter;
     const z=depth*(.36+p*.62)+.15*sign*(v-.5);
     const w=.00077+.00255*pow(rng(),6);
     add(px*(1-z/D),py*(1-z/D),z,2,az,t,warm,side,
         w*(1.18+2.8*pow(rng(),8)),w,.1+.92*pow(rng(),2.7),v,rng(),p,scatter,0);
   }
 }
 // Trace the silhouette of the binary artwork. Tangent-aligned micro-splats
 // polish the rim; a smaller number float just off the bevel.
 const ribbons=n,segments=new Map();
 const edgePair=(a,b)=>segments.set(a,b);
 for(const h of edge){
   const x=h&511,y=h>>9,j=y*513+x;
   if(!dt[h-512])edgePair(j,j+1);
   if(!dt[h+1])edgePair(j+1,j+514);
   if(!dt[h+512])edgePair(j+514,j+513);
   if(!dt[h-1])edgePair(j+513,j);
 }
 const outlines=[];
 while(segments.size){
   let j=segments.keys().next().value,loop=[];
   while(segments.has(j)){
      loop.push([j%513-256,160-floor(j/513)]);
      const next=segments.get(j);segments.delete(j);j=next;
   }
   if(loop.length<14)continue;
   const M=loop.length;
   let pts=loop.map((v,i)=>{
      let x=0,y=0;
      for(let k=-3;k<=3;k++){const p=loop[(i+M+k)%M];x+=p[0]*(4-abs(k));y+=p[1]*(4-abs(k))}
      return [x/16,y/16]
   });
   for(let i=0;i<M;i++){
      let v=pts[i],a=pts[(i-2+M)%M],b=pts[(i+2)%M];
      const theta=atan2(b[1]-a[1],b[0]-a[0]),w=sin(theta),h=-cos(theta);
      const X=v[0]*ratio,Y=v[1]*ratio;
      outlines.push([X,Y,theta]);
      for(let j=0;j<5;j++){
        const inset=[.002,.0125,.0157,.041,.001][j];
        const z=(j===4?-.076:.023+.019*min(j,1))+.036*cos(X*1.67+Y*.83);
        const s=1-z/D;
        add((X+inset*w)*s,(Y+inset*h)*s,z,3,theta,i/M,.2+.8*rng(),j,
             .0073,j===1?.0039:.00171,[.83,.23,.53,.13,.31][j],rng(),rng(),0,0,0);
      }
   }
 }
 for(let k=0;k<(small?6200:18200);k++){
   const a=outlines[floor(rng()*outlines.length)];
   if(!a)break;
   const u=rng(),w=.017+.295*u**2.94;
   const x=a[0]+w*bell(),y=a[1]+w*bell(),z=.048+w*bell();
   const b=rng();
   add(x*(1-z/D),y*(1-z/D),z,4,a[2],u,b,rng(),.0018+.003*b**6,.0013+.0028*b**5,.075+.805*rng()**3,rng(),rng(),0,0,0);
 }
 const filigree=detail.slice(ribbons*16,n*16);
 n=ribbons;
 if(n*16>detail.length)throw Error('Detail field overflow');
 // The same stratified 3-D samples used for the optical loupe and expanded
 // view contract into the actual brand mark. A randomized low-discrepancy
 // permutation interleaves the two hemispheres without uploading each frame.
 const bands=small?253:385,step=PI/bands;
 const grains=new Float32Array((round(4*bands*bands/PI)+1024)*16);
 let m=0;
 for(let row=0;row<bands;row++){
    const lat=(.5-(row+.5)/bands)*PI;
    const count=max(2,round(cos(lat)*bands*2)),start=rng();
    for(let j=0;j<count;j++){
       let u=(j+start+.68*(rng()-.5))/count;
       u-=floor(u);
       const v=(row+.5+.67*(rng()-.5))/bands;
       const lon=(u-.5)*TAU,phi=(.5-v)*PI,mag=cos(phi);
       const f=rng(),g=rng(),p=rng(),k=m*16;
       grains[k]=sin(lon)*mag;grains[k+1]=sin(phi);grains[k+2]=cos(lon)*mag;grains[k+3]=step;
       grains[k+4]=u;grains[k+5]=v;grains[k+6]=f;grains[k+7]=g;
       const contour=g>.922;
       const table=contour?edge:ink;
       const idx=table[floor(((m*.61803398875+.842)%1)*table.length)];
       const ax=(idx%512-255.5+rng()-.5)*ratio,ay=(159.5-(idx>>9)+rng()-.5)*ratio;
       const h=dt[idx],nz=1-sq(max(0,1-h/6));
       const depth=p<.18?-.086*rng():.034*nz+.005*bell();
       const z=depth+.036*cos(ax*1.67+ay*.83);
       grains[k+8]=ax*(1.-z/D);grains[k+9]=ay*(1.-z/D);grains[k+10]=z;grains[k+11]=h;
       grains[k+12]=p;grains[k+13]=rng();grains[k+14]=bell();grains[k+15]=rng();
       m++;
    }
 }
 if(m*16>grains.length)throw Error('Field overflow');
 return {stars,filigree,noise:makeNoise(),detail:detail.subarray(0,16*n),grains:grains.subarray(0,m*16),lamps,n,m,step,source};
}