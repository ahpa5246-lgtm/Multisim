import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {validateProject,projectDigest} from './project-bundle.ts';

export type Runtime = 'node'|'python'|'octave'|'python-science';
export type ExecutionResult = {digest:string;runtime:Runtime;exitCode:number|null;stdout:string;stderr:string;timedOut:boolean;truncated:boolean};
export function selectRuntime(entry:string):Runtime {
 if(/\.(mjs|cjs|js)$/.test(entry))return 'node';
 if(entry.endsWith('.py'))return 'python';
 if(entry.endsWith('.m'))return 'octave';
 throw new Error('No installed execution adapter for '+entry);
}
const adapters={
 node:{image:'appforge-node:local',command:['node']},
 python:{image:'appforge-python:local',command:['python3','-E','-s','-B']},
 'python-science':{image:'appforge-python-science:local',command:['python3','-E','-s','-B','/opt/python-diagnostic.py']},
 octave:{image:'appforge-octave:local',command:['/usr/bin/octave-cli','--no-init-file','--no-site-file','--quiet']}
} as const;
export function executionArguments(runtime:Runtime,name:string,dir:string,entry:string){
 const adapter=adapters[runtime];
 return ['run','--rm','--name',name,'--pull=never','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--user=65532:65532',...(runtime==='python-science'?['--memory=1536m','--memory-swap=1536m']:['--memory=768m','--memory-swap=768m']),'--cpus=1','--pids-limit=64','--tmpfs','/tmp:rw,nosuid,nodev,size=128m','--mount','type=bind,src='+dir+',dst=/work,readonly','--workdir','/work','--entrypoint',adapter.command[0],adapter.image,...adapter.command.slice(1),'/work/'+entry];
}
export async function executeProject(input:unknown,diagnostic=false):Promise<ExecutionResult>{
 const project=validateProject(input),runtime=diagnostic&&project.entry.endsWith('.py')?'python-science':selectRuntime(project.entry);
 const dir=await mkdtemp(join(tmpdir(),'appforge-run-')),name='appforge-'+randomUUID();
 try{
  await chmod(dir,0o755);
  for(const f of project.files){const path=join(dir,f.path);await mkdir(dirname(path),{recursive:true,mode:0o755});await writeFile(path,f.content,{flag:'wx',mode:0o644});}
  const result=await new Promise<Omit<ExecutionResult,'digest'|'runtime'>>((resolve,reject)=>{
   const proc=spawn('docker',executionArguments(runtime,name,dir,project.entry),{stdio:['ignore','pipe','pipe']});
   let stdout='',stderr='',size=0,timedOut=false,truncated=false;
   function stop(){proc.kill('SIGKILL');}
   const timer=setTimeout(()=>{timedOut=true;stop();},30000);
   function append(chunk:Buffer,error:boolean){size+=chunk.length;if(size>65536){truncated=true;stop();return;}if(error)stderr+=chunk.toString();else stdout+=chunk.toString();}
   proc.stdout.on('data',b=>append(b,false));proc.stderr.on('data',b=>append(b,true));
   proc.once('error',e=>{clearTimeout(timer);reject(e);});
   proc.once('close',exitCode=>{clearTimeout(timer);resolve({exitCode,stdout,stderr,timedOut,truncated});});
  });
  return {digest:projectDigest(project),runtime,...result};
 }finally{
  await new Promise<void>(resolve=>{const p=spawn('docker',['rm','-f',name],{stdio:'ignore'});const timeout=setTimeout(()=>{p.kill('SIGKILL');resolve();},5000);p.once('error',()=>{clearTimeout(timeout);resolve();});p.once('close',()=>{clearTimeout(timeout);resolve();});});
  await rm(dir,{recursive:true,force:true});
 }
}
