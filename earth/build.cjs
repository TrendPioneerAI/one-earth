'use strict';
// node build.cjs  |  node build.cjs --arms=4  |  node build.cjs --custom
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const compose=require('./assemble.cjs');
const read=p=>fs.readFileSync(path.join(__dirname,p));
const recipe=JSON.parse(read('recipe.json'));
const flag=process.argv[2]||'';
if(!['','--arms=2','--arms=3','--arms=4','--custom'].includes(flag))throw Error('Use --arms=2, --arms=3, --arms=4 or --custom');
const n=flag.startsWith('--arms=')?Number(flag.slice(-1)):3;
const variant=n!==3||flag==='--custom';
const name=flag==='--custom'?'custom.html':n===3?'index.html':'arms-'+n+'.html';
const page=compose(s=>read(s).toString('utf8'),k=>read(recipe.art[k]).toString('base64'),recipe,n);
const hash=crypto.createHash('sha256').update(page,'utf8').digest('hex');
if(!variant&&(hash!==recipe.sha256||Buffer.byteLength(page)!==recipe.bytes))
  throw Error('Reference mismatch: '+hash+'. For an edited project, run node build.cjs --custom');
const dest=path.join(__dirname,name);
if(fs.existsSync(dest)&&!fs.readFileSync(dest).equals(Buffer.from(page)))
  throw Error(name+' already exists with different content. Preserve your work in a separate folder.');
fs.writeFileSync(dest,page);
console.log(variant?'CUSTOM':'MATCH',name,Buffer.byteLength(page),hash);
