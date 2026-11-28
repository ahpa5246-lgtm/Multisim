import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createHash } from 'node:crypto';
const suite=JSON.parse(await readFile('/suite/suite.json','utf8'));
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1');
  const file=resolve('/work','.'+decodeURIComponent(url.pathname));
  if(!file.startsWith('/work/')||!['GET','HEAD'].includes(req.method))throw Error('Denied');
  const body=await readFile(file);
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(body);
 }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']});
try{
 const checks=[];
 for(const c of suite.cases){
  const context=await browser.newContext({viewport:{width:1280,height:800},acceptDownloads:false,serviceWorkers:'block'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await context.newPage();const errors=[];
  page.on('pageerror',e=>errors.push(String(e).slice(0,500)));
  let passed=false,observations=[],screenshotSha256;
  try{
   const response=await page.goto(origin+'/'+suite.entry,{timeout:5000});
   if(!response?.ok())throw Error('Entry did not load');
   for(const step of c.steps){
    const loc=page.locator(step.selector);
    if(step.action==='click')await loc.click({timeout:3000});
    else if(step.action==='fill')await loc.fill(step.value,{timeout:3000});
    else if(step.action==='press')await loc.press(step.value,{timeout:3000});
    else if(step.action==='text'){
     const actual=await loc.innerText({timeout:3000});observations.push({expected:step.value,actual:actual.slice(0,1000)});
     if(actual.trim()!==step.value.trim())throw Error('Text mismatch');
    }else if(step.action==='visible'){await loc.waitFor({state:'visible',timeout:3000});observations.push({visible:step.selector});}
    else throw Error('Unsupported step');
   }
   const screenshot=await page.screenshot({timeout:3000});
   screenshotSha256=createHash('sha256').update(screenshot).digest('hex');
   passed=errors.length===0;
  }catch(e){observations.push({error:String(e).slice(0,1000)});}
  finally{await context.close();}
  checks.push({requirementId:c.requirementId,passed,evidence:JSON.stringify({observations,errors,screenshotSha256}).slice(0,16000)});
 }
 console.log(JSON.stringify(checks));
}finally{await browser.close();server.close();}
