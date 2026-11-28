import test from 'node:test';
import assert from 'node:assert/strict';
import {executeProject} from '../server/execution-engine.ts';
for(const fixture of [{entry:'main.js',content:'console.log(6*7)'},{entry:'main.py',content:'print(6*7)'},{entry:'main.m',content:'disp(6*7);'}]){
 test('isolated execution: '+fixture.entry,async()=>{
  const result=await executeProject({version:1,entry:fixture.entry,files:[{path:fixture.entry,content:fixture.content},{path:'README.md',content:'trusted fixture'}]});
  assert.equal(result.exitCode,0,result.stderr);assert.equal(result.stdout.trim(),'42');assert.equal(result.timedOut,false);
 });
}
