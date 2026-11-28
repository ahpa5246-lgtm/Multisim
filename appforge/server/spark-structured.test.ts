import test from 'node:test';
import assert from 'node:assert/strict';
import {generateProject} from './project-agent.ts';
import {initialMission} from './store.ts';
import {geminiProvider} from './provider.ts';
test('Spark requests structured responses for each of four phases',async()=>{
 const outputs=[{architecture:'Modules'},{entry:'main.js',files:[{path:'main.js',purpose:'entry',action:'write'},{path:'README.md',purpose:'docs',action:'write'}]},{path:'main.js',content:'console.log(42)'},{path:'README.md',content:'Documentation'},{fixes:[],feedback:'coherent'}];
 const keys=['architecture','entry','content','content','fixes'];let n=0;
 const provider=geminiProvider('test',async(_url,init)=>{const req=JSON.parse(String(init?.body));assert.ok(req.generationConfig.responseJsonSchema.properties.output.properties[keys[n]]);const raw=JSON.stringify({output:outputs[n++],verdict:'accept'});return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:raw}]}}]});});
 const result=await generateProject(provider,{...initialMission,model:'gemini-test'},{});assert.equal(result.project.files.length,2);assert.equal(n,5);
});
