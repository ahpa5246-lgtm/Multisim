import { chromium } from 'playwright';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { BLUEPRINT_JS, LAYOUT_JS } from './website-measurements.mjs';

const WIDTHS=[1440,768,390], HEIGHT=900;
const sha=v=>createHash('sha256').update(v).digest('hex');
const clean=value=>String(value??'').slice(0,400);
const publicIPv4=ip=>{
  if(isIP(ip)!==4)return false;
  const [a,b,c]=ip.split('.').map(Number);
  return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===168||b===0||b===2))||(a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113));
};
function targetUrl(value,{local=false}={}){
  const u=new URL(value);
  if(u.username||u.password||u.hash||u.search)throw Error('Use a URL without credentials, query strings or fragments.');
  if(local&&u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname))return u;
  if(u.protocol!=='https:'||u.port||isIP(u.hostname.replace(/[\[\]]/g,''))||!u.hostname.includes('.'))throw Error('Use a public HTTPS hostname, without a custom port.');
  return u;
}
async function pinOrigin(u,local){
  if(local&&['localhost','127.0.0.1'].includes(u.hostname))return null;
  const records=await lookup(u.hostname,{all:true,family:4});
  if(!records.length||records.some(r=>!publicIPv4(r.address)))throw Error('Host does not resolve to a permitted public IPv4 address.');
  return 'MAP '+u.hostname+' '+records[0].address;
}
function trimBlueprint(b){
  const outline=(b.outline??[]).slice(0,100).map(({tag,role,box,text,font,color,background,display,flex,grid,type,alt,href})=>({tag,role,box,text:clean(text).slice(0,100),font,color,background,display,flex,grid,type,alt,href}));
  return {url:b.url,title:clean(b.title),lang:b.lang,viewport:b.viewport,page:b.page,design:b.design,a11y:b.a11y,outline,forms:(b.forms??[]).slice(0,10).map(f=>({...f,fields:f.fields.slice(0,12)})),links:(b.links??[]).slice(0,60),assets:b.assets,headings:(b.headings??[]).slice(0,30),text:String(b.text??'').slice(0,1800)};
}
async function captureWithBrowser(browser,target,{maxPages=3,local=false,additionalOrigins=[],states=false}={}){
  const start=targetUrl(target,{local});
  const allowed=new Set([start.origin,...additionalOrigins.map(s=>targetUrl(s).origin)]);
  const context=await browser.newContext({viewport:{width:1440,height:HEIGHT},deviceScaleFactor:1,colorScheme:'light',reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:false,ignoreHTTPSErrors:false});
  await context.addInitScript(()=>{window.open=()=>null;});
  const blocked=new Set();
  await context.route('**/*',async route=>{
    const req=route.request();
    let u;try{u=new URL(req.url());}catch{return route.abort();}
    if(!['GET','HEAD'].includes(req.method())||!allowed.has(u.origin)||(req.isNavigationRequest()&&u.origin!==start.origin)){blocked.add(u.origin+' '+req.method());return route.abort();}
    return route.continue();
  });
  await context.routeWebSocket('**/*',ws=>ws.close());
  const page=await context.newPage();
  const errors=[],failed=[];
  page.on('pageerror',e=>{if(errors.length<20)errors.push(clean(e.message));});
  page.on('requestfailed',r=>{if(failed.length<20){try{const u=new URL(r.url());failed.push(u.origin+u.pathname+' — '+clean(r.failure()?.errorText));}catch{}}});
  page.on('dialog',d=>d.dismiss());
  const queue=[start.pathname],seen=new Set(),pages=[];
  try{
    while(queue.length&&pages.length<maxPages){
      const pathname=queue.shift();if(seen.has(pathname))continue;seen.add(pathname);
      const url=new URL(pathname,start.origin);
      // Never follow destructive, account, payment or authentication navigation.
      if(/(?:logout|signout|delete|checkout|payment|signin|login|register|admin|account|unsubscribe|password|oauth|auth)(?:[\/._-]|$)/i.test(url.pathname))continue;
      const views=[],statesFound=[];
      for(const width of WIDTHS){
        await page.setViewportSize({width,height:HEIGHT});
        const response=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:20000});
        if(!response||response.status()>=400||new URL(page.url()).origin!==start.origin)throw Error('Navigation failed at '+url.pathname+' ('+response?.status()+').');
        await page.waitForTimeout(750);
        await page.evaluate(async()=>{await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,1500))]);});
        const b=trimBlueprint(await page.evaluate(BLUEPRINT_JS));
        const layout=await page.evaluate(LAYOUT_JS);
        layout.blocks=layout.blocks.slice(0,32);
        const screenshot=await page.screenshot({type:'jpeg',quality:65,animations:'disabled',timeout:10000});
        views.push({width,height:HEIGHT,blueprint:b,layout,screenshot:screenshot.toString('base64'),digest:sha(screenshot)});
        if(width===1440&&pages.length===0){
          for(const link of b.links){try{const u=new URL(link.href,start);if(u.origin===start.origin&&!seen.has(u.pathname)&&!queue.includes(u.pathname)&&!u.search&&!/\.(?:pdf|zip|png|jpg|svg|webp|mp4|exe|json)$/i.test(u.pathname))queue.push(u.pathname);}catch{}}
        }
        if(states&&width===390&&pages.length===0){
          // Only native disclosure widgets; do not click arbitrary application or submit controls.
          const disclosures=page.locator('details > summary:visible');
          const count=Math.min(4,await disclosures.count());
          for(let i=0;i<count;i++){
            const control=disclosures.nth(i),label=clean(await control.innerText());
            const prior=await control.evaluate(el=>el.parentElement.open);
            if(prior)continue;
            await control.click({timeout:3000});
            const after=await control.evaluate(el=>el.parentElement.open);
            if(after){const shot=await page.screenshot({type:'jpeg',quality:55,animations:'disabled'});statesFound.push({label,expanded:after,screenshot:shot.toString('base64'),digest:sha(shot)});await control.click({timeout:3000});}
          }
        }
      }
      pages.push({path:pathname,views,states:statesFound});
    }
    if(!pages.length)throw Error('No permitted page was captured.');
    return {version:1,kind:'website-study',engine:'AppForge browser / Craft Anything visitor measurements',target:start.href,capturedAt:new Date().toISOString(),widths:WIDTHS,pages,limitations:['Anonymous read-only browser; no sign-in or form submission.','Screenshots cover the first 900 CSS pixels; layout metrics include document height.','Only approved origins load; blocked assets can affect appearance.','Captured observations are not proof of full application functionality.'],blocked:[...blocked].slice(0,30),errors,failed};
  }finally{await context.close();}
}
export async function captureWebsite(target,options={}){
  const origin=targetUrl(target,options);
  const extra=(options.additionalOrigins??[]).map(s=>targetUrl(s));
  const rules=(await Promise.all([origin,...extra].map(u=>pinOrigin(u,options.local)))).filter(Boolean);
  // Pin permitted public DNS results and refuse resolution for any other hostname.
  const browser=await chromium.launch({headless:true,args:['--disable-background-networking','--disable-quic','--no-proxy-server',...(rules.length?['--host-resolver-rules='+rules.join(', ')+', MAP * ~NOTFOUND, EXCLUDE localhost']:[])]});
  try{return await captureWithBrowser(browser,target,options);}finally{await browser.close();}
}
function setOverlap(a,b){const aa=new Set(a),bb=new Set(b);return aa.size?Math.round([...aa].filter(x=>bb.has(x)).length/aa.size*100):null;}
async function comparePixels(browser,a,b){
  const page=await browser.newPage();
  try{return await page.evaluate(async({a,b})=>{
    const decode=async s=>{const im=new Image();im.src='data:image/jpeg;base64,'+s;await im.decode();const canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0);return {w:im.width,h:im.height,p:ctx.getImageData(0,0,im.width,im.height).data};};
    const x=await decode(a),y=await decode(b);if(x.w!==y.w||x.h!==y.h)return null;
    let sum=0,changed=0;for(let i=0;i<x.p.length;i+=4){const d=Math.abs(x.p[i]-y.p[i])+Math.abs(x.p[i+1]-y.p[i+1])+Math.abs(x.p[i+2]-y.p[i+2]);sum+=d;if(d/3>24)changed++;}
    return {similarity:Math.round((1-sum/(x.w*x.h*765))*10000)/100,changedPixelsPercent:Math.round(changed/(x.w*x.h)*10000)/100};
  },{a,b});}finally{await page.close();}
}
export async function compareStudies(reference,candidate){
  if(reference.kind!=='website-study'||candidate.kind!=='website-study')throw Error('Expected two website-study captures.');
  const browser=await chromium.launch({headless:true});
  try{
    const results=[];
    for(const p of reference.pages){
      const other=candidate.pages.find(x=>x.path===p.path);
      for(const v of p.views){
        const cv=other?.views.find(x=>x.width===v.width);
        if(!cv){results.push({path:p.path,width:v.width,missing:true});continue;}
        const a=v.blueprint,b=cv.blueprint;
        const metrics=await comparePixels(browser,v.screenshot,cv.screenshot);
        const structural=setOverlap(a.outline.map(x=>x.role||x.tag),b.outline.map(x=>x.role||x.tag));
        const headingCoverage=setOverlap(a.headings.map(x=>x.text),b.headings.map(x=>x.text));
        const controls=x=>x.outline.filter(e=>['button','input','select','textarea'].includes(e.tag)||['button','tab','menuitem'].includes(e.role)).map(e=>e.tag+' '+e.text);
        const colors=x=>x.design?.text_colors?.map(t=>t.value)??[];
        const fonts=x=>x.design?.fonts?.map(t=>t.value)??[];
        results.push({path:p.path,width:v.width,...metrics,structuralCoverage:structural,headingCoverage,controlCoverage:setOverlap(controls(a),controls(b)),colorCoverage:setOverlap(colors(a),colors(b)),fontCoverage:setOverlap(fonts(a),fonts(b)),referencePageHeight:v.layout.page_h,candidatePageHeight:cv.layout.page_h,referenceOverflow:v.layout.page_w>v.width,candidateOverflow:cv.layout.page_w>v.width,unnamedControlsDelta:(b.a11y?.unnamed_controls??0)-(a.a11y?.unnamed_controls??0),referenceDigest:v.digest,candidateDigest:cv.digest});
      }
    }
    return {version:1,kind:'website-comparison',reference:reference.target,candidate:candidate.target,capturedAt:new Date().toISOString(),results,limitations:['Viewport pixel similarity is not behavior parity.','Images, text, animations and permitted asset differences affect scores.','Missing pages and widths are reported, not counted as passing.']};
  }finally{await browser.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [cmd,a,b,c,...flags]=process.argv.slice(2);
  if(cmd==='capture'&&a&&b){
    const args=[c,...flags].filter(Boolean);
    const data=await captureWebsite(a,{maxPages:args.includes('--single')?1:3,states:args.includes('--states'),local:args.includes('--local'),additionalOrigins:args.filter(x=>x.startsWith('--allow-origin=')).map(x=>x.slice(15))});
    await writeFile(b,JSON.stringify(data));
    console.log('Captured '+data.pages.length+' pages at '+WIDTHS.join(', ')+' px → '+b);
  }else if(cmd==='compare'&&a&&b&&c){
    const data=await compareStudies(JSON.parse(await readFile(a,'utf8')),JSON.parse(await readFile(b,'utf8')));
    await writeFile(c,JSON.stringify(data));console.log('Compared '+data.results.length+' page/viewport pairs → '+c);
  }else throw Error('Usage: website-study.mjs capture URL output.json [--single] [--states] [--allow-origin=https://cdn.example.com] [--local] | compare reference.json candidate.json output.json');
}
