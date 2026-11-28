import test from 'node:test';import assert from 'node:assert/strict';import {githubProjectDraft} from './project-draft.ts';
test('draft saving creates a new isolated branch and never claims verification',async()=>{
 const calls:{url:string;body:any;method:string}[]=[];
 const save=githubProjectDraft('test',async(url,init)=>{const path=String(url);const body=init?.body?JSON.parse(String(init.body)):undefined;calls.push({url:path,body,method:init?.method??'GET'});return Response.json(path.endsWith('/git/refs')?{}:path.endsWith('/git/trees')?{sha:'tree'}:path.endsWith('/git/commits')?{sha:'commit'}:path.includes('/git/commits/')?{tree:{sha:'base-tree'}}:path.includes('/git/ref/')?{object:{sha:'base'}}:{default_branch:'main'});});
 const project={version:1 as const,entry:'main.js',files:[{path:'main.js',content:'console.log(1)'},{path:'README.md',content:'draft'}]};
 const result=await save('https://github.com/owner/repo','Example',project);
 assert.match(result.branch,/^appforge\/drafts\/example-/);
 assert.equal(calls.at(-1)?.body.ref,'refs/heads/'+result.branch);
 assert.ok(calls.find(x=>x.url.endsWith('/git/trees'))?.body.tree.some((x:any)=>x.content.includes('UNVERIFIED DEVELOPMENT DRAFT')));
 const count=calls.length;await save('https://github.com/owner/repo','Example',project,result);assert.equal(calls.length,count);
});
