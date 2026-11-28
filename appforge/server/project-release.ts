import { randomUUID } from 'node:crypto';
import { assertProjectRelease, validateProject, projectDigest, type Requirement, type ProjectCheck, type ProjectBundle } from './project-bundle.ts';
import type { Mission } from '../src/contracts.ts';

export type ProjectEvidence = {digest: string; checks: ProjectCheck[]; execution?: unknown};
export type ProjectRelease = {
  requirements: Requirement[];
  verify: (mission: Mission, project: ProjectBundle) => Promise<ProjectEvidence>;
  publish: (repository: string, project: ProjectBundle, evidence: ProjectEvidence) => Promise<{branch:string;url:string}>;
};

export function remoteProjectRelease(endpoint: string, verifierToken: string, githubToken: string, requirements: Requirement[], send: typeof fetch = fetch): ProjectRelease {
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw new Error('Expected trusted HTTPS verifier.');
  const baseline = structuredClone(requirements);
  return {
    requirements: baseline,
    async verify(mission, input) {
      const project = validateProject(input);
      const response = await send(url, {method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),headers:{Authorization:'Bearer '+verifierToken,'Content-Type':'application/json'},body:JSON.stringify({project,digest:projectDigest(project),requirements:baseline,application:mission.application,objectives:mission.objectives})});
      if (!response.ok) throw new Error('Project verifier HTTP '+response.status);
      const evidence = await response.json() as ProjectEvidence;
      if (!evidence || evidence.digest !== projectDigest(project) || !Array.isArray(evidence.checks) || evidence.checks.length > baseline.length || evidence.checks.some(c=>!c || typeof c.requirementId!=='string' || typeof c.passed!=='boolean' || typeof c.evidence!=='string' || c.evidence.length>16000)) throw new Error('Invalid project verification evidence.');
      return evidence;
    },
    async publish(repository,input,evidence) {
      const project=validateProject(input);
      assertProjectRelease(project,baseline,evidence);
      const repo=new URL(repository);
      if(repo.origin!=='https://github.com' || repo.username || repo.password || !/^\/[\w.-]+\/[\w.-]+\/?$/.test(repo.pathname)) throw new Error('Invalid destination repository.');
      const api='https://api.github.com/repos'+repo.pathname.replace(/\/$/,'').replace(/\.git$/,'');
      async function req<T>(path:string,body?:unknown):Promise<T>{
        const res=await send(api+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+githubToken,Accept:'application/vnd.github+json','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000)});
        if(!res.ok) throw new Error('GitHub project publish HTTP '+res.status);
        return await res.json() as T;
      }
      const meta=await req<{default_branch:string}>('');
      const base=await req<{object:{sha:string}}>('/git/ref/heads/'+encodeURIComponent(meta.default_branch));
      const parent=await req<{tree:{sha:string}}>('/git/commits/'+base.object.sha);
      const slug='project-'+randomUUID(), branch='appforge/'+slug, prefix='applications/'+slug+'/';
      const tree=await req<{sha:string}>('/git/trees',{base_tree:parent.tree.sha,tree:[...project.files.map(f=>({path:prefix+f.path,mode:'100644',type:'blob',content:f.content})),{path:'applications/'+slug+'-verification.json',mode:'100644',type:'blob',content:JSON.stringify({requirements:baseline,evidence},null,2)}]});
      const commit=await req<{sha:string}>('/git/commits',{message:'Add independently verified AppForge project',tree:tree.sha,parents:[base.object.sha]});
      await req('/git/refs',{ref:'refs/heads/'+branch,sha:commit.sha});
      return {branch,url:repo.origin+repo.pathname.replace(/\/$/,'').replace(/\.git$/,'')+'/tree/'+commit.sha+'/'+prefix};
    }
  };
}
