import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBrowserCases} from './browser-engine.ts';
test('browser suite requires independent observable assertions',()=>{
 assert.throws(()=>validateBrowserCases([{requirementId:'x',steps:[{action:'click',selector:'button'}]}]));
 assert.doesNotThrow(()=>validateBrowserCases([{requirementId:'x',steps:[{action:'fill',selector:'input',value:'abc'},{action:'text',selector:'#output',value:'abc'}]}]));
});
