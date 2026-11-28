import {cp,mkdir,symlink,readFile,readdir,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const root='/tmp/project';
await cp('/work',root,{recursive:true});
await symlink('/opt/toolchain/node_modules',join(root,'node_modules'),'dir');
const manifest=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const allowed={vite:'7.3.8',react:'19.2.0','react-dom':'19.2.0',typescript:'5.9.3'};
for(const [name,version] of Object.entries({...manifest.dependencies,...manifest.devDependencies})){
 if(allowed[name]!==version)throw Error('Unprovisioned dependency: '+name+'@'+version);
}
// Fixed tool invocation; never run package lifecycle scripts.
const result=spawnSync('node',['/opt/toolchain/node_modules/vite/bin/vite.js','build','--outDir','/tmp/build-output','--emptyOutDir'],{cwd:root,encoding:'utf8',timeout:45000,maxBuffer:65536});
if(result.status!==0)throw Error((result.stderr||result.error?.message||'Build failed').slice(0,12000));
const files=[];let bytes=0;
async function collect(dir,prefix=''){
 for(const name of await readdir(dir)){
  const path=join(dir,name),relative=prefix+name,stat=await lstat(path);
  if(stat.isSymbolicLink())throw Error('Unexpected output symlink');
  if(stat.isDirectory())await collect(path,relative+'/');
  else if(stat.isFile()){
   bytes+=stat.size;if(bytes>2*1024*1024||files.length>=256)throw Error('Build output limit');
   const content=await readFile(path);
   if(content.includes(0))throw Error('Binary build output unsupported');
   files.push({path:relative,content:new TextDecoder('utf-8',{fatal:true}).decode(content)});
  }else throw Error('Unsupported output');
 }
}
await collect('/tmp/build-output');
console.log(JSON.stringify({files}));
