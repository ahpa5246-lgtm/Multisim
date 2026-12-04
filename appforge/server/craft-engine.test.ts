import {test} from 'node:test';
import assert from 'node:assert/strict';
import {toolInput,nativeEngine} from './craft-engine.ts';
test('native tool bridge permits only offline tool inputs',async()=>{
  assert.throws(()=>toolInput('shell',{}),/not exposed/);
  assert.throws(()=>toolInput('pixels',{before:'/etc/passwd',after:'abc'}),/PNG/);
  assert.equal(toolInput('walkthrough',{script:[{kind:'goto',url:'https://example.com'}]}).command,'web-walkthrough-check');
  const missing=await nativeEngine('/nonexistent/appforge-craft-engine').catalog();
  assert.equal(missing.available,false);
});
