import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRuntime,executionArguments} from './execution-engine.ts';
test('runtime selection is explicit and rejects unsupported entries',()=>{
 assert.equal(selectRuntime('src/index.mjs'),'node');assert.equal(selectRuntime('main.py'),'python');assert.equal(selectRuntime('main.m'),'octave');
 assert.throws(()=>selectRuntime('Dockerfile'));
});
test('execution uses trusted image, no network and no privileged flags',()=>{
 for(const runtime of ['node','python','octave'] as const){
  const args=executionArguments(runtime,'fixture','/tmp/fixture','main.js');
  for(const flag of ['--network=none','--read-only','--cap-drop=ALL','--pull=never','--user=65532:65532'])assert.ok(args.includes(flag));
  assert.ok(!args.includes('--privileged'));assert.equal(args.at(-1),'/work/main.js');
 }
});
