import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {validateProject,type ProjectCheck} from './project-bundle.ts';
export type ApiCase={requirementId:string;steps:{method:'GET'|'POST'|'PUT'|'PATCH'|'DELETE';path:string;body?:unknown;status:number;expected?:unknown}[]};
export function validateApiCases(cases:ApiCase[]){
 const ids=new Set<string>();
 if(!Array.isArray(cases)||cases.length>12)throw Error('Invalid API suite');
 for(const c of cases){
  if(!c||typeof c.requirementId!=='string'||!c.requirementId.trim()||ids.has(c.requirementId)||!Array.isArray(c.steps)||!c.steps.length||c.steps.length>10)throw Error('Invalid API case');
  ids.add(c.requirementId);
  for(const s of c.steps)if(!s||!['GET','POST','PUT','PATCH','DELETE'].includes(s.method)||typeof s.path!=='string'||!/^\/(?!\/)[a-zA-Z0-9_./?=&%+-]*$/.test(s.path)||s.path.length>1024||!Number.isInteger(s.status)||s.status<100||s.status>599||JSON.stringify(s.body??null).length>16384||JSON.stringify(s.expected??null).length>16384)throw Error('Invalid API step');
 }
}
export async function verifyApiProject(input:unknown,cases:ApiCase[]):Promise<ProjectCheck[]>{
 const project=validateProject(input);validateApiCases(cases);
 if(!/\.(mjs|cjs|js)$/.test(project.entry))throw Error('API adapter requires Node entry');
 if(!cases.length)return [];
 const root=await mkdtemp(join(tmpdir(),'appforge-api-')),work=join(root,'work'),suite=join(root,'suite'),name='appforge-api-'+randomUUID();
 try{
  await chmod(root,0o755);await mkdir(work,{mode:0o755});await mkdir(suite,{mode:0o755});
  for(const f of project.files){const p=join(work,f.path);await mkdir(dirname(p),{recursive:true,mode:0o755});await writeFile(p,f.content,{flag:'wx',mode:0o644});}
  await writeFile(join(suite,'suite.json'),JSON.stringify({entry:project.entry,cases}),{flag:'wx',mode:0o644});
  const stdout=await new Promise<string>((resolve,reject)=>{
   const proc=spawn('docker',['run','--rm','--name',name,'--pull=never','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--user=65532:65532','--memory=768m','--memory-swap=768m','--cpus=1','--pids-limit=128','--tmpfs','/tmp:rw,nosuid,nodev,size=128m','--mount','type=bind,src='+work+',dst=/work,readonly','--mount','type=bind,src='+suite+',dst=/suite,readonly','appforge-api:local'],{stdio:['ignore','pipe','pipe']});
   let out='',err='',size=0,aborted=false;
   const stop=()=>{aborted=true;proc.kill('SIGKILL');};
   const timer=setTimeout(stop,90000);
   const append=(b:Buffer,isError:boolean)=>{size+=b.length;if(size>256000){stop();return;}if(isError)err+=b.toString();else out+=b.toString();};
   proc.stdout.on('data',b=>append(b,false));proc.stderr.on('data',b=>append(b,true));
   proc.once('error',e=>{clearTimeout(timer);reject(e);});
   proc.once('close',code=>{clearTimeout(timer);if(aborted||code!==0)reject(Error('API execution failed: '+err.slice(0,2000)));else resolve(out);});
  });
  const checks=JSON.parse(stdout) as ProjectCheck[];
  if(!Array.isArray(checks)||checks.length!==cases.length||checks.some((c,i)=>c.requirementId!==cases[i].requirementId||typeof c.passed!=='boolean'||typeof c.evidence!=='string'))throw Error('Invalid API evidence');
  return checks;
 }finally{
  await new Promise<void>(resolve=>{const p=spawn('docker',['rm','-f',name],{stdio:'ignore'});const t=setTimeout(()=>{p.kill('SIGKILL');resolve();},5000);p.once('error',()=>{clearTimeout(t);resolve();});p.once('close',()=>{clearTimeout(t);resolve();});});
  await rm(root,{recursive:true,force:true});
 }
}
