import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateExecution} from './acceptance-suite.ts';
import {projectDigest,type ProjectBundle} from './project-bundle.ts';
const project:ProjectBundle={version:1,entry:'main.js',files:[{path:'main.js',content:'console.log(42)'},{path:'README.md',content:'fixture'}]};
const result={digest:projectDigest(project),runtime:'node' as const,exitCode:0,stdout:'42\n',stderr:'',timedOut:false,truncated:false};
const cases=[{requirementId:'result',kind:'stdout-exact' as const,expected:'42'}];
test('trusted oracle evaluates observed output, not generated assertions',()=>{assert.equal(evaluateExecution(project,result,cases)[0].passed,true);assert.equal(evaluateExecution(project,{...result,stdout:'43'},cases)[0].passed,false);assert.equal(evaluateExecution(project,{...result,exitCode:1},cases)[0].passed,false);assert.equal(evaluateExecution(project,{...result,timedOut:true},cases)[0].passed,false);});
test('empty or duplicated oracle cannot imply success',()=>{assert.deepEqual(evaluateExecution(project,result,[]),[]);assert.throws(()=>evaluateExecution(project,result,[...cases,...cases]));assert.throws(()=>evaluateExecution(project,result,[{...cases[0],expected:''}]));});
