'use strict';
const fs=require('node:fs');
module.exports=function bundle(folder=process.env.ASSET_DIR||'app/src/main/assets/world'){
 const read=name=>fs.readFileSync(folder+'/'+name,'utf8');
 return read('index.html').replace(/\/\*WORLD_([A-Z_]+)\*\//g,(_,name)=>
  read(name==='CSS'?'style.css':name.toLowerCase().replace(/_/g,'-')+'.js'));
};
