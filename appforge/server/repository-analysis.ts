import {readBounded} from './bounded-response.ts';
import type {RepositoryResearch} from '../src/contracts.ts';
export async function analyzeRepositories(research:RepositoryResearch|undefined,focus:string,send:typeof fetch=fetch){
 const tokens=(focus.toLowerCase().match(/[a-z][a-z0-9_-]{2,}/g)??[]).filter(x=>!['the','and','for','with','from','source','file','repository'].includes(x)).slice(0,100);
 const candidates=research?.candidates.filter(c=>/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+$/.test(c.name)&&!c.name.endsWith('/..')&&!!c.revision&&/^[a-f0-9]{40}$/i.test(c.revision))??[];
 const reports=[];
 for(const c of candidates.slice(0,4)){
  const request=async(path:string)=>{const response=await send('https://api.github.com/repos/'+c.name+path,{headers:{Accept:'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('GitHub HTTP '+response.status);return JSON.parse((await readBounded(response,2*1024*1024)).toString('utf8'));};
  try{
   const tree=await request('/git/trees/'+c.revision+'?recursive=1');
   const paths=(Array.isArray(tree.tree)?tree.tree:[]).filter((x:{path:string;type:string;size?:number})=>x.type==='blob'&&typeof x.path==='string'&&x.path.length<240&&x.path.split('/').every(p=>/^[a-zA-Z0-9_.+-]+$/.test(p)&&p!=='.'&&p!=='..')&&Number.isInteger(x.size)&&x.size!>0&&x.size!<=32768) as {path:string;size:number}[];
   const rank=(p:string)=>{const l=p.toLowerCase();return (/^(license|copying|notice)(\.|$)/i.test(p)?1000:0)+(/(^|\/)(package\.json|pyproject\.toml|cargo\.toml|cmakelists\.txt|readme\.md)$/i.test(p)?100:0)+tokens.reduce((n,t)=>n+(l.includes(t)?1:0),0);};
   const selected=paths.filter(p=>/\.(md|txt|json|toml|js|ts|tsx|py|c|cpp|h|hpp|cs|rs|m|java|go)$/i.test(p.path)||/^(license|copying|notice)$/i.test(p.path)).sort((a,b)=>rank(b.path)-rank(a.path)).slice(0,6);
   const excerpts=[];
   for(const p of selected){
    try{
     const body=await request('/contents/'+p.path.split('/').map(encodeURIComponent).join('/')+'?ref='+c.revision);
     if(body.type!=='file'||body.path!==p.path||body.encoding!=='base64'||typeof body.content!=='string')continue;
     const bytes=Buffer.from(body.content,'base64');if(bytes.length!==p.size||bytes.includes(0))continue;
     const content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
     excerpts.push({path:p.path,url:c.url+'/blob/'+c.revision+'/'+p.path,excerpt:content.slice(0,5000)});
    }catch{/* Missing source remains missing. */}
   }
   reports.push({repository:c.name,revision:c.revision,reportedLicense:c.reportedLicense,treeTruncated:!!tree.truncated,paths:paths.slice(0,120).map(p=>p.path),excerpts});
  }catch(error){reports.push({repository:c.name,revision:c.revision,error:String(error).slice(0,500)});}
 }
 return reports;
}
