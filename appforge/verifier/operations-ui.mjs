import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { openStore, initialMission } from '../server/store.ts';

const state=await mkdtemp(join(tmpdir(),'appforge-ui-'));
const store=openStore(join(state,'guild.sqlite'),[]);
const mission=store.saveMission({...initialMission,application:'UI acceptance fixture',objectives:'Exercise real operational tabs'});
const taskId=store.listTasks()[0].id;
store.saveRun(undefined,{taskId,stage:'Blueprint',status:'approval',revision:0,retries:0,events:[{timestamp:new Date().toISOString(),stage:'Blueprint',kind:'completed',detail:'Implement and test the fixture'}]});
store.close();

const env={...process.env,APPFORGE_HOSTED:'false',APPFORGE_DATA_DIR:state,APPFORGE_WEBHOOK_URL:'',APPFORGE_HEALING_LAB_START_ID:''};
const api=spawn(process.execPath,['server/index.ts'],{env,stdio:'inherit'});
const vite=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{env,stdio:'inherit'});
let browser;
async function ready(url){
  for(let i=0;i<100;i++){try{if((await fetch(url)).ok)return;}catch{}await new Promise(r=>setTimeout(r,250));}
  throw Error('Server did not start: '+url);
}
try{
  await ready('http://127.0.0.1:4174/api/guild');
  await ready('http://127.0.0.1:5173');
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({acceptDownloads:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5173');
  await page.getByText('Connected',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Blueprints & Reports',exact:true}).click();
  await page.getByText('Implement and test the fixture',{exact:true}).first().waitFor();
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export report (JSON)'}).click();
  const download=await downloadPromise;
  const report=JSON.parse(await readFile(await download.path(),'utf8'));
  assert.equal(report.plan,'Implement and test the fixture');
  await page.getByRole('button',{name:'Approve current plan'}).click();
  await page.getByText('Plan approved. Continue in Command Center.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Memory Vault',exact:true}).click();
  await page.getByLabel('Title',{exact:true}).fill('UI lesson');
  await page.getByLabel('Lesson',{exact:true}).fill('Actual stored note');
  await page.getByRole('button',{name:'Save note'}).click();
  await page.getByText('Note saved as unverified.',{exact:true}).waitFor();
  await page.getByRole('searchbox',{name:'Search'}).fill('UI lesson');
  await page.getByText('UI lesson · Unverified note',{exact:true}).waitFor();
  await page.getByRole('searchbox',{name:'Search'}).fill('missing');
  await page.getByText('0 matching lessons',{exact:true}).waitFor();
  await page.reload();
  await page.getByText('Connected',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Memory Vault',exact:true}).click();
  await page.getByText('UI lesson · Unverified note',{exact:true}).click();
  await page.getByText('Actual stored note',{exact:true}).waitFor();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Delete lesson'}).click();
  await page.getByText('Lesson deleted.',{exact:true}).waitFor();
  await page.getByRole('button',{name:/Courier & Alerts/}).click();
  await page.getByText('Workflow approval',{exact:false}).first().waitFor();
  await page.getByRole('button',{name:'Mark all read'}).click();
  await page.getByText('All alerts marked read.',{exact:true}).waitFor();
  const snapshot=await (await fetch('http://127.0.0.1:4174/api/guild')).json();
  assert.equal(snapshot.run.status,'ready');
  assert.ok(snapshot.operations.alerts.every(a=>a.read));
  assert.equal(snapshot.operations.lessons.length,0);
  await page.getByRole('button',{name:'Website Studio',exact:true}).click();
  await page.getByRole('button',{name:'Validate script with native engine'}).click();
  await page.getByText(/Script syntax valid; 0 errors/).waitFor();
  const craft=await (await fetch('http://127.0.0.1:4174/api/craft')).json();
  assert.equal(craft.catalog.available,true);
  assert.equal(craft.results.length,1);
  assert.equal(craft.results[0].result.valid,true);
  await page.getByLabel('Investigation operation').selectOption('core_brief_write');
  await page.getByRole('button',{name:'Run native investigation'}).click();
  await page.getByText(/Write investigation brief · native result recorded/).waitFor();
  await page.reload();
  await page.getByText('Connected',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Website Studio',exact:true}).click();
  await page.getByText(/Script syntax valid; 0 errors/).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS: real report export and approval, SQLite note persistence, search, deletion and notification acknowledgements.');
}finally{
  await browser?.close();api.kill();vite.kill();
  await new Promise(r=>setTimeout(r,500));
  await rm(state,{recursive:true,force:true});
}
