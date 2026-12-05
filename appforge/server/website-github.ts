import { randomUUID } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { readBounded } from './bounded-response.ts';
import { WEBSITE_LIMIT, validateStudy } from './website-store.ts';

const repository='ahpa5246-lgtm/Multisim';
const base='appforge/experimental-development';
const sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));

function crc32(data:Buffer){
  let crc=0xffffffff;
  for(const byte of data){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
}
export function unzipCapture(zip:Buffer){
  // Accept exactly one capture.json entry. Validate central/local headers, bounds and CRC.
  if(zip.length<22)throw Error('Truncated capture artifact.');
  let end=-1;
  for(let i=zip.length-22;i>=Math.max(0,zip.length-65557);i--)if(zip.readUInt32LE(i)===0x06054b50){end=i;break;}
  if(end<0)throw Error('Invalid artifact directory.');
  const disk=zip.readUInt16LE(end+4),directoryDisk=zip.readUInt16LE(end+6);
  const entriesOnDisk=zip.readUInt16LE(end+8),entries=zip.readUInt16LE(end+10);
  const directorySize=zip.readUInt32LE(end+12),directoryOffset=zip.readUInt32LE(end+16);
  const commentLength=zip.readUInt16LE(end+20);
  if(disk!==0||directoryDisk!==0||entriesOnDisk!==1||entries!==1||end+22+commentLength!==zip.length||
      directoryOffset+directorySize!==end||directoryOffset+46>end)throw Error('Expected one standard capture artifact.');
  const p=directoryOffset;
  if(zip.readUInt32LE(p)!==0x02014b50)throw Error('Invalid artifact directory entry.');
  const flags=zip.readUInt16LE(p+8),method=zip.readUInt16LE(p+10),expectedCrc=zip.readUInt32LE(p+16);
  const compressed=zip.readUInt32LE(p+20),size=zip.readUInt32LE(p+24);
  const nameLength=zip.readUInt16LE(p+28),extraLength=zip.readUInt16LE(p+30),entryComment=zip.readUInt16LE(p+32);
  const entryDisk=zip.readUInt16LE(p+34),local=zip.readUInt32LE(p+42);
  const directoryEntryEnd=p+46+nameLength+extraLength+entryComment;
  if(directoryEntryEnd!==end||entryDisk!==0||size>WEBSITE_LIMIT||compressed>WEBSITE_LIMIT+65536||
      nameLength!==12||zip.subarray(p+46,p+46+nameLength).toString('utf8')!=='capture.json'||
      (flags&(0x0001|0x0040|0x2000))!==0||![0,8].includes(method)||local+30>directoryOffset||
      zip.readUInt32LE(local)!==0x04034b50)throw Error('Invalid or oversized capture artifact.');
  const localFlags=zip.readUInt16LE(local+6),localMethod=zip.readUInt16LE(local+8);
  const localNameLength=zip.readUInt16LE(local+26),localExtraLength=zip.readUInt16LE(local+28);
  const offset=local+30+localNameLength+localExtraLength;
  if(localFlags!==flags||localMethod!==method||localNameLength!==nameLength||
      zip.subarray(local+30,local+30+localNameLength).toString('utf8')!=='capture.json'||
      offset+compressed>directoryOffset)throw Error('Invalid local capture entry.');
  const descriptor=(flags&0x0008)!==0;
  if(!descriptor&&(zip.readUInt32LE(local+14)!==expectedCrc||
      zip.readUInt32LE(local+18)!==compressed||zip.readUInt32LE(local+22)!==size))throw Error('Capture header mismatch.');
  const payload=zip.subarray(offset,offset+compressed);
  if(method===0&&compressed!==size)throw Error('Stored capture size mismatch.');
  let result:Buffer;
  try{result=method===0?Buffer.from(payload):inflateRawSync(payload,{maxOutputLength:WEBSITE_LIMIT});}
  catch{throw Error('Capture compression is invalid or exceeds the limit.');}
  if(result.length!==size||crc32(result)!==expectedCrc)throw Error('Capture size or CRC validation failed.');
  return result;
}

export function githubWebsiteRunner(token:string,send:typeof fetch=fetch,wait:(ms:number)=>Promise<void> = sleep,timeoutMs=9*60*1000){
  const api='https://api.github.com/repos/'+repository;
  const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'};
  async function req<T>(path:string,body?:unknown,method=body===undefined?'GET':'POST'):Promise<T>{
    const res=await send(api+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});
    if(!res.ok)throw Error('Website runner: GitHub '+method+' returned '+res.status+'. Check Contents write and Actions read permissions.');
    return await res.json() as T;
  }
  return async(job:{url:string;single:boolean;states:boolean;additionalOrigins?:string[]})=>{
    const id=randomUUID(),branch='appforge/website-capture/'+id;
    let branchCreated=false;
    try{
      const head=await req<{object:{sha:string}}>('/git/ref/heads/'+base);
      const parent=await req<{tree:{sha:string}}>('/git/commits/'+head.object.sha);
      const tree=await req<{sha:string}>('/git/trees',{base_tree:parent.tree.sha,tree:[{path:'appforge/website-capture-request.json',mode:'100644',type:'blob',content:JSON.stringify(job)}]});
      const commit=await req<{sha:string}>('/git/commits',{message:'AppForge authorized public website capture '+id,tree:tree.sha,parents:[head.object.sha]});
      await req('/git/refs',{ref:'refs/heads/'+branch,sha:commit.sha});
      branchCreated=true;
      const deadline=Date.now()+timeoutMs;
      while(Date.now()<deadline){
        await wait(4000);
        const result=await req<{workflow_runs:{id:number;name:string;head_sha:string;status:string;conclusion:string|null;html_url:string}[]}>('/actions/runs?branch='+encodeURIComponent(branch)+'&head_sha='+commit.sha+'&per_page=10');
        const run=result.workflow_runs.find(r=>r.name==='AppForge website capture'&&r.head_sha===commit.sha);
        if(!run||run.status!=='completed')continue;
        if(run.conclusion!=='success')throw Error('Website browser job failed: '+run.html_url);
        const list=await req<{artifacts:{id:number;name:string;expired:boolean;size_in_bytes:number}[]}>('/actions/runs/'+run.id+'/artifacts');
        const artifact=list.artifacts.find(a=>a.name==='website-capture'&&!a.expired);
        if(!artifact||artifact.size_in_bytes>WEBSITE_LIMIT+65536)throw Error('Capture artifact missing or too large: '+run.html_url);
        const res=await send(api+'/actions/artifacts/'+artifact.id+'/zip',{headers,redirect:'manual',signal:AbortSignal.timeout(20000)});
        let download=res;
        if(res.status===302||res.status===307){
          const u=URL.parse(res.headers.get('location')??'');
          if(!u||u.protocol!=='https:'||u.username||u.password)throw Error('Unsafe GitHub artifact redirect.');
          download=await send(u,{redirect:'error',signal:AbortSignal.timeout(30000)});
        }
        const bytes=await readBounded(download,WEBSITE_LIMIT+65536);
        return validateStudy(JSON.parse(unzipCapture(bytes).toString('utf8')));
      }
      throw Error('Website browser job did not finish in nine minutes. Check GitHub Actions or import a local capture.');
    }finally{
      // Delete the temporary public branch on success, failure, or timeout.
      if(branchCreated)await send(api+'/git/refs/heads/'+branch,{method:'DELETE',headers,redirect:'error',signal:AbortSignal.timeout(15000)}).catch(()=>{});
    }
  };
}
