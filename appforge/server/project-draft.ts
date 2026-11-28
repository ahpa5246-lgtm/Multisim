import {randomUUID} from 'node:crypto';
import {validateProject,projectDigest,type ProjectBundle} from './project-bundle.ts';
export type DraftRef={branch:string;url:string;commit:string;digest:string;paths:string[]};
export type SaveProjectDraft=(repository:string,application:string,project:ProjectBundle,previous?:DraftRef)=>Promise<DraftRef>;
export function githubProjectDraft(token:string,send:typeof fetch=fetch):SaveProjectDraft{
 return async(repository,application,input,previous)=>{
  const project=validateProject(input),digest=projectDigest(project);
  const repo=new URL(repository);
  if(repo.origin!=='https://github.com'||repo.username||repo.password||repo.search||repo.hash||!/^\/[\w.-]+\/[\w.-]+\/?$/.test(repo.pathname))throw Error('Invalid GitHub destination');
  const baseUrl=repo.origin+repo.pathname.replace(/\/$/,'').replace(/\.git$/,'');
  const api='https://api.github.com/repos'+new URL(baseUrl).pathname;
  const slug=application.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'application';
  const branch=previous?.branch??'appforge/drafts/'+slug+'-'+randomUUID();
  if(!/^appforge\/drafts\/[a-z0-9-]+$/.test(branch))throw Error('Invalid draft branch');
  if(previous&&!previous.url.startsWith(baseUrl+'/tree/'))throw Error('Draft repository mismatch');
  if(previous?.digest===digest)return previous;
  const prefix='applications/'+branch.split('/').at(-1)+'/';
  async function req<T>(path:string,body?:unknown,method=body===undefined?'GET':'POST'):Promise<T>{
   const res=await send(api+path,{method,redirect:'error',signal:AbortSignal.timeout(30000),headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
   if(!res.ok)throw Error('GitHub draft HTTP '+res.status+' ('+method+' '+path+')');
   return await res.json() as T;
  }
  let parent:string;
  if(previous){
   const head=await req<{object:{sha:string}}>('/git/ref/heads/'+branch);
   if(head.object.sha!==previous.commit)throw Error('Draft branch changed externally; refusing overwrite');
   parent=previous.commit;
  }else{
   const meta=await req<{default_branch:string}>('');
   parent=(await req<{object:{sha:string}}>('/git/ref/heads/'+encodeURIComponent(meta.default_branch))).object.sha;
  }
  const base=await req<{tree:{sha:string}}>('/git/commits/'+parent);
  const paths=project.files.map(f=>f.path);
  const entries:{path:string;mode:string;type:string;content?:string;sha?:null}[]=project.files.map(f=>({path:prefix+f.path,mode:'100644',type:'blob',content:f.content}));
  for(const path of previous?.paths??[])if(!paths.includes(path))entries.push({path:prefix+path,mode:'100644',type:'blob',sha:null});
  entries.push({path:prefix.slice(0,-1)+'-draft.json',mode:'100644',type:'blob',content:JSON.stringify({application,entry:project.entry,digest,status:'UNVERIFIED DEVELOPMENT DRAFT'},null,2)});
  const tree=await req<{sha:string}>('/git/trees',{base_tree:base.tree.sha,tree:entries});
  const commit=await req<{sha:string}>('/git/commits',{message:'AppForge: save unverified development draft',tree:tree.sha,parents:[parent]});
  if(previous)await req('/git/refs/heads/'+branch,{sha:commit.sha,force:false},'PATCH');
  else await req('/git/refs',{ref:'refs/heads/'+branch,sha:commit.sha});
  return {branch,url:baseUrl+'/tree/'+commit.sha+'/'+prefix,commit:commit.sha,digest,paths};
 };
}
