const el=id=>document.getElementById(id);
const encoder=new TextEncoder();
const bytes=s=>encoder.encode(s);
const decode64=s=>{
  const raw=atob(s), out=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
  return out;
};
function readKit(){
  const files=JSON.parse(el('earth-files').textContent);
  const cfg=JSON.parse(files['recipe.json']);
  const raw=JSON.parse(el('assets').textContent);
  raw.icon=document.querySelector('link[rel=icon]').getAttribute('href').split(',')[1];
  raw.poster=el('poster').getAttribute('src').split(',')[1];
  return {files,cfg,raw}
}
const hashText=async buf=>{
  if(!globalThis.crypto?.subtle)return '';
  const h=await globalThis.crypto.subtle.digest('SHA-256',buf);
  return Array.from(new Uint8Array(h),c=>c.toString(16).padStart(2,'0')).join('');
};
function rebuild(a,n=3){
  return bytes(compose(k=>a.files[k],k=>a.raw[k],a.cfg,n));
}
function save(data,type,name){
  const file=data instanceof Blob?data:new Blob([data],{type});
  const href=URL.createObjectURL(file),a=document.createElement('a');
  a.href=href;a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),45000)
}
// A small ZIP writer. All entries are stored uncompressed so the eight
// original resources can be reproduced offline without any codec library.
function zipProject(kit){
  const table=new Uint32Array(256);
  for(let i=0;i<256;i++){
    let v=i;
    for(let bit=0;bit<8;bit++)v=(v&1)?(0xedb88320^(v>>>1)):(v>>>1);
    table[i]=v>>>0;
  }
  const crc32=data=>{
    let x=0xffffffff;
    for(let i=0;i<data.length;i++)x=table[(x^data[i])&255]^(x>>>8);
    return (~x)>>>0
  };
  const local=[],central=[];let cursor=0,tail=0;
  function entry(name,data){
    if(!/^(?:(?:src|art)\/)?[A-Za-z0-9_-]+\.[a-z0-9]+$/.test(name))throw Error('Invalid project filename');
    const key=bytes(name),crc=crc32(data);
    const header=(dir)=>{
      const n=dir?46:30,b=new Uint8Array(n+key.length),v=new DataView(b.buffer);
      const u16=(i,x)=>v.setUint16(i,x,true),u32=(i,x)=>v.setUint32(i,x,true);
      u32(0,dir?0x02014b50:0x04034b50);
      let p=4;
      if(dir){u16(p,20);p+=2;u32(42,cursor)}
      u16(p,20);u16(p+2,0x800);u16(p+4,0);u16(p+6,0);
      u16(p+8,((2026-1980)<<9)+(12<<5)+22);
      u32(p+10,crc);u32(p+14,data.length);u32(p+18,data.length);
      u16(p+22,key.length);b.set(key,n);return b
    };
    const a=header(false),b=header(true);
    local.push(a,data);central.push(b);
    cursor+=a.length+data.length;tail+=b.length;
  }
  for(const [key,val] of Object.entries(kit.files))entry(key,bytes(val));
  for(const [key,file] of Object.entries(kit.cfg.art))entry(file,decode64(kit.raw[key]));
  const end=new Uint8Array(22),v=new DataView(end.buffer);
  v.setUint32(0,0x06054b50,true);
  v.setUint16(8,central.length,true);v.setUint16(10,central.length,true);
  v.setUint32(12,tail,true);v.setUint32(16,cursor,true);
  return new Blob([...local,...central,end],{type:'application/zip'})
}
let verified=false,checking=false;
function notice(text,bad=false){
  el('saveStatus').textContent=text;
  el('saveStatus').classList.toggle('fault',bad)
}
async function verifyOnce(){
  if(verified||checking)return;
  checking=true;
  try{
    const kit=readKit(),view=rebuild(kit);
    const actual=await hashText(view);
    if(view.byteLength!==kit.cfg.bytes||(actual&&actual!==kit.cfg.sha256))throw Error('Mismatch');
    const msg=actual?'重建通过 · 与原版逐字节一致':'文件长度一致 · 请用源码包核验 SHA-256';
    el('checked').textContent=msg;
    el('checkMark').classList.add(actual?'valid':'partial');
    el('digestText').textContent=(actual?'实测 SHA-256  ':'参考 SHA-256  ')+(actual||kit.cfg.sha256);
    el('byteCount').textContent=view.byteLength.toLocaleString('en-US')+' 字节';
    el('downloadOriginal').disabled=false;el('exportKit').disabled=false;el('downloadTrial').disabled=false;
    verified=true
  }catch(e){
    el('checked').textContent='未通过校验，请重新取得完整的教学文件';
    el('checkMark').classList.add('fault');
    notice('未生成下载。可以对照原文件检查素材是否缺失。',true)
  }finally{checking=false}
}
function deliver(type){
  if(!verified)return;
  try{
    const kit=readKit();
    if(type==='files'){
      save(zipProject(kit),'application/zip','One-Earth-source.zip');
      notice('已请求保存源码包。解压后先读 README.md，再用 Python 或 Node 构建。')
    }else{
      const trial=type==='trial',n=trial?4:3;
      save(rebuild(kit,n),'text/html;charset=utf-8',trial?'一眼地球·四臂实验.html':'一眼地球.html');
      notice(trial?'已请求保存四臂实验版。打开后按 S，和原版并排比较。':'已请求保存原版。用浏览器打开，断网也能播放。')
    }
  }catch(e){notice('浏览器无法完成导出。请保存教学 HTML，再用桌面浏览器打开。',true)}
}
