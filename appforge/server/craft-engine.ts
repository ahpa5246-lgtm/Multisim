import { spawn } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { constants } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Mission } from '../src/contracts.ts';
import { webScope } from './website-store.ts';

export const engineRelease='v0.6.1-nightly.20261204.47284095854.1.g43e0021289ee';
export const MAX_ENGINE_REQUEST=5*1024*1024;
export type NativeTool='walkthrough'|'pixels';
export type NativeResult={id:string;tool:NativeTool;createdAt:string;engine:string;inputDigest:string;result:unknown;summary:string};
export type NativeCatalog={available:boolean;version?:string;tools:{id:string;name:string;group:string}[];error?:string;release:string};
const defaultPath=fileURLToPath(new URL('../.craft-engine/craft-anything-cli',import.meta.url));
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Expected an object.');return v as Record<string,unknown>;};
function png(value:unknown){
  if(typeof value!=='string'||value.length>2400000||!/^[-+/A-Za-z0-9=]+$/.test(value))throw Error('PNG exceeds the permitted size or is invalid.');
  const b=Buffer.from(value,'base64');
  if(b.length<33||b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||b.subarray(12,16).toString()!=='IHDR'||b.readUInt32BE(8)!==13)throw Error('Expected a PNG image.');
  const w=b.readUInt32BE(16),h=b.readUInt32BE(20);
  if(!w||!h||w>1600||h>1200||w*h>1920000)throw Error('PNG must be at most 1600 × 1200.');
  return value;
}
export function toolInput(tool:unknown,input:unknown){
  const v=obj(input);
  if(tool==='walkthrough'){
    const script=v.script;
    if(!script||typeof script!=='object'||JSON.stringify(script).length>32000)throw Error('Provide a walkthrough JSON script under 32 KiB.');
    return {command:'web-walkthrough-check',params:{script},tool:'walkthrough' as const};
  }
  if(tool==='pixels'){
    const before=png(v.before),after=png(v.after);
    return {command:'web-pixels-compare',params:{before:{base64:before},after:{base64:after},tolerance:24,common_area:true},tool:'pixels' as const};
  }
  throw Error('This tool is not exposed to the hosted engine.');
}
export function nativeEngine(path=process.env.APPFORGE_CRAFT_CLI??defaultPath){
  if(!isAbsolute(path))throw Error('APPFORGE_CRAFT_CLI must be an absolute executable path.');
  async function run(args:string[],input?:unknown,timeout=30000){
    await access(path,constants.X_OK);
    const dir=await mkdtemp(join(tmpdir(),'appforge-craft-'));
    try{
      return await new Promise<string>((resolve,reject)=>{
        // No shell, inherited credentials, browser, user file paths or external network tools.
        const child=spawn(path,args,{cwd:dir,env:{PATH:process.env.PATH??'/usr/bin:/bin',HOME:dir,XDG_CONFIG_HOME:dir,CRAFT_ANYTHING_CONFIG_DIR:dir,LANG:'C.UTF-8'},stdio:['pipe','pipe','pipe'],timeout,killSignal:'SIGKILL'});
        const chunks:Buffer[]=[];let size=0,err='',failed=false;
        child.stdout.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>1024*1024){failed=true;child.kill('SIGKILL');}else chunks.push(chunk);});
        child.stderr.on('data',(chunk:Buffer)=>{err=(err+chunk.toString()).slice(-1000);});
        child.stdin.on('error',()=>{});
        child.once('error',reject);
        child.once('close',code=>{if(failed)reject(Error('Native output exceeded 1 MiB.'));else if(code!==0)reject(Error('Craft engine exited '+code+': '+err));else resolve(Buffer.concat(chunks).toString('utf8'));});
        child.stdin.end(input===undefined?'':JSON.stringify(input));
      });
    }finally{await rm(dir,{recursive:true,force:true});}
  }
  let catalogCache:NativeCatalog|undefined;
  async function catalog(refresh=false):Promise<NativeCatalog>{
    if(catalogCache&&!refresh)return catalogCache;
    try{
      const version=(await run(['--version'])).trim();
      const raw=JSON.parse(await run(['--clean-room','commands']));
      const rows=Array.isArray(raw)?raw:Array.isArray(raw.commands)?raw.commands:[];
      const tools=rows.filter((x:unknown)=>x&&typeof x==='object').map((x:Record<string,unknown>)=>({id:String(x.tool??x.command??'').slice(0,150),name:String(x.title??x.command??'').slice(0,150),group:String(x.toolset??'Other').slice(0,80)})).filter((x:{id:string})=>x.id);
      if(!tools.some((t:{id:string})=>t.id==='web_pixels_compare')||!tools.some((t:{id:string})=>t.id==='web_walkthrough_check'))throw Error('Required native tools were not found in the installed catalog.');
      catalogCache={available:true,version,tools,release:engineRelease};
    }catch(error){catalogCache={available:false,tools:[],release:engineRelease,error:error instanceof Error?error.message:'Native engine unavailable'};}
    return catalogCache;
  }
  async function execute(tool:unknown,input:unknown):Promise<NativeResult>{
    const call=toolInput(tool,input),status=await catalog();
    if(!status.available)throw Error('Native Craft engine unavailable: '+status.error);
    const raw=JSON.parse(await run(['--clean-room',call.command,'--json','-'],call.params,45000));
    if(raw?.error||raw?.isError)throw Error('Craft engine rejected the input.');
    const result=raw?.result??raw;
    if(call.tool==='walkthrough'&&typeof result?.valid!=='boolean')throw Error('Native checker returned an unexpected result.');
    if(call.tool==='pixels'&&(typeof result?.layout_similarity!=='number'||typeof result?.perceptual_similarity!=='number'))throw Error('Native pixel comparator returned an unexpected result.');
    const summary=call.tool==='walkthrough'?'Script syntax '+(result.valid?'valid':'invalid')+'; '+result.errors+' errors, '+result.warnings+' warnings. Browser execution not performed.':'Native visual comparison: layout '+Math.round(result.layout_similarity*100)+'%, perceptual detail '+Math.round(result.perceptual_similarity*100)+'%. Not behavior parity.';
    return {id:randomUUID(),tool:call.tool,createdAt:new Date().toISOString(),engine:status.version??engineRelease,inputDigest:hash(call.params),result,summary};
  }
  return {catalog,execute};
}
export function openCraftStore(db:DatabaseSync){
  db.exec('CREATE TABLE IF NOT EXISTS craft_results(scope TEXT NOT NULL,id TEXT PRIMARY KEY,data TEXT NOT NULL)');
  return {
    list(mission:Mission):NativeResult[]{return db.prepare('SELECT data FROM craft_results WHERE scope=? ORDER BY rowid DESC LIMIT 30').all(webScope(mission)).map(r=>JSON.parse(String(r.data)) as NativeResult);},
    save(mission:Mission,result:NativeResult){db.prepare('INSERT INTO craft_results VALUES (?,?,?)').run(webScope(mission),result.id,JSON.stringify(result));},
    remove(mission:Mission,id:unknown){if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid evidence ID.');db.prepare('DELETE FROM craft_results WHERE scope=? AND id=?').run(webScope(mission),id);},
    context(mission:Mission){return this.list(mission).slice(0,5).map(r=>({tool:r.tool,summary:r.summary,engine:r.engine,inputDigest:r.inputDigest,createdAt:r.createdAt,qualification:'Operator-supplied comparison or syntax check; not independent acceptance.'}));}
  };
}
