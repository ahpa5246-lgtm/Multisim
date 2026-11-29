import test from 'node:test';import assert from 'node:assert/strict';import {executeProject} from '../server/execution-engine.ts';
test('scientific Python diagnostic runs candidate tests and detects failure',async()=>{
 const fixture={version:1,entry:'main.py',files:[{path:'main.py',content:'import ply.lex\nimport pandas\nimport numpy as np\ndef answer(): return np.sum([20,22])'},{path:'tests/test_main.py',content:'import unittest\nfrom main import answer\nclass Test(unittest.TestCase):\n def test_answer(self): self.assertEqual(answer(),42)'}]};
 const good=await executeProject(fixture,true);assert.equal(good.exitCode,0,good.stdout+good.stderr);assert.match(good.stdout,/Ran 1 test/);
 const bad=await executeProject({...fixture,files:[fixture.files[0],{...fixture.files[1],content:fixture.files[1].content.replace('42','43')}]},true);assert.notEqual(bad.exitCode,0);
});
