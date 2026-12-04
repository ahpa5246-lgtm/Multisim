import assert from 'node:assert/strict';
import {nativeEngine} from '../server/craft-engine.ts';
import {chromium} from 'playwright';
const engine=nativeEngine();
const status=await engine.catalog();
assert.equal(status.available,true,status.error);
assert.ok(status.tools.length>=100);
const good=await engine.execute('walkthrough',{script:[{kind:'goto',url:'https://example.com'}]});
assert.equal(good.result.valid,true);
const bad=await engine.execute('walkthrough',{script:[{kind:'click',selector:'//button'}]});
assert.equal(bad.result.valid,false);
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:320,height:320}});
  await page.setContent('<body style="background:#fff"><h1>Fixture</h1></body>');
  const a=(await page.screenshot({type:'png'})).toString('base64');
  await page.setContent('<body style="background:#b00000"><h1>Different</h1></body>');
  const b=(await page.screenshot({type:'png'})).toString('base64');
  const same=await engine.execute('pixels',{before:a,after:a});
  const diff=await engine.execute('pixels',{before:a,after:b});
  assert.equal(same.result.layout_similarity,1);
  assert.ok(diff.result.layout_similarity<1);
  assert.ok(diff.result.perceptual_similarity<same.result.perceptual_similarity);
  console.log('PASS: original Rust binary catalog, valid/invalid script and real screenshot comparison.',status.version,status.tools.length);
}finally{await browser.close();}
