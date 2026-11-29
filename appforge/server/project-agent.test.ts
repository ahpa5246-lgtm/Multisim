import test from 'node:test';
import assert from 'node:assert/strict';
import {generateProject,diagnosticRepairTargets,repairDiagnosticProject} from './project-agent.ts';
import type {Provider} from './provider.ts';
import type {Mission,SparkCheckpoint} from '../src/contracts.ts';

const mission={application:'Fixture',objectives:'Two cooperating modules',restrictions:'',model:'fixture',agents:{Spark:{model:'fixture',preferences:''}}} as Mission;
const result=(value:unknown)=>({verdict:'accept' as const,output:JSON.stringify(value),usage:{input:10,output:5}});
const manifest={entry:'main.js',files:[{path:'lib.js',purpose:'library',action:'write'},{path:'main.js',purpose:'entry',action:'write'}]};
test('Spark advances through architecture, planning, individual files and selective integration repair',async()=>{
  const responses=[{architecture:'Two modules'},manifest,{path:'lib.js',content:'export const x=1;'},{path:'main.js',content:'import {x} from "./lib.js"; console.log(x);'},{fixes:['main.js'],feedback:'Export result'},{path:'main.js',content:'import {x} from "./lib.js"; export const y=x;'},{fixes:[],feedback:'Coherent'}];
  const requests:string[]=[];const checkpoints:SparkCheckpoint[]=[];
  const call:Provider=async req=>{requests.push(req.instructions);return result(responses.shift());};
  const built=await generateProject(call,mission,{},undefined,undefined,{record:(state)=>checkpoints.push(state)});
  assert.equal(requests.length,7);
  assert.equal(checkpoints.at(-1)?.phase,'complete');
  assert.equal(built.project.files.find(f=>f.path==='lib.js')?.content,'export const x=1;');
  assert.equal(built.project.files.find(f=>f.path==='main.js')?.content,'import {x} from "./lib.js"; export const y=x;');
  assert.deepEqual(built.usage,{input:70,output:35});
});
test('Spark resumes after interruption without regenerating completed files',async()=>{
  let checkpoint:SparkCheckpoint|undefined;
  const responses=[{architecture:'Two modules'},manifest,{path:'lib.js',content:'export const x=1;'}];
  await assert.rejects(generateProject(async()=>{if(!responses.length)throw new Error('Connection lost');return result(responses.shift());},mission,{},undefined,undefined,{record:s=>{checkpoint=s;}}),/Connection lost/);
  assert.equal(checkpoint?.files.length,1);
  const next=[{path:'main.js',content:'import {x} from "./lib.js"; console.log(x);'},{fixes:[],feedback:'Coherent'}];
  const built=await generateProject(async()=>result(next.shift()),mission,{},undefined,undefined,{checkpoint});
  assert.equal(next.length,0);
  assert.equal(built.project.files.length,2);
  assert.equal(built.project.files.find(f=>f.path==='lib.js')?.content,'export const x=1;');
});
test('Spark retries malformed file output without operator intervention',async()=>{
  const responses=[{architecture:'Two modules'},manifest,{path:'lib.js',content:''},{path:'lib.js',content:'export const x=1;'},{path:'main.js',content:'console.log(1);'},{fixes:[],feedback:'Coherent'}];
  const built=await generateProject(async()=>result(responses.shift()),mission,{});
  assert.equal(responses.length,0);
  assert.equal(built.project.files.length,2);
});
test('Spark enforces budget checks before every model call',async()=>{
  let calls=0;
  await assert.rejects(generateProject(async()=>{calls++;return result({architecture:'Two modules'});},mission,{},undefined,undefined,{beforeCall:()=>{if(calls>=1)throw new Error('Budget exhausted');}}),/Budget exhausted/);
  assert.equal(calls,1);
});

test('Spark rejects wrong-file output and acts on structured revise verdict',async()=>{
 const responses=[result({architecture:'Two modules'}),result(manifest),result({path:'main.js',content:'WRONG'}),result({path:'lib.js',content:'export const x=1;'}),result({path:'main.js',content:'console.log(1);'}),{...result({fixes:['main.js'],feedback:'Repair output'}),verdict:'revise' as const},result({path:'main.js',content:'console.log(2);'}),result({fixes:[],feedback:'Coherent'})];
 const built=await generateProject(async()=>responses.shift()!,mission,{});assert.equal(responses.length,0);assert.equal(built.project.files.find(f=>f.path==='main.js')?.content,'console.log(2);');
});

test('execution trace targets production source, preserving tests and manifest',async()=>{
 const project={version:1 as const,entry:'main.py',files:[{path:'main.py',content:'bad'},{path:'tests/test_main.py',content:'fixed test'},{path:'requirements.txt',content:'fixed manifest'}]};
 const evidence='File "/work/tests/test_main.py", line 2\\nFile "/work/main.py", line 4\\nAttributeError: missing';
 assert.deepEqual(diagnosticRepairTargets(project,evidence),['main.py']);
 const result=await repairDiagnosticProject(async req=>{assert.equal(JSON.parse(req.data).target.path,'main.py');return {verdict:'accept',output:JSON.stringify({path:'main.py',content:'good'})};},mission,project,evidence);
 assert.equal(result.project.files.find(f=>f.path==='main.py')?.content,'good');
 assert.equal(result.project.files.find(f=>f.path==='tests/test_main.py')?.content,'fixed test');
 assert.equal(result.project.files.find(f=>f.path==='requirements.txt')?.content,'fixed manifest');
});
