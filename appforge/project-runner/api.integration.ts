import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyApiProject} from '../server/api-engine.ts';
test('real HTTP requests verify state changes and detect incorrect responses',async()=>{
 const project={version:1,entry:'server.mjs',files:[{path:'server.mjs',content:`import {createServer} from 'node:http';const items=[];createServer(async(req,res)=>{if(req.url!='/items'){res.writeHead(404);return res.end();}if(req.method==='POST'){let s='';for await(const c of req)s+=c;items.push(JSON.parse(s));res.writeHead(201);return res.end(JSON.stringify(items.at(-1)));}res.end(JSON.stringify(items));}).listen(Number(process.env.PORT),'127.0.0.1');`},{path:'README.md',content:'Fixture'}]};
 const checks=await verifyApiProject(project,[{requirementId:'state',steps:[{method:'POST',path:'/items',body:{name:'a'},status:201,expected:{name:'a'}},{method:'GET',path:'/items',status:200,expected:[{name:'a'}]}]},{requirementId:'negative',steps:[{method:'GET',path:'/items',status:200,expected:[{name:'wrong'}]}]}]);
 assert.equal(checks[0].passed,true,checks[0].evidence);assert.equal(checks[1].passed,false);
});
