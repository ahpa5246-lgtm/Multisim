import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {validateProject,projectDigest,type ProjectBundle} from './project-bundle.ts';
export const webDependencies={vite:'7.3.8',react:'19.2.0','react-dom':'19.2.0',typescript:'5.9.3'} as const;
export function validateWebDependencies(project:ProjectBundle){
 const manifest=project.files.find(f=>f.path==='package.json');
 if(!manifest)throw Error('Missing package.json');
 const p=JSON.parse(manifest.content);
 for(const group of [p.dependencies??{},p.devDependencies??{}]){
  if(!group||typeof group!=='object'||Array.isArray(group))throw Error('Invalid dependencies');
  for(const [name,version] of Object.entries(group))if(!Object.hasOwn(webDependencies,name)||webDependencies[name as keyof typeof webDependencies]!==version)throw Error('Unprovisioned dependency: '+name+'@'+String(version));
 }
 if(!project.files.some(f=>f.path==='index.html'))throw Error('Missing Vite index.html');
}
export async function buildWebProject(input:unknown){
 const project=validateProject(input);validateWebDependencies(project);
 const dir=await mkdtemp(join(tmpdir(),'appforge-build-')),name='appforge-build-'+randomUUID();
 try{
  await chmod(dir,0o755);
  for(const f of project.files){const p=join(dir,f.path);await mkdir(dirname(p),{recursive:true,mode:0o755});await writeFile(p,f.content,{flag:'wx',mode:0o644});}
  const output=await new Promise<string>((resolve,reject)=>{
   const proc=spawn('docker',['run','--rm','--name',name,'--pull=never','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--user=65532:65532','--memory=1536m','--memory-swap=1536m','--cpus=2','--pids-limit=128','--tmpfs','/tmp:rw,nosuid,nodev,size=256m','--mount','type=bind,src='+dir+',dst=/work,readonly','appforge-web-build:local'],{stdio:['ignore','pipe','pipe']});
   let out='',err='',size=0,stopped=false;
   const stop=()=>{stopped=true;proc.kill('SIGKILL');};
   const timer=setTimeout(stop,60000);
   const append=(b:Buffer,isError:boolean)=>{size+=b.length;if(size>4*1024*1024){stop();return;}if(isError)err+=b.toString();else out+=b.toString();};
   proc.stdout.on('data',b=>append(b,false));proc.stderr.on('data',b=>append(b,true));
   proc.once('error',e=>{clearTimeout(timer);reject(e);});
   proc.once('close',code=>{clearTimeout(timer);if(stopped||code!==0)reject(Error('Web build failed: '+err.slice(0,12000)));else resolve(out);});
  });
  const built=validateProject({version:1,entry:'index.html',files:JSON.parse(output).files});
  return {sourceDigest:projectDigest(project),artifact:built,artifactDigest:projectDigest(built)};
 }finally{
  await new Promise<void>(resolve=>{const p=spawn('docker',['rm','-f',name],{stdio:'ignore'});const t=setTimeout(()=>{p.kill('SIGKILL');resolve();},5000);p.once('error',()=>{clearTimeout(t);resolve();});p.once('close',()=>{clearTimeout(t);resolve();});});
  await rm(dir,{recursive:true,force:true});
 }
}
