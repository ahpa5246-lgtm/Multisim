import {createServer} from 'node:http';
import {timingSafeEqual,createHash} from 'node:crypto';
import {validateProject,projectDigest} from './project-bundle.ts';
import {runOctaveProject} from './octave-runner.ts';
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
    if(!project.entry.endsWith('.m')) return send(422,{error:'Only Octave script execution is supported by this worker.'});
    const result=await runOctaveProject(project,process.env.APPFORGE_OCTAVE_IMAGE||'appforge-octave:local');
    // Execution alone cannot prove functional parity. Never turn model-authored assertions into independent checks.
    return send(200,{digest,checks:[],execution:result});
  }catch(error){return send(400,{error:error instanceof Error?error.message:'Verification failed'});}
  finally{busy=false;}
});
server.requestTimeout=45000;
server.listen(Number(process.env.PORT||4180),'127.0.0.1');
