'use strict';
// Build a self-contained offline HTML from the actual renderer, original assets and interactive lesson.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const at=(p)=>fs.readFileSync(path.join(__dirname,p));
const get=f=>at(f==='assemble.cjs'?'earth/assemble.cjs':'lab/'+f).toString('utf8');
const produce=require('./earth/assemble.cjs');
const files={},manifest=JSON.parse(at('earth/recipe.json'));
const source=['shell.html',...manifest.styles,...manifest.scripts,...manifest.shaders,'project.glsl'];
for(const key of [...source.map(n=>'src/'+n),'recipe.json','assemble.cjs','build.cjs','build.py','README.md'])files[key]=at('earth/'+key).toString('utf8');
const orig=produce(k=>files[k],k=>at('earth/'+manifest.art[k]).toString('base64'),manifest);
assert.equal(sha(orig),manifest.sha256,'Unexpected reference source. To build your own variation run node earth/build.cjs --custom.');
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c').replaceAll('>','\\u003e');
const insert=(s,token,replacement)=>{
 assert(s.includes(token)&&s.indexOf(token)===s.lastIndexOf(token),'non-unique source marker '+token.slice(0,48));
 return s.replace(token,()=>replacement)
};
// Runtime patching is confined to the teaching page. The archive uses the stock sources.
let page=orig;
page=insert(page,'</head>',get('metadata.html')+'\n</head>');
page=insert(page,'<title>一眼地球 · Zenth ｜ AI眼界 × 地球 Online</title>','<title>一眼地球 · 复现实验室 ｜ AI眼界 × 地球 Online</title>');
page=insert(page,'<head>','<head>\n<!-- 一眼地球 · 复现实验室 | UTF-8. The JSON element earth-files holds plain source files. The element assets holds the six Base64 maps. Read the icon and poster data URLs separately. recipe.json maps those 8 keys to filenames. Documentation is in README.md. -->');
page=insert(page,'</head>','<style>\n'+get('lesson.css')+'\n</style>\n</head>');
page=insert(page,'<button id="about"',get('entry.html')+'\n  <button id="about"');
page=insert(page,'<script id="assets"',get('lesson.html')+'\n<script id="assets"');
page=insert(page,' source.remove();',' // The in-memory atlas is also the offline project archive.');
page=insert(page,"if(e.ctrlKey||e.altKey||e.metaKey||$('notes').open)return;","if(e.ctrlKey||e.altKey||e.metaKey||$('notes').open||$('study').open)return;");
page=insert(page,"if(p.phase)g.uniform1f(p.phase,f.time);","if(p.phase)g.uniform1f(p.phase,f.time);\n    if(p.armCount)g.uniform1f(p.armCount,lessonArms);");
page=insert(page,'const init=floor(f0*3)*(TAU/3)+.17*f.time;','const init=floor(f0*lessonArms)*(TAU/lessonArms)+.17*f.time;');
page=insert(page,'const shaders=','let lessonArms=3;\nconst shaders=');
const shaderJson=page.match(/const shaders=(\{.+\});\r?\n/);
assert(shaderJson);
const inputs=JSON.parse(shaderJson[1]);
inputs['splat.vert']=insert(inputs['splat.vert'],'uniform float unit,phase;','uniform float unit,phase,armCount;');
inputs['splat.vert']=insert(inputs['splat.vert'],'floor(r*3.)*(TAU/3.)','floor(r*armCount)*(TAU/armCount)');
page=insert(page,shaderJson[1],JSON.stringify(inputs));
page=insert(page,'<p>想象一粒有颜色的半透明椭球，中心浓，边缘淡。换个角度看，它投下的椭圆也跟着变化。许多这样的椭圆前后叠在一起，就有了眼前这颗地球。这种画法叫三维高斯泼溅（3DGS）。</p>','<p>先用影像和高程画出完整地球。按住放大或进入拆解，便能看见程序生成的三维高斯椭球。它们投影成中心浓、边缘淡的椭圆，再按透明度叠加。这件作品借用了 3DGS 的投影与混合方法。</p>');
page=insert(page,'<body data-mode="earth">','<body data-mode="earth">\n<script type="application/json" id="earth-files">'+json(files)+'</script>');
const logic=['assemble.cjs','archive.js','figures.js','lesson.js'].map(get).join('\n');
assert(!/<\/script/i.test(logic));
page=insert(page,'</body>','<script>\n(()=>{\n'+logic+'\n})();\n</script>\n</body>');
const target=path.join(__dirname,'docs','index.html');
if(process.argv.includes('--check')){
  assert.equal(sha(page),sha(fs.readFileSync(target)),'docs/index.html does not match the source tree');
  console.log('Verified reference and lab.');
}else{
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.writeFileSync(target,page);
}
console.log('docs/index.html',Buffer.byteLength(page),sha(page));
