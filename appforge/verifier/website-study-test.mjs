import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {captureWebsite,compareStudies} from './website-study.mjs';
import {validateStudy} from '../server/website-store.ts';

const serve=async(color)=>{
  const server=createServer((req,res)=>{
    res.setHeader('Content-Type','text/html');
    res.end('<!doctype html><html lang="en"><head><title>Website test</title><style>body{font-family:Arial;color:'+color+';background:white}main{padding:24px}button{padding:8px;border-radius:6px}@media(max-width:600px){main{padding:8px}}</style></head><body><main><h1>Fixture</h1><button>Start</button><details><summary>Options</summary>Visible expanded content</details><form><label>Email<input type="email" required></label></form><a href="/about">About</a></main></body></html>');
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  return {server,url:'http://127.0.0.1:'+server.address().port};
};
const a=await serve('#112233'),b=await serve('#cc3333');
try{
  const reference=validateStudy(await captureWebsite(a.url,{local:true,maxPages:2,states:true}));
  const candidate=validateStudy(await captureWebsite(b.url,{local:true,maxPages:1}));
  assert.deepEqual(reference.widths,[1440,768,390]);
  assert.equal(reference.pages.length,2);
  assert.equal(reference.pages[0].states.length,1);
  assert.ok(reference.pages[0].views[0].blueprint.headings.some(h=>h.text==='Fixture'));
  assert.ok(reference.pages[0].views[0].blueprint.forms.length);
  const same=await compareStudies(reference,reference);
  assert.ok(same.results.every(v=>v.similarity===100));
  const diff=await compareStudies(reference,candidate);
  assert.ok(diff.results.some(v=>v.similarity<100));
  assert.ok(diff.results.some(v=>v.missing));
  assert.throws(()=>validateStudy({...reference,pages:[{...reference.pages[0],views:[{...reference.pages[0].views[0],digest:'wrong'},...reference.pages[0].views.slice(1)]}]}),/digest/);
  await assert.rejects(captureWebsite('http://127.0.0.1:5000'),/public HTTPS/);
  console.log('PASS: actual Chromium captures, multi-page and mobile measurements, disclosure states, pixel differences, missing-page detection and evidence validation.');
}finally{a.server.close();b.server.close();}
