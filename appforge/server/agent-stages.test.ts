import test from 'node:test';
import assert from 'node:assert/strict';
import {runAgentStages,stageCatalog} from './agent-stages.ts';
import type {Mission,ProviderStageRecord} from '../src/contracts.ts';
const mission={application:'Generic editor',objectives:'Edit and save files',restrictions:'',model:'test',agents:{Scout:{model:'',preferences:''},Blueprint:{model:'',preferences:''},Quill:{model:'',preferences:''}}} as Mission;
test('all specialist levels run autonomously with ordered context and recorded usage',async()=>{
 for(const role of ['Scout','Blueprint','Quill','Aegis'] as const){
  const records:ProviderStageRecord[]=[];let calls=0;
  const report=await runAgentStages(async request=>{const data=JSON.parse(request.data);assert.equal(data.prior.length,calls++);return {verdict:'accept',output:'Finding '+calls,usage:{input:1,output:2}};},mission,role,'test',{}, {records,beforeCall:()=>{},record:(r,result)=>{records.push(r);assert.equal(result.usage?.output,2);}});
  assert.equal(calls,stageCatalog[role].length);assert.equal(report.verdict,'accept');
 }
});
test('resume skips completed specialist levels; any rejected level prevents acceptance',async()=>{
 const records:ProviderStageRecord[]=[{role:'Scout',scope:'one',level:'Explorer',verdict:'revise',output:'Missing documentation'}];
 let calls=0;
 const report=await runAgentStages(async()=>{calls++;return {verdict:'accept',output:'Finding'};},mission,'Scout','one',{}, {records,beforeCall:()=>{},record:r=>records.push(r)});
 assert.equal(calls,6);assert.equal(report.verdict,'revise');
});
