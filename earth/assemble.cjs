'use strict';
// Render the portable release from source text + Base64 payloads.
// No dependent project paths, software packages, network or asset generator.
function compose(read, data, manifest, arms=3){
  const tune=(s,find,repl)=>{
    if(!s.includes(find)||s.indexOf(find)!==s.lastIndexOf(find))throw Error('Cannot find a unique arm count in this version');
    return s.replace(find,()=>repl);
  };
  const text=name=>{
    let s=read('src/'+name).trim();
    if(arms!==3){
      if(![2,4].includes(arms)) throw Error('Choose 2, 3 or 4');
      if(name==='splat.vert') s=tune(s,'floor(r*3.)*(TAU/3.)','floor(r*'+arms+'.)*(TAU/'+arms+'.)');
      if(name==='soft.js') s=tune(s,'floor(f0*3)*(TAU/3)','floor(f0*'+arms+')*(TAU/'+arms+')');
    }
    return s;
  };
  const shaders={},maps={};
  for (const file of manifest.shaders)
    shaders[file]=text(file).replace('#include <projection>',()=>text('project.glsl'));
  for(const key of manifest.maps) maps[key]=data(key);
  return text('shell.html')
    .split('__ICON__').join(data('icon'))
    .replace('/*TYPES*/',()=>manifest.styles.map(text).join('\n'))
    .replace('/*APP*/',()=>manifest.scripts.map(text).join('\n'))
    .replace('__SHADERS__',()=>JSON.stringify(shaders))
    .replace('__MAPS__',()=>JSON.stringify(maps))
    .replace('__POSTER__',()=>'data:image/webp;base64,'+data('poster'));
}
if(typeof module!=='undefined'&&module.exports)module.exports=compose;
