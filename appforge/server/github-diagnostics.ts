import type {DraftRef} from './project-draft.ts';
export type DiagnosticResult={digest:string;commit:string;status:'passed'|'failed'|'unavailable'|'pending';url?:string;detail:string};
export type ProjectDiagnostic=(repository:string,draft:DraftRef)=>Promise<DiagnosticResult>;
const runner='appforge/diagnostics';
export function githubDiagnostics(token:string,hostRepository:string,send:typeof fetch=fetch):ProjectDiagnostic{
 return async(repository,draft)=>{
  const result=(status:DiagnosticResult['status'],detail:string,url?:string):DiagnosticResult=>({digest:draft.digest,commit:draft.commit,status,detail,url});
  if(repository.replace(/\.git$/,'').replace(/\/$/,'')!==hostRepository||!/^appforge\/drafts\/[a-z0-9-]+$/.test(draft.branch)||!(/^[a-f0-9]{40}$/.test(draft.commit))||!(/^[a-f0-9]{64}$/.test(draft.digest)))return result('unavailable','Diagnostics are limited to the configured repository and immutable AppForge draft commits.');
  const api='https://api.github.com/repos'+new URL(hostRepository).pathname;
  async function req<T>(path:string,body?:unknown,method=body===undefined?'GET':'POST'):Promise<T>{
   const res=await send(api+path,{method,redirect:'error',signal:AbortSignal.timeout(30000),headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
   if(!res.ok)throw Error('GitHub diagnostics HTTP '+res.status+' ('+method+' '+path+')');
   return await res.json() as T;
  }
  try{
   const head=await req<{object:{sha:string}}>('/git/ref/heads/'+runner);
   const parent=await req<{tree:{sha:string};message:string}>('/git/commits/'+head.object.sha);
   const job={commit:draft.commit,digest:draft.digest,branch:draft.branch,paths:draft.paths};
   const message='AppForge diagnostic '+draft.digest;
   let sha=head.object.sha;
   if(parent.message!==message){
    const tree=await req<{sha:string}>('/git/trees',{base_tree:parent.tree.sha,tree:[{path:'appforge/diagnostic-request.json',mode:'100644',type:'blob',content:JSON.stringify(job)}]});
    sha=(await req<{sha:string}>('/git/commits',{message,tree:tree.sha,parents:[head.object.sha]})).sha;
    await req('/git/refs/heads/'+runner,{sha,force:false},'PATCH');
   }
   // Read only GitHub-generated job conclusions; never trust candidate-authored status files.
   const response=await req<{workflow_runs:{id:number;head_sha:string;name:string;status:string;conclusion:string|null;html_url:string}[]}>('/actions/runs?branch='+encodeURIComponent(runner)+'&head_sha='+sha+'&per_page=10');
   const run=response.workflow_runs.find(x=>x.head_sha===sha&&x.name==='AppForge draft diagnostics');
   if(!run||run.status!=='completed')return result('pending','GitHub Actions diagnostic queued or running.',run?.html_url);
   const jobs=await req<{jobs:{name:string;steps:{name:string;conclusion:string}[]}[]}>('/actions/runs/'+run.id+'/jobs');
   const step=jobs.jobs.flatMap(j=>j.steps??[]).find(s=>s.name==='Run isolated candidate diagnostics');
   if(!step||step.conclusion==='skipped')return result('unavailable','Diagnostic infrastructure failed before candidate execution.',run.html_url);
   if(step.conclusion==='success'&&run.conclusion==='success')return result('passed','Candidate diagnostic command exited successfully. Not independent functional acceptance.',run.html_url);
   if(step.conclusion==='failure')return result('failed','Candidate diagnostic failed. Inspect the linked run for execution errors; repair imports, syntax, or failing candidate tests without reducing coverage.',run.html_url);
   return result('unavailable','Diagnostic ended without a conclusive result.',run.html_url);
  }catch(error){return result('unavailable',String(error).slice(0,1000));}
 };
}
