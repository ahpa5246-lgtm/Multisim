import { randomUUID } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { readBounded } from './bounded-response.ts';
import { WEBSITE_LIMIT, validateStudy } from './website-store.ts';

const repository='ahpa5246-lgtm/Multisim';
const base='appforge/experimental-development';
const sleep=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));

export function unzipCapture(zip:Buffer){
  // GitHub's artifact is a ZIP containing exactly one trusted capture filename.
  // Read sizes from the central directory (supports data descriptors), not from
  // potentially missing local-header sizes. Reject ZIP64 and oversized entries.
  let end=-1;
  for(let i=zip.length-22;i>=Math.max(0,zip.length-65557);i--)if(zip.readUInt32LE(i)===0x06054b50){end=i;break;}
  if(end<0||zip.readUInt16LE(end+10)!==1)throw Error('Expected one capture artifact.');
  const p=zip.readUInt32LE(end+16);
  if(p+46>zip.length||zip.readUInt32LE(p)!==0x02014b50)throw Error('Invalid artifact directory.');
  const method=zip.readUInt16LE(p+10),compressed=zip.readUInt32LE(p+20),size=zip.readUInt32LE(p+24),nameLength=zip.readUInt16LE(p+28),local=zip.readUInt32LE(p+42);
  if(size>WEBSITE_LIMIT||compressed>WEBSITE_LIMIT+65536||zip.subarray(p+46,p+46+nameLength).toString()!=='capture.json'||local+30>zip.length||zip.readUInt32LE(local)!==0x04034b50)throw Error('Invalid or oversized capture artifact.');
  const offset=local+30+zip.readUInt16LE(local+26)+zip.readUInt16LE(local+28);
  if(offset+compressed>zip.length)throw Error('Truncated capture artifact.');
  const data=zip.subarray(offset,offset+compressed);
  const result=method===0?data:method===8?inflateRawSync(data,{maxOutputLength:WEBSITE_LIMIT}):null;
  if(!result||result.length!==size)throw Error('Unsupported or corrupt capture artifact.');
  return result;
}

export function githubWebsiteRunner(token:string,send:typeof fetch=fetch){
  const api='https://api.github.com/repos/'+repository;
  const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'};
  async function req<T>(path:string,body?:unknown,method=body===undefined?'GET':'POST'):Promise<T>{
    const res=await send(api+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});
    if(!res.ok)throw Error('Website runner: GitHub '+method+' returned '+res.status+'. Check Contents write and Actions read permissions.');
    return await res.json() as T;
  }
  return async(job:{url:string;single:boolean;states:boolean})=>{
    const id=randomUUID(),branch='appforge/website-capture/'+id;
    const head=await req<{object:{sha:string}}>('/git/ref/heads/'+base);
    const parent=await req<{tree:{sha:string}}>('/git/commits/'+head.object.sha);
    const tree=await req<{sha:string}>('/git/trees',{base_tree:parent.tree.sha,tree:[{path:'appforge/website-capture-request.json',mode:'100644',type:'blob',content:JSON.stringify(job)}]});
    const commit=await req<{sha:string}>('/git/commits',{message:'AppForge authorized public website capture '+id,tree:tree.sha,parents:[head.object.sha]});
    await req('/git/refs',{ref:'refs/heads/'+branch,sha:commit.sha});
    const deadline=Date.now()+9*60*1000;
    let finished=false;
    try{
      while(Date.now()<deadline){
        await sleep(4000);
        const result=await req<{workflow_runs:{id:number;name:string;head_sha:string;status:string;conclusion:string|null;html_url:string}[]}>('/actions/runs?branch='+encodeURIComponent(branch)+'&head_sha='+commit.sha+'&per_page=10');
        const run=result.workflow_runs.find(r=>r.name==='AppForge website capture'&&r.head_sha===commit.sha);
        if(!run||run.status!=='completed')continue;
        finished=true;
        if(run.conclusion!=='success')throw Error('Website browser job failed: '+run.html_url);
        const list=await req<{artifacts:{id:number;name:string;expired:boolean;size_in_bytes:number}[]}>('/actions/runs/'+run.id+'/artifacts');
        const artifact=list.artifacts.find(a=>a.name==='website-capture'&&!a.expired);
        if(!artifact||artifact.size_in_bytes>WEBSITE_LIMIT+65536)throw Error('Capture artifact missing or too large: '+run.html_url);
        const res=await send(api+'/actions/artifacts/'+artifact.id+'/zip',{headers,redirect:'manual',signal:AbortSignal.timeout(20000)});
        let download=res;
        if(res.status===302||res.status===307){const u=URL.parse(res.headers.get('location')??'');if(!u||u.protocol!=='https:'||u.username||u.password)throw Error('Unsafe GitHub artifact redirect.');download=await send(u,{redirect:'error',signal:AbortSignal.timeout(30000)});}
        const bytes=await readBounded(download,WEBSITE_LIMIT+65536);
        return validateStudy(JSON.parse(unzipCapture(bytes).toString('utf8')));
      }
      throw Error('Website browser job did not finish in nine minutes. Check GitHub Actions or import a local capture.');
    }finally{
      if(finished)await send(api+'/git/refs/heads/'+branch,{method:'DELETE',headers,redirect:'error',signal:AbortSignal.timeout(15000)}).catch(()=>{});
    }
  };
}
