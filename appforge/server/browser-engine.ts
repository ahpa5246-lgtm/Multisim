import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {validateProject,type ProjectCheck} from './project-bundle.ts';
export type BrowserCase={requirementId:string;steps:{action:'click'|'fill'|'press'|'text'|'visible';selector:string;value?:string}[]};
export function validateBrowserCases(cases:BrowserCase[]){
 const ids=new Set<string>();
 if(!Array.isArray(cases)||cases.length>10)throw Error('Invalid browser suite');
 for(const c of cases){
  if(!c||typeof c.requirementId!=='string'||!c.requirementId.trim()||ids.has(c.requirementId)||!Array.isArray(c.steps)||!c.steps.length||c.steps.length>12)throw Error('Invalid browser case');
  ids.add(c.requirementId);
  if(!c.steps.some(s=>s?.action==='text'||s?.action==='visible'))throw Error('Browser case requires an assertion');
  for(const s of c.steps)if(!s||!['click','fill','press','text','visible'].includes(s.action)||typeof s.selector!=='string'||!s.selector.trim()||s.selector.length>512||(['fill','press','text'].includes(s.action)&&(typeof s.value!=='string'||s.value.length>4096)))throw Error('Invalid browser step');
 }
}
export async function verifyBrowserProject(input:unknown,cases:BrowserCase[]):Promise<ProjectCheck[]>{
 const project=validateProject(input);validateBrowserCases(cases);
 if(!project.entry.endsWith('.html'))throw Error('Browser adapter requires HTML entry');
 if(!cases.length)return [];
 const root=await mkdtemp(join(tmpdir(),'appforge-browser-')),work=join(root,'work'),suite=join(root,'suite'),name='appforge-browser-'+randomUUID();
 try{
  await chmod(root,0o755);await mkdir(work,{mode:0o755});await mkdir(suite,{mode:0o755});
  for(const f of project.files){const p=join(work,f.path);await mkdir(dirname(p),{recursive:true,mode:0o755});await writeFile(p,f.content,{flag:'wx',mode:0o644});}
  await writeFile(join(suite,'suite.json'),JSON.stringify({entry:project.entry,cases}),{flag:'wx',mode:0o644});
  const stdout=await new Promise<string>((resolve,reject)=>{
   const proc=spawn('docker',['run','--rm','--name',name,'--pull=never','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--user=65532:65532','--memory=1536m','--memory-swap=1536m','--cpus=2','--pids-limit=256','--tmpfs','/tmp:rw,nosuid,nodev,size=256m','--mount','type=bind,src='+work+',dst=/work,readonly','--mount','type=bind,src='+suite+',dst=/suite,readonly','appforge-browser:local'],{stdio:['ignore','pipe','pipe']});
   let out='',err='',size=0,aborted=false;
   const stop=()=>{aborted=true;proc.kill('SIGKILL');};
   const timer=setTimeout(stop,90000);
   const append=(b:Buffer,isError:boolean)=>{size+=b.length;if(size>256000){stop();return;}if(isError)err+=b.toString();else out+=b.toString();};
   proc.stdout.on('data',b=>append(b,false));proc.stderr.on('data',b=>append(b,true));
   proc.once('error',e=>{clearTimeout(timer);reject(e);});
   proc.once('close',code=>{clearTimeout(timer);if(aborted||code!==0)reject(Error('Browser execution failed: '+err.slice(0,2000)));else resolve(out);});
  });
  const checks=JSON.parse(stdout) as ProjectCheck[];
  if(!Array.isArray(checks)||checks.length!==cases.length||checks.some((c,i)=>c.requirementId!==cases[i].requirementId||typeof c.passed!=='boolean'||typeof c.evidence!=='string'))throw Error('Invalid browser evidence');
  return checks;
 }finally{
  await new Promise<void>(resolve=>{const p=spawn('docker',['rm','-f',name],{stdio:'ignore'});const t=setTimeout(()=>{p.kill('SIGKILL');resolve();},5000);p.once('error',()=>{clearTimeout(t);resolve();});p.once('close',()=>{clearTimeout(t);resolve();});});
  await rm(root,{recursive:true,force:true});
 }
}
