import test from 'node:test';
import assert from 'node:assert/strict';
import {validateDesktopCases} from './desktop-engine.ts';
test('desktop tests require a real assertion and bounded coordinates',()=>{
 assert.throws(()=>validateDesktopCases([{requirementId:'x',steps:[{action:'key',value:'F2'}]}]));
 assert.throws(()=>validateDesktopCases([{requirementId:'x',steps:[{action:'click',x:-1,y:20},{action:'window-title',value:'Ready'}]}]));
 assert.doesNotThrow(()=>validateDesktopCases([{requirementId:'x',steps:[{action:'key',value:'F2'},{action:'window-title',value:'Changed'}]}]));
});
