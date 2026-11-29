import test from 'node:test';import assert from 'node:assert/strict';import {runHealingLab,labFixture,labCase} from './healing-lab.ts';import {initialMission} from './store.ts';import {projectDigest} from './project-bundle.ts';
test('lab requires failed baseline and a changed candidate with locked tests',async()=>{
 let n=0;const states:any[]=[];
 const result=await runHealingLab(initialMission,async req=>{
  const target=JSON.parse(req.data).data?.target;
  return {verdict:'accept',output:JSON.stringify(target?{path:'arithmetic.py',content:'def multiply(a,b):\n    return a*b\n'}:{fixes:[],feedback:'Coherent'}),usage:{input:10,output:5}};
 },async(_r,_a,p,prior)=>({branch:prior?.branch??'appforge/drafts/self-healing-lab-test',url:'https://github.com/example/example',commit:String(++n).padStart(40,'0'),digest:projectDigest(p),paths:p.files.map(f=>f.path)}),async(_r,d)=>({digest:d.digest,commit:d.commit,status:n===1?'failed':'passed',detail:'Fixture diagnostic evidence'}),s=>states.push(s),async()=>{});
 assert.equal(result.status,'passed');assert.equal(result.attempts.length,2);assert.notEqual(result.attempts[0].digest,result.attempts[1].digest);assert.ok(result.input>0);
});
test('lab refuses a passing negative control',async()=>{
 const result=await runHealingLab(initialMission,async()=>{throw Error('must not call model')},async(_r,_a,p)=>({branch:'appforge/drafts/self-healing-lab-test',url:'',commit:'a'.repeat(40),digest:projectDigest(p),paths:p.files.map(f=>f.path)}),async(_r,d)=>({digest:d.digest,commit:d.commit,status:'passed',detail:'false positive'}),()=>{},async()=>{});
 assert.equal(result.status,'failed');
});

test('fault fixtures are distinct and preserve the independent acceptance contract',()=>{
 const variants=['arithmetic','syntax','import','integration'] as const;
 assert.equal(new Set(variants.map(k=>projectDigest(labCase(k)))).size,4);
 for(const k of variants){const p=labCase(k);assert.equal(p.files.find(f=>f.path==='tests/test_arithmetic.py')?.content,labFixture.files.find(f=>f.path==='tests/test_arithmetic.py')?.content);}
});
