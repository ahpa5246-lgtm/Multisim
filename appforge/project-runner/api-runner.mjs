import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
const suite=JSON.parse(await readFile('/suite/suite.json','utf8'));
const checks=[];
for(const c of suite.cases){
 const dataDir=await mkdtemp('/tmp/appforge-data-');
 const port=18763;
 const child=spawn(process.execPath,['/work/'+suite.entry],{cwd:'/work',env:{PATH:process.env.PATH,HOME:dataDir,PORT:String(port),HOST:'127.0.0.1',APPFORGE_DATA_DIR:dataDir},stdio:['ignore','ignore','ignore']});
 let passed=false,observations=[];
 try{
  let ready=false;
  for(let i=0;i<30;i++){
   if(child.exitCode!==null)throw Error('Server exited before startup');
   try{const r=await fetch('http://127.0.0.1:'+port+'/',{signal:AbortSignal.timeout(500),redirect:'manual'});await r.body?.cancel();ready=true;break;}catch{await new Promise(r=>setTimeout(r,100));}
  }
  if(!ready)throw Error('Server startup timeout');
  for(const step of c.steps){
   const r=await fetch('http://127.0.0.1:'+port+step.path,{method:step.method,redirect:'manual',signal:AbortSignal.timeout(2500),headers:{'Content-Type':'application/json'},body:step.body===undefined?undefined:JSON.stringify(step.body)});
   const reader=r.body?.getReader();let chunks=[],size=0;
   if(reader)while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65536){await reader.cancel();throw Error('Response limit');}chunks.push(Buffer.from(value));}
   const raw=Buffer.concat(chunks).toString();let actual;try{actual=JSON.parse(raw);}catch{actual=raw;}
   observations.push({method:step.method,path:step.path,expectedStatus:step.status,status:r.status,expected:step.expected,actual});
   if(r.status!==step.status||('expected' in step&&!isDeepStrictEqual(actual,step.expected)))throw Error('Response mismatch');
  }
  passed=true;
 }catch(e){observations.push({error:String(e).slice(0,1000)});}
 finally{child.kill('SIGKILL');if(child.exitCode===null&&child.signalCode===null)await new Promise(r=>child.once('close',r));await rm(dataDir,{recursive:true,force:true});}
 checks.push({requirementId:c.requirementId,passed,evidence:JSON.stringify({observations}).slice(0,16000)});
}
console.log(JSON.stringify(checks));
