import test from 'node:test';
import assert from 'node:assert/strict';
import {validateApiCases} from './api-engine.ts';
test('API suite accepts local stateful cases and denies external paths',()=>{
 assert.doesNotThrow(()=>validateApiCases([{requirementId:'a',steps:[{method:'POST',path:'/items',body:{name:'a'},status:201},{method:'GET',path:'/items',status:200,expected:[{name:'a'}]}]}]));
 assert.throws(()=>validateApiCases([{requirementId:'a',steps:[{method:'GET',path:'//example.com',status:200}]}]));
 assert.throws(()=>validateApiCases([{requirementId:'a',steps:[]}]));
});
