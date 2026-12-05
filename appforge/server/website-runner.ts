import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isIP } from 'node:net';
import { readBounded } from './bounded-response.ts';
import { WEBSITE_LIMIT, validateStudy } from './website-store.ts';
import { githubWebsiteRunner } from './website-github.ts';

function publicTarget(input:unknown){
  if(typeof input!=='string'||input.length>500)throw Error('Enter a public website URL.');
  const u=URL.parse(input);
  if(!u||u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash||!u.hostname.includes('.')||isIP(u.hostname.replaceAll('[','').replaceAll(']',''))||u.hostname.endsWith('.local')||u.hostname.endsWith('.localhost'))throw Error('Use a public HTTPS website URL without query, credentials or port.');
  return u.href;
}
function publicAssetOrigins(input:unknown):string[]{
  if(input===undefined)return [];
  if(!Array.isArray(input)||input.length>8)throw Error('Provide at most eight allowed asset origins.');
  const origins=new Set<string>();
  for(const value of input){
    if(typeof value!=='string'||value.length>500)throw Error('Invalid allowed asset origin.');
    const u=URL.parse(value);
    if(!u||u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash||u.pathname!=='/'||
      !u.hostname.includes('.')||isIP(u.hostname.replaceAll('[','').replaceAll(']',''))||u.hostname.endsWith('.local')||u.hostname.endsWith('.localhost'))
      throw Error('Asset origins must be public HTTPS origins only, such as https://cdn.example.com.');
    origins.add(u.origin);
  }
  return [...origins];
}
export function websiteRunner(){
  const remote=process.env.APPFORGE_WEBSITE_WORKER_URL?.trim();
  const token=process.env.APPFORGE_WEBSITE_WORKER_TOKEN?.trim();
  const endpoint=remote?URL.parse(remote):null;
  if(remote&&(!endpoint||endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.hash||!token||token.length<24))throw Error('Website worker requires HTTPS URL and a token of at least 24 characters.');
  const local=process.env.APPFORGE_WEBSITE_BROWSER==='true'&&process.env.APPFORGE_HOSTED!=='true';
  const githubToken=process.env.APPFORGE_GITHUB_TOKEN?.trim();
  const github=!endpoint&&!local&&githubToken&&process.env.APPFORGE_WEBSITE_GITHUB_RUNNER!=='false'?githubWebsiteRunner(githubToken):undefined;
  return {configured:Boolean(endpoint||local||github),mode:endpoint?'worker':local?'local':github?'github':'import',async capture(input:unknown){
    if(!input||typeof input!=='object')throw Error('Invalid website capture request.');
    const v=input as {url?:unknown;additionalOrigins?:unknown;approved?:unknown;states?:unknown;single?:unknown;publicJob?:unknown};
    if(v.approved!==true)throw Error('Confirm authorization to inspect this public website.');
    const target=publicTarget(v.url);
    const additionalOrigins=publicAssetOrigins(v.additionalOrigins);
    if(endpoint){
      const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({url:target,additionalOrigins,states:v.states===true,single:v.single===true}),redirect:'error',signal:AbortSignal.timeout(230000)});
      return validateStudy(JSON.parse((await readBounded(response,WEBSITE_LIMIT)).toString('utf8')));
    }
    if(github){if(v.publicJob!==true)throw Error('Confirm that the public GitHub repository may temporarily hold the URL, allowed asset origins and screenshots.');return github({url:target,additionalOrigins,states:v.states===true,single:v.single===true});}
    if(!local)throw Error('Browser worker unavailable. Import a local visitor capture or configure a trusted worker.');
    const dir=await mkdtemp(join(tmpdir(),'appforge-website-'));
    const output=join(dir,'capture.json');
    try{
      await new Promise<void>((resolve,reject)=>{
        const child=spawn(process.execPath,[fileURLToPath(new URL('../verifier/website-study.mjs',import.meta.url)),'capture',target,output,...(v.states===true?['--states']:[]),...(v.single===true?['--single']:[]),...additionalOrigins.map(origin=>'--allow-origin='+origin)],{env:{PATH:process.env.PATH,HOME:process.env.HOME,PLAYWRIGHT_BROWSERS_PATH:process.env.PLAYWRIGHT_BROWSERS_PATH},stdio:'ignore',timeout:210000,killSignal:'SIGKILL'});
        child.once('error',reject);child.once('exit',(code)=>code===0?resolve():reject(Error('Chromium study failed. Check browser installation and target accessibility.')));
      });
      if((await stat(output)).size>WEBSITE_LIMIT)throw Error('Capture is too large; retry with single page.');
      return validateStudy(JSON.parse(await readFile(output,'utf8')));
    }finally{await rm(dir,{recursive:true,force:true});}
  }};
}
