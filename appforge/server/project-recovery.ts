import {validateProject,projectDigest} from './project-bundle.ts';
import type {DraftRef} from './project-draft.ts';
export async function recoverProjectDraft(repository:string,branch:string,token:string,send:typeof fetch=fetch){
 const repo=new URL(repository);
 if(repo.origin!=='https://github.com'||repo.username||repo.password||repo.search||repo.hash||!/^\/[\w.-]+\/[\w.-]+\/?$/.test(repo.pathname)||!/^appforge\/drafts\/[a-z0-9-]+$/.test(branch))throw Error('Invalid draft repository or branch');
 const base=repo.origin+repo.pathname.replace(/\/$/,'').replace(/\.git$/,'');
 const api='https://api.github.com/repos'+new URL(base).pathname;
 async function req<T>(path:string):Promise<T>{
 const res=await send(api+path,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(30000)});
 if(!res.ok)throw Error('Draft recovery HTTP '+res.status);return await res.json() as T;
 }
 const commit=(await req<{object:{sha:string}}>('/git/ref/heads/'+branch)).object.sha;
 if(!/^[a-f0-9]{40}$/.test(commit))throw Error('Invalid draft commit');
 const prefix='applications/'+branch.split('/').at(-1);
 const tree=await req<{truncated:boolean;tree:{path:string;type:string;mode:string;sha:string;size?:number}[]}>('/git/trees/'+commit+'?recursive=1');
 if(tree.truncated)throw Error('Draft tree truncated');
 const entries=tree.tree.filter(e=>e.path.startsWith(prefix+'/')&&e.type!=='tree');
 if(entries.length<2||entries.length>256||entries.some(e=>e.type!=='blob'||e.mode!=='100644'||!Number.isSafeInteger(e.size)||e.size!>4*1024*1024)||entries.reduce((n,e)=>n+e.size!,0)>4*1024*1024)throw Error('Invalid draft file inventory');
 async function blob(sha:string){
 if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Invalid blob');
 const b=await req<{encoding:string;content:string;size:number}>('/git/blobs/'+sha);
 if(b.encoding!=='base64'||b.size>4*1024*1024)throw Error('Invalid draft blob');
 return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.from(b.content,'base64'));
 }
 const m=tree.tree.find(e=>e.path===prefix+'-draft.json'&&e.type==='blob'&&e.mode==='100644');
 if(!m)throw Error('Draft metadata missing');
 const meta=JSON.parse(await blob(m.sha));
 if(typeof meta.application!=='string'||typeof meta.digest!=='string')throw Error('Invalid draft metadata');
 const manifest=validateProject({version:1,entry:meta.entry,files:entries.map(e=>({path:e.path.slice(prefix.length+1),content:''}))});
 const files=[];
 for(const f of manifest.files){const e=entries.find(e=>e.path===prefix+'/'+f.path)!;files.push({path:f.path,content:await blob(e.sha)});}
 const project=validateProject({...manifest,files});
 if(projectDigest(project)!==meta.digest)throw Error('Recovered source digest mismatch');
 const draft:DraftRef={branch,commit,digest:meta.digest,url:base+'/tree/'+commit+'/'+prefix+'/',paths:project.files.map(f=>f.path)};
 return {project,draft,application:meta.application as string};
}
