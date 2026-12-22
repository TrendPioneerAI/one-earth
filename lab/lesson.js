const study=el('study'),pages=el('bookPages');
const choose=(selector,value,key)=>study.querySelectorAll(selector).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key]===String(value))));
function sample(source,from,until){
  const txt=JSON.parse(el('earth-files').textContent)['src/'+source];
  const i=txt.indexOf(from),j=txt.indexOf(until,i+from.length);
  if(i<0||j<0)throw Error('Missing excerpt '+source+' / '+from);
  return txt.slice(i,j).trim()
}
const scenes=[
  {key:'earth',name:'地球',file:'field.js',cue:'球面采样',title:'为什么两极没有挤成一团？',
   text:'地球的纬线越靠近两极越短。生成器按纬度的余弦调整每圈的点数，让相邻点在球面上保持接近的间距。每个点还记着从影像的什么位置取色。',
   action:'试着转动地球，看昼夜、海岸和云层。完整地表由影像着色器绘制，轮廓与光点另行叠加。',
   foot:'这里仅标出三维球面上的一部分位置。点的颜色和大小用于说明空间关系。',
   from:'const bands=small?253',to:'for(let j=0;j<count;j++){'},
  {key:'grains',name:'高斯点',file:'splat.vert',cue:'沿法线和切线移开',title:'为什么拆开后还有地球的轮廓？',
   text:'每一粒先从自己的球面起点沿法线向外移动，再沿切线偏移。大部分移动得近，少量走得远，所以外面有散点，里面还能认出球体。',
   action:'拖动下方拉杆，再旋转观察厚度。点的方向来自三个空间轴，点击第一节能单独看它怎么投影。',
   foot:'虚线是原始球面。位置按同一组随机数简化计算，完整光照与高斯投影见主画面。',
   from:'float rare=pow(q,4.);',to:'if(magnifier)pos='},
  {key:'spiral',name:'星系',file:'splat.vert',cue:'给高斯点分组',title:'三条旋臂怎样变成四条？',
   text:'先把每一粒分到某条旋臂，再按半径改变角度。三组的起始方向相差 120°，四组相差 90°。试着切换数量，注意金色那一臂和相邻旋臂的间距。',
   action:'分组数与角度的除数要一起改。WebGL 2 和软件绘制各有一处，单改一处会让不同设备看见不同的星系。',
   foot:'为看清间距，示意图把第一条旋臂标成金色。点选数字，再去作品中看真实渲染。',
   from:'float radius=.065+',to:'float core=exp(-radius'},
  {key:'logo',name:'标志',file:'field.js',cue:'读取原标轮廓',title:'它们怎么拼成「AI眼界」？',
   text:'原标被存成一张黑白轮廓图。程序从图内和边缘各取一部分位置，给它们加上薄薄的深度，再把这些位置和球面上的点一一配对。',
   action:'试着拖动标志看侧面。10.54 秒后镜头回到地球。这套轮廓和倒角按原标定制，换图时也要重新计算轮廓。',
   foot:'图中的暖色与冷色区分两侧的目标位置。正式画面还计算了倒角、反光和边缘细丝。',
   from:'const contour=g>',to:'grains[k+12]=p;'}
];
let activeLeaf=0,resumeWhenClosed=false,returnTo='';
function sceneView(){
 const scene=scenes[shotNo];choose('[data-stop]',shotNo,'stop');choose('[data-count]',lessonArms,'count');
 el('armLine').hidden=shotNo!==2;
 el('sampleCaption').textContent=scene.foot;
 el('sceneFile').textContent=scene.file;
 el('sceneQuestion').textContent=scene.title;
 el('sceneStory').textContent=scene.text;
 el('sceneTry').textContent=scene.action;
 el('showFull').textContent='在作品里看'+(shotNo===2?lessonArms+' 臂':'')+scene.name+' ↗';
 el('stageLine').textContent=scene.file+'　/　'+scene.cue+(shotNo===2?' · 原版 3 臂':'');
 el('stageCode').textContent=sample(scene.file,scene.from,scene.to);
 el('myDevice').textContent='当前采用 '+(renderer.webgl?'WebGL 2':'软件绘制')+'，主高斯池有 '+model.m.toLocaleString('zh-CN')+' 粒。'+(renderer.webgl?'地球、星系和标志共用这批点，另有背景星光和装饰细丝。':'软件模式会再抽样，部分细节简化。')+' 此数是主高斯池的容量，实际每帧可见的数量更少。';
 drawFieldMap();
}
function drawPage(){
 if(!study.open)return;
 if(activeLeaf===0)drawBeam();
 if(activeLeaf===1)drawFieldMap()
}
// Keep chapter links shareable without adding a history entry on every click.
const served=location.protocol==='https:'||location.protocol==='http:';
const tabs=['#gaussian','#galaxy','#rebuild'];
function setChapterLink(hash){
 if(!served||location.hash===hash||(location.hash&&!tabs.includes(location.hash)))return;
 try{history.replaceState(history.state,'',location.pathname+location.search+hash)}catch{}
}
function chapter(n,top=true){
 activeLeaf=n;
 setChapterLink(tabs[n]);
 choose('[data-chapter]',n,'chapter');
 study.querySelectorAll('.leaf').forEach((page,i)=>page.hidden=i!==n);
 if(top)pages.scrollTop=0;
 if(n===0){
   el('projectionCode').textContent=sample('project.glsl','float s=unit','float aae=');
   el('alphaCode').textContent=sample('inspect.frag','float q=dot','vec3 rgb=');
   drawBeam()
 }else if(n===1)sceneView();
 else requestAnimationFrame(()=>verifyOnce())
}
function openLesson(page=activeLeaf){
 if(!renderer||!body.classList.contains('ready')||blocked||study.open||el('notes').open)return;
 body.classList.remove('clean','lockedOff');
 clearTimeout(hideAfter);hideLens();
 resumeWhenClosed=state.playing;
 if(state.playing)play(false);
 returnTo='';
 study.showModal();
 chapter(page,false);
 el('backToPiece').focus({preventScroll:true})
}
function viewInPiece(key){
 returnTo=key;resumeWhenClosed=false;
 study.close()
}
function selectArms(count){
 lessonArms=count;
 sceneView()
}
study.addEventListener('close',()=>{
 setChapterLink('');
 if(returnTo){const selected=returnTo;returnTo='';setScene(selected);stage.focus({preventScroll:true})}
 else if(resumeWhenClosed&&renderer&&!blocked)play(true);
 else fire();
 resumeWhenClosed=false;
 el('learn').title='拆解作品，动手复现（L）'+(lessonArms!==3?' · '+lessonArms+' 臂预览':'')
});
study.addEventListener('click',e=>{
 if(e.target===study){
    const b=study.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)study.close();
    return
 }
 const x=e.target.closest('button');if(!x)return;
 const d=x.dataset;
 if(d.chapter!==undefined)chapter(+d.chapter);
 if(d.next!==undefined){chapter(+d.next);study.querySelector('[data-chapter="'+d.next+'"]').focus({preventScroll:true})}
 if(d.kernel){pointStyle=d.kernel;choose('[data-kernel]',pointStyle,'kernel');drawBeam()}
 if(d.stop!==undefined){shotNo=+d.stop;sceneView()}
 if(d.jump)viewInPiece(d.jump);
 if(d.count!==undefined)selectArms(+d.count);
 if(d.task!==undefined)selectTask(+d.task);
});
el('angle').addEventListener('input',drawBeam);
el('learn').addEventListener('click',()=>openLesson());
el('showFull').addEventListener('click',()=>viewInPiece(scenes[shotNo].key));
el('backToPiece').addEventListener('click',()=>study.close());
el('downloadOriginal').addEventListener('click',()=>deliver('original'));
el('exportKit').addEventListener('click',()=>deliver('files'));
el('downloadTrial').addEventListener('click',()=>deliver('trial'));
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||el('notes').open||e.target.tagName==='TEXTAREA')return;
 if(e.key.toLowerCase()==='l'){e.preventDefault();if(study.open)study.close();else openLesson()}
});
window.addEventListener('resize',()=>{if(study.open)requestAnimationFrame(drawPage)});
if(typeof ResizeObserver!=='undefined'){
 const watch=new ResizeObserver(()=>{if(study.open)drawPage()});
 watch.observe(el('projectionPlate'));watch.observe(el('seqPlot'))
}
const baseGoal='请在当前目录用一个新的子目录完成《一眼地球》的复现。保留收到的原文件和署名，不联网、不外发、不覆盖任何已有成果。先用简短中文解释每一步目的，再动手执行。'+'\n\n'+
'如果有已解压的项目，先读 README.md 和 recipe.json。如果只有教学 HTML，用本地脚本读取，不要把整页或 Base64 素材粘进对话。解析 id 为 earth-files 的 JSON 脚本，其键是相对文件名，值是源文件的 UTF-8 文本。仅在新目录中写入项目所需文件，保留原始 LF 换行。按 recipe.json 的 art 映射，从 id 为 assets 的 JSON 解出 eye、lights、day、height、night、cloud 六份 Base64，再从 link[rel=icon] 和 img#poster 的 data URL 取 icon 和 poster。检查路径、源码和构建脚本后再运行。'+'\n\n'+
'用已有的 Python 3 执行 python build.py，或用 Node.js 执行 node build.cjs，不需下载依赖。不要复制整页、套 iframe 或录视频。生成独立 index.html，核对 9,669,838 字节和 SHA-256 '+JSON.parse(JSON.parse(el('earth-files').textContent)['recipe.json']).sha256+'。如无这两种环境，可用实验室的“保存原版 HTML”重建并说明没有运行独立构建脚本。'+'\n\n';
const verifyGoal='离线打开输出，观察完整的 12 秒循环，核对地球、高斯点、星系、AI眼界标志和回到地球。拖动接管、空格续播，按 P 隐藏帧率再重开，确认自动显示。系统减少动态效果时先点播放。请分别记录文件校验、实际交互、渲染方式、帧率和未能验证的部分，不要把 120 FPS 当作保证。';
const tasks=[
 baseGoal+verifyGoal+'\n\n结合项目文件解释球面采样、三维椭球投影、半透明叠加和 Logo 映射。区分程序生成的高斯场和多视角照片训练。遇到失败先排查并修复，再交付一个离线 HTML 和简短的核验结果。',
 baseGoal+'确认原版符合校验值后，再单独做四臂实验。先解释每臂间隔为何从 120° 变成 90°。在副本中找到 src/splat.vert 与 src/soft.js 的分组公式，同时修改分组数和角度的分母，从三臂改为四臂。不要改原版、素材、循环时长、手动接管或 FPS。修改后用 --custom 构建，另外从未修改的源码用 --arms=4 构建对照。核对两者输出，按 S 比较星系并展示差异。'+'\n\n'+verifyGoal+' 这次只交付修改后的单个离线 HTML，再用几句话告诉我改了哪两处。',
 '请当我的图形学老师，用中文带我从空白页做一个独立 HTML 小实验。只参考《一眼地球》第一节的原理，不复制现成渲染代码，不用外部图片、CDN 或联网。'+'\n\n'+
 '先画一个有三根定向轴的三维椭球，再用透视投影的局部导数得到二维协方差。按 exp(−½q) 计算透明度，q 表示距中心的平方马氏距离。提供角度、长短轴比和不透明度滑杆，再给一个硬边圆点对照。用同一粒的三个状态说明旋转、等长轴和半透明叠加分别改变了什么。'+'\n\n'+
 '做完在浏览器验证转到 90° 时沿长轴观察会变圆，归一化后距中心 1σ、2σ 的权重约为 0.607 和 0.135。最后给我一个能离线打开的 HTML 和三道可动手验证的问题。清楚标注这是高斯投影实验，没有进行实景照片训练。'
];
function selectTask(index){
 choose('[data-task]',index,'task');
 el('scriptText').value=tasks[index];el('scriptText').scrollTop=0;
 el('copyRecipe').textContent='复制提示词';el('copyState').textContent=''
}
selectTask(0);
el('copyRecipe').addEventListener('click',async()=>{
 const area=el('scriptText'),text=area.value;let ok=false;
 try{await navigator.clipboard.writeText(text);ok=true}catch{
   area.focus({preventScroll:true});area.select();
   try{ok=document.execCommand('copy')}catch{}
 }
 if(area.value!==text)return;
 el('copyRecipe').textContent=ok?'已复制 ✓':'手动复制';
 el('copyState').textContent=ok?'可以粘贴到能读取项目文件的对话里。':'提示词已选中。用 Ctrl / ⌘ + C，手机可长按复制。'
});

if(served){
 el('webTools').hidden=false;
 function followChapter(){
   const n=tabs.indexOf(location.hash);
   if(n<0){if(!location.hash&&study.open)study.close();return}
   if(!body.classList.contains('ready'))return;
   if(n===1)shotNo=2;
   if(study.open)chapter(n);
   else{openLesson(n);pages.scrollTop=0}
 }
 window.addEventListener('hashchange',followChapter);
 if(body.classList.contains('ready'))followChapter();
 else{
   const ready=new MutationObserver(()=>{
     if(!body.classList.contains('ready'))return;
     ready.disconnect();followChapter()
   });
   ready.observe(body,{attributes:true,attributeFilter:['class']})
 }
}
