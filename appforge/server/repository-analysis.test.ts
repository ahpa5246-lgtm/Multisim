import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeRepositories} from './repository-analysis.ts';
test('reads pinned source and ignores unsafe paths',async()=>{
 const sha='a'.repeat(40),content='MIT';
 const requests:string[]=[];
 const result=await analyzeRepositories({query:'fixture',candidates:[{name:'owner/repo',url:'https://github.com/owner/repo',revision:sha,reportedLicense:'MIT',description:'',branch:'main',pushedAt:'',stars:0}]},'license',async input=>{
 const url=String(input);requests.push(url);
 return Response.json(url.includes('/git/trees/')?{tree:[{path:'LICENSE',type:'blob',size:3},{path:'../bad',type:'blob',size:3}]}:{type:'file',path:'LICENSE',encoding:'base64',content:Buffer.from(content).toString('base64')});
 });
 assert.equal(requests.length,2);assert.ok(requests.every(x=>x.includes(sha)));assert.equal(result[0].excerpts?.[0].excerpt,'MIT');
});
