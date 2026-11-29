import {createServer} from 'node:http';
import {timingSafeEqual,createHash} from 'node:crypto';
import {validateProject,projectDigest} from './project-bundle.ts';
import {verifyDesktopProject,type DesktopCase} from './desktop-engine.ts';
import {executeProject} from './execution-engine.ts';
import {verifyApiProject,type ApiCase} from './api-engine.ts';
import {buildWebProject} from './web-build.ts';
import {verifyBrowserProject,type BrowserCase} from './browser-engine.ts';
import {readFile} from 'node:fs/promises';
import {evaluateExecution,type AcceptanceCase} from './acceptance-suite.ts';
const suitePath=process.env.APPFORGE_ACCEPTANCE_SUITE_PATH;
const suite=suitePath?JSON.parse(await readFile(suitePath,'utf8')) as {application:string;cases:AcceptanceCase[];browserCases?:BrowserCase[];apiCases?:ApiCase[];desktopCases?:DesktopCase[]}:undefined;
if(suite&&(!suite.application||!Array.isArray(suite.cases)||suite.cases.length>100))throw new Error('Invalid operator acceptance suite');
const token=process.env.APPFORGE_PROJECT_VERIFIER_TOKEN;
if(!token || token.length<24) throw new Error('Configure a verifier token of at least 24 characters.');
const hash=(s:string)=>createHash('sha256').update(s).digest();
let busy=false;
const server=createServer(async(req,res)=>{
  const send=(status:number,data:unknown)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
  if(req.method!=='POST'||req.url!=='/verify') return send(404,{error:'Not found'});
  if(!timingSafeEqual(hash(req.headers.authorization??''),hash('Bearer '+token))) return send(401,{error:'Unauthorized'});
  if(busy) return send(429,{error:'Verifier busy'});
  busy=true;
  try{
    const chunks:Buffer[]=[];let length=0;
    for await(const chunk of req){const b=Buffer.from(chunk);length+=b.length;if(length>8*1024*1024){send(413,{error:'Too large'});return;}chunks.push(b);}
    const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const project=validateProject(body.project);
    const digest=projectDigest(project);
    if(body.digest!==digest) return send(400,{error:'Digest mismatch'});
    if(project.entry.endsWith('.html')){
      const cases=suite&&suite.application===body.application?suite.browserCases??[]:[];
      if(project.files.some(f=>f.path==='package.json')){
        try{
          const built=await buildWebProject(project);
          const checks=await verifyBrowserProject(built.artifact,cases);
          return send(200,{digest,checks,execution:{build:'passed',artifactDigest:built.artifactDigest}});
        }catch(error){return send(200,{digest,checks:[],execution:{build:'failed',error:String(error).slice(0,12000)}});}
      }
      const checks=await verifyBrowserProject(project,cases);
      return send(200,{digest,checks});
    }
    if(suite&&suite.application===body.application&&suite.apiCases?.length){
      const checks=await verifyApiProject(project,suite.apiCases);
      return send(200,{digest,checks});
    }
    if(suite&&suite.application===body.application&&suite.desktopCases?.length){
      const checks=await verifyDesktopProject(project,suite.desktopCases);
      return send(200,{digest,checks});
    }
    if(project.entry.endsWith('.py')&&project.files.some(f=>f.path.startsWith('tests/')&&f.path.endsWith('.py'))){
      const result=await executeProject(project,true);
      return send(200,{digest,checks:[],execution:{diagnosticOnly:true,...result}});
    }
    const result=await executeProject(project);
    // Execution alone cannot prove functional parity. Never turn model-authored assertions into independent checks.
    const checks=suite&&suite.application===body.application?evaluateExecution(project,result,suite.cases):[];
    return send(200,{digest,checks,execution:result});
  }catch(error){return send(400,{error:error instanceof Error?error.message:'Verification failed'});}
  finally{busy=false;}
});
server.requestTimeout=45000;
server.listen(Number(process.env.PORT||4180),'127.0.0.1');
