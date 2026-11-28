import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyBrowserProject} from '../server/browser-engine.ts';
test('real browser checks generated multi-file application',async()=>{
 const project={version:1,entry:'index.html',files:[{path:'index.html',content:'<input id="x"><button>Run</button><output></output><script src="app.js"></script>'},{path:'app.js',content:'document.querySelector("button").onclick=()=>document.querySelector("output").textContent=document.querySelector("input").value.toUpperCase()'}]};
 const checks=await verifyBrowserProject(project,[{requirementId:'interaction',steps:[{action:'fill',selector:'#x',value:'appforge'},{action:'click',selector:'button'},{action:'text',selector:'output',value:'APPFORGE'}]},{requirementId:'negative',steps:[{action:'text',selector:'output',value:'WRONG'}]}]);
 assert.equal(checks[0].passed,true,checks[0].evidence);assert.equal(checks[1].passed,false);
});
