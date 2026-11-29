import {validateProject,projectDigest,type ProjectBundle} from './project-bundle.ts';
import {generateProject} from './project-agent.ts';
import type {Provider} from './provider.ts';
import type {Mission} from '../src/contracts.ts';
import type {SaveProjectDraft,DraftRef} from './project-draft.ts';
import type {ProjectDiagnostic,DiagnosticResult} from './github-diagnostics.ts';

export const labFixture:ProjectBundle={version:1,entry:'main.py',files:[
 {path:'main.py',content:'from arithmetic import multiply\nif __name__ == "__main__":\n    print(multiply(6, 7))\n'},
 {path:'arithmetic.py',content:'def multiply(a, b):\n    return a + b\n'},
 {path:'tests/test_arithmetic.py',content:'import unittest\nfrom arithmetic import multiply\nclass ArithmeticTests(unittest.TestCase):\n    def test_product(self):\n        self.assertEqual(multiply(6, 7), 42)\n'}
]};
export type LabCase='arithmetic'|'syntax'|'import'|'integration';
export function labCase(kind:LabCase):ProjectBundle{
 const p=structuredClone(labFixture);
 if(kind==='syntax')p.files.find(f=>f.path==='arithmetic.py')!.content='def multiply(a, b)\n    return a * b\n';
 if(kind==='import')p.files.find(f=>f.path==='arithmetic.py')!.content='from unavailable_arithmetic_dependency import product\ndef multiply(a,b):\n    return product(a,b)\n';
 if(kind==='integration'){
  p.files.find(f=>f.path==='arithmetic.py')!.content='from helper import product\ndef multiply(a,b):\n    return product(a)\n';
  p.files.push({path:'helper.py',content:'def product(a,b):\n    return a*b\n'});
 }
 return validateProject(p);
}
export type LabResult={status:'running'|'passed'|'failed'|'blocked';detail:string;attempts:{commit:string;digest:string;status:DiagnosticResult['status'];url?:string}[];input:number;output:number;usageKnown:boolean;branch?:string};
export async function runHealingLab(mission:Mission,call:Provider,save:SaveProjectDraft,diagnose:ProjectDiagnostic,record:(state:LabResult)=>void,wait:()=>Promise<void>=()=>new Promise(r=>setTimeout(r,15000)),kind:LabCase='arithmetic'):Promise<LabResult>{
 const state:LabResult={status:'running',detail:'Starting isolated '+kind+' fault fixture',attempts:[],input:0,output:0,usageKnown:true};
 const update=(detail:string,status:LabResult['status']='running')=>{state.detail=detail;state.status=status;record(structuredClone(state));};
 const fixture=labCase(kind);
 let candidate=fixture,draft:DraftRef|undefined;
 const locked=candidate.files.filter(f=>f.path!=='arithmetic.py');
 const labMission={...mission,application:'Self-Healing Lab '+kind+' fixture',objectives:'Repair the implementation of multiply(a,b) according to actual diagnostic evidence. Preserve all other files exactly. Implement ordinary arithmetic without hard-coded test values.',retryLimit:2};
 try{
  update(state.detail);
  for(let attempt=0;attempt<=2;attempt++){
   draft=await save(mission.repository,'self-healing-lab-'+kind,candidate,draft);
   state.branch=draft.branch;update('Waiting for immutable acceptance evidence for '+draft.commit);
   let result=await diagnose(mission.repository,draft);
   for(let i=0;i<40&&result.status==='pending';i++){await wait();result=await diagnose(mission.repository,draft);}
   if(result.digest!==draft.digest||result.commit!==draft.commit)throw Error('Evidence identity mismatch');
   state.attempts.push({commit:draft.commit,digest:draft.digest,status:result.status,url:result.url});
   update('Execution '+result.status+' for '+draft.commit);
   if(result.status==='pending'||result.status==='unavailable'){update(result.detail,'blocked');return state;}
   if(attempt===0&&result.status!=='failed'){update('Negative control did not fail; no healing proof','failed');return state;}
   if(result.status==='passed'){update('Observed failing baseline followed by repaired candidate passing fixed acceptance checks','passed');return state;}
   if(attempt===2){update('Repair budget exhausted','failed');return state;}
   update('Spark repairing based on actual diagnostic evidence');
   const oldDigest=projectDigest(candidate);
   const generated=await generateProject(call,labMission,{immutableFiles:locked.map(f=>f.path)},candidate,result.detail,{checkpoint:{phase:'implementation',architecture:'Small Python arithmetic module. Only arithmetic.py is editable.',plan:{entry:candidate.entry,files:candidate.files.map(f=>({path:f.path,purpose:f.path==='arithmetic.py'?'arithmetic implementation':'immutable fixture',action:f.path==='arithmetic.py'?'write':'keep'}))},files:candidate.files,pending:['arithmetic.py'],integrationRound:0,feedback:result.detail}});
   if(generated.usage){state.input+=generated.usage.input;state.output+=generated.usage.output;}else state.usageKnown=false;
   candidate=validateProject(generated.project);
   if(candidate.files.length!==fixture.files.length||candidate.entry!==fixture.entry||locked.some(f=>candidate.files.find(x=>x.path===f.path)?.content!==f.content))throw Error('Spark attempted to alter locked fixture files');
   if(projectDigest(candidate)===oldDigest)throw Error('Spark made no repair');
  }
 }catch(e){update(String(e).slice(0,2000),'blocked');}
 return state;
}
