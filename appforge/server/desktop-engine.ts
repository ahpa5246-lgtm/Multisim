import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {validateProject,type ProjectCheck} from './project-bundle.ts';
export type DesktopCase={requirementId:string;steps:{action:'click'|'type'|'key'|'window-title';x?:number;y?:number;value?:string}[]};
export function validateDesktopCases(cases:DesktopCase[]){
 const ids=new Set<string>();
 if(!Array.isArray(cases)||cases.length>8)throw Error('Invalid desktop suite');
 for(const c of cases){
  if(!c||typeof c.requirementId!=='string'||!c.requirementId.trim()||ids.has(c.requirementId)||!Array.isArray(c.steps)||!c.steps.length||c.steps.length>12||!c.steps.some(s=>s?.action==='window-title'))throw Error('Invalid desktop case');
  ids.add(c.requirementId);
  for(const s of c.steps){
   if(!s||!['click','type','key','window-title'].includes(s.action))throw Error('Invalid desktop action');
   if(s.action==='click'){if(!Number.isInteger(s.x)||!Number.isInteger(s.y)||s.x!<0||s.x!>=1280||s.y!<0||s.y!>=800)throw Error('Invalid click');}
   else if(typeof s.value!=='string'||!s.value||s.value.length>512||(s.action==='key'&&!/^[a-zA-Z0-9_+]+$/.test(s.value)))throw Error('Invalid desktop value');
  }
 }
}
export async function verifyDesktopProject(input:unknown,cases:DesktopCase[]):Promise<ProjectCheck[]>{
 const project=validateProject(input);validateDesktopCases(cases);
 if(!project.entry.endsWith('.py'))throw Error('Desktop adapter requires Python entry');
 if(!cases.length)return [];
 const root=await mkdtemp(join(tmpdir(),'appforge-desktop-')),work=join(root,'work'),suite=join(root,'suite'),name='appforge-desktop-'+randomUUID();
 try{
  await chmod(root,0o755);await mkdir(work,{mode:0o755});await mkdir(suite,{mode:0o755});
  for(const f of project.files){const p=join(work,f.path);await mkdir(dirname(p),{recursive:true,mode:0o755});await writeFile(p,f.content,{flag:'wx',mode:0o644});}
  await writeFile(join(suite,'suite.json'),JSON.stringify({entry:project.entry,cases}),{flag:'wx',mode:0o644});
  const stdout=await new Promise<string>((resolve,reject)=>{
   const proc=spawn('docker',['run','--rm','--name',name,'--pull=never','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--user=65532:65532','--memory=1024m','--memory-swap=1024m','--cpus=1','--pids-limit=128','--tmpfs','/tmp:rw,nosuid,nodev,size=128m,mode=1777','--tmpfs','/tmp/.X11-unix:rw,nosuid,nodev,size=1m,mode=1777','--mount','type=bind,src='+work+',dst=/work,readonly','--mount','type=bind,src='+suite+',dst=/suite,readonly','appforge-desktop:local'],{stdio:['ignore','pipe','pipe']});
   let out='',err='',size=0,aborted=false;
   const stop=()=>{aborted=true;proc.kill('SIGKILL');};
   const timer=setTimeout(stop,90000);
   const append=(b:Buffer,isError:boolean)=>{size+=b.length;if(size>256000){stop();return;}if(isError)err+=b.toString();else out+=b.toString();};
   proc.stdout.on('data',b=>append(b,false));proc.stderr.on('data',b=>append(b,true));
   proc.once('error',e=>{clearTimeout(timer);reject(e);});
   proc.once('close',code=>{clearTimeout(timer);if(aborted||code!==0)reject(Error('Desktop execution failed (exit='+code+', aborted='+aborted+'): '+err.slice(0,4000)));else resolve(out);});
  });
  const checks=JSON.parse(stdout) as ProjectCheck[];
  if(!Array.isArray(checks)||checks.length!==cases.length||checks.some((c,i)=>c.requirementId!==cases[i].requirementId||typeof c.passed!=='boolean'||typeof c.evidence!=='string'))throw Error('Invalid Desktop evidence');
  return checks;
 }finally{
  await new Promise<void>(resolve=>{const p=spawn('docker',['rm','-f',name],{stdio:'ignore'});const t=setTimeout(()=>{p.kill('SIGKILL');resolve();},5000);p.once('error',()=>{clearTimeout(t);resolve();});p.once('close',()=>{clearTimeout(t);resolve();});});
  await rm(root,{recursive:true,force:true});
 }
}
