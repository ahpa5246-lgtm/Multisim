import {test} from 'node:test';
import assert from 'node:assert/strict';
import {websiteRunner} from './website-runner.ts';

test('website capture rejects non-public asset origins before attempting a browser job',async()=>{
  const runner=websiteRunner();
  await assert.rejects(runner.capture({approved:true,url:'https://example.com',additionalOrigins:['http://localhost']}),/public HTTPS origins/);
  await assert.rejects(runner.capture({approved:true,url:'https://example.com',additionalOrigins:['https://127.0.0.1']}),/public HTTPS origins/);
  await assert.rejects(runner.capture({approved:true,url:'http://127.0.0.1'}),/public HTTPS website URL/);
});
