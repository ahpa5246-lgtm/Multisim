import { useEffect, useState } from 'react';
import CraftWorkbench from './CraftWorkbench.tsx';
import type { ReactNode } from 'react';
import type { SavedStudy, WebSnapshot, WebView } from '../server/website-store.ts';
import type { Mission } from './contracts.ts';

type Role='reference'|'candidate';
function Panel({title,children}:{title:string;children:ReactNode}){return <section className="panel"><h2>{title}</h2>{children}</section>;}
const picture=(v:{screenshot:string})=>'data:image/jpeg;base64,'+v.screenshot;
const decode=(src:string)=>new Promise<ImageData>((resolve,reject)=>{
  const img=new Image();
  img.onerror=()=>reject(Error('Invalid screenshot.'));
  img.onload=()=>{try{const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable.');ctx.drawImage(img,0,0);resolve(ctx.getImageData(0,0,img.width,img.height));}catch(e){reject(e);}};
  img.src=src;
});
const overlap=(a:string[],b:string[])=>{const x=new Set(a),y=new Set(b);return x.size?Math.round([...x].filter(t=>y.has(t)).length/x.size*100):null;};
function comparison(a:WebView,b:WebView){
  const controls=(v:WebView)=>v.blueprint.outline.filter(e=>['button','input','select','textarea'].includes(e.tag)||['button','tab','menuitem'].includes(e.role??'')).map(e=>e.tag+' '+e.text);
  return [
    ['Structural element coverage',overlap(a.blueprint.outline.map(x=>x.role||x.tag),b.blueprint.outline.map(x=>x.role||x.tag))],
    ['Heading coverage',overlap(a.blueprint.headings.map(x=>x.text),b.blueprint.headings.map(x=>x.text))],
    ['Visible control coverage',overlap(controls(a),controls(b))],
    ['Font coverage',overlap(a.blueprint.design.fonts.map(x=>x.value),b.blueprint.design.fonts.map(x=>x.value))],
    ['Text color coverage',overlap(a.blueprint.design.text_colors.map(x=>x.value),b.blueprint.design.text_colors.map(x=>x.value))],
  ] as [string,number|null][];
}
function CaptureWipe({ reference, candidate }: { reference: WebView; candidate: WebView }) {
  const [split, setSplit] = useState(50);
  return <div className="stack">
    <div className="capture-wipe">
      <img src={picture(candidate)} alt="Candidate capture" />
      <img src={picture(reference)} alt="Reference capture" style={{clipPath: 'inset(0 '+(100-split)+'% 0 0)'}} />
      <span aria-hidden="true" style={{left: split+'%'}} />
    </div>
    <label>Reference visible · {split}%
      <input type="range" min="0" max="100" value={split} onChange={e=>setSplit(Number(e.target.value))} />
    </label>
  </div>;
}

function download(study:SavedStudy){
  const url=URL.createObjectURL(new Blob([JSON.stringify(study.study,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=study.role+'-website-study.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function CaptureCard({role,record,busy,configured,mode,act}:{role:Role;record?:SavedStudy;busy:boolean;configured:boolean;mode?:string;act:(path:string,data:Record<string,unknown>)=>Promise<void>}){
  const [url,setUrl]=useState(''),[assetOrigins,setAssetOrigins]=useState(''),[approved,setApproved]=useState(false),[states,setStates]=useState(false),[single,setSingle]=useState(false),[publicJob,setPublicJob]=useState(false);
  const title=role==='reference'?'01 · Study the reference':'02 · Capture your build';
  async function importFile(file?:File){if(!file)return;if(file.size>4*1024*1024)throw Error('The capture must be smaller than 4 MiB.');await act('import',{role,study:JSON.parse(await file.text())});}
  return <Panel title={title}>
    <p>{role==='reference'?'Measure an authorized website and attach its observations to the guild mission.':'Record your independently built website at the same paths and widths for comparison.'}</p>
    {record&&<div className="web-evidence"><strong>{record.study.target}</strong><p className="subtle">{record.source==='browser'?'Browser worker capture':'Imported capture (operator supplied)'} · {new Date(record.study.capturedAt).toLocaleString()} · {record.study.pages.length} pages</p>
      <img className="web-thumbnail" src={picture(record.study.pages[0].views[0])} alt={role+' desktop screenshot'}/>
      <div className="actions"><button onClick={()=>download(record)}>Export capture</button><button disabled={busy} onClick={()=>{if(window.confirm('Remove this capture from the current mission?'))void act('delete',{role});}}>Remove</button></div></div>}
    <form className="stack" onSubmit={e=>{e.preventDefault();void act('capture',{role,url,additionalOrigins:assetOrigins.split(/[,\s]+/).map(x=>x.trim()).filter(Boolean),approved,states,single,publicJob});}}>
      <label>Website URL<input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://example.com" required/></label>
      <label>Allowed asset origins (optional)<textarea rows={2} value={assetOrigins} onChange={e=>setAssetOrigins(e.target.value)} placeholder="https://cdn.example.com, https://fonts.googleapis.com"/></label>
      <p className="subtle">Use this for images, fonts or styles hosted on a separate domain. Only HTTPS origins you approve are loaded; other cross-origin requests remain blocked.</p>
      <label className="web-check"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/> I own or have permission to inspect this public website.</label>
      <label className="web-check"><input type="checkbox" checked={single} onChange={e=>setSingle(e.target.checked)}/> Study only the starting page</label>
      <label className="web-check"><input type="checkbox" checked={states} onChange={e=>setStates(e.target.checked)}/> Record native disclosure controls (read-only navigation)</label>
      {mode==='github'&&<label className="web-check"><input type="checkbox" checked={publicJob} onChange={e=>setPublicJob(e.target.checked)}/> I agree to a temporary public GitHub Actions job containing the URL, allowed asset origins and screenshots (artifact retention: one day).</label>}
      <button type="submit" disabled={busy||!configured||!approved||!url.trim()||(mode==='github'&&!publicJob)}>{busy?'Working…':'Capture in browser'}</button>
    </form>
    {!configured&&<p className="subtle">No browser worker is configured on this server. Use the local capture command below and import the resulting JSON.</p>}
    <label>Import visitor capture (.json)<input disabled={busy} type="file" accept=".json,application/json" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void importFile(file).catch(error=>window.alert(error instanceof Error?error.message:'Import failed.'));}}/></label>
  </Panel>;
}
function Measurements({view}:{view:WebView}){const b=view.blueprint,l=view.layout;return <div className="stack">
  <div className="web-metrics">{[['Viewport',view.width+' × '+view.height],['Page size',l.page_w+' × '+l.page_h],['Controls without names',b.a11y.unnamed_controls],['Images without alt',b.a11y.images_without_alt],['Forms',b.forms.length],['Links sampled',b.links.length]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
  <details open><summary>Measured design tokens</summary><div className="web-token-grid">{Object.entries(b.design).filter(([,v])=>v.length).map(([k,values])=><div key={k}><h3>{k.replaceAll('_',' ')}</h3>{values.slice(0,8).map((v,i)=><div className="web-token" key={i}>{/^#[0-9a-f]{6,8}$/i.test(v.value)&&<span className="web-swatch" style={{background:v.value}}/>}<code>{v.value}</code><small>{v.count}</small></div>)}</div>)}</div></details>
  <details><summary>Layout landmarks ({l.blocks.length})</summary><div className="table-wrap"><table><thead><tr><th>Section</th><th>Size</th><th>Padding</th><th>Columns</th></tr></thead><tbody>{l.blocks.map((x,i)=><tr key={i}><td>{x.tag} {x.heading}</td><td>{x.w} × {x.h}</td><td>{x.pad.join(' / ')}</td><td>{x.per_row}</td></tr>)}</tbody></table></div></details>
  <details><summary>Visible elements and controls ({b.outline.length})</summary><div className="table-wrap"><table><thead><tr><th>Element</th><th>Visible label</th><th>Bounds</th><th>Font</th></tr></thead><tbody>{b.outline.map((x,i)=><tr key={i}><td>{x.tag}{x.role?' / '+x.role:''}</td><td>{x.text}</td><td>{x.box.x}, {x.box.y} · {x.box.w} × {x.box.h}</td><td>{x.font}</td></tr>)}</tbody></table></div></details>
  <details><summary>Navigation, headings and forms</summary><h3>Headings</h3>{b.headings.map((x,i)=><p key={i}>H{x.level} · {x.text}</p>)}<h3>Links (observed)</h3>{b.links.map((x,i)=><p key={i}>{x.text} · <code>{x.href}</code></p>)}<h3>Form structure (no values)</h3>{b.forms.map((f,i)=><div key={i}><p>{f.method.toUpperCase()}</p>{f.fields.map((x,j)=><p key={j}>{x.type||x.tag} · {x.label||'No label'} {x.required?'· required':''}</p>)}</div>)}</details>
  <details><summary>Visible text sample</summary><pre>{b.text}</pre></details>
</div>;}
function SkillDownloadPanel(){
  const [copied,setCopied]=useState(false),[copyError,setCopyError]=useState('');
  const prompt='Use the AppForge Website Replication skill to rebuild this authorized website: [PASTE URL]. Study the reference, plan the routes and components, build an independent responsive implementation, and verify it at 1440, 768, and 390 px. Preserve existing project files and report gaps honestly. No AppForge API key.';
  async function copyPrompt(){
    try{await navigator.clipboard.writeText(prompt);setCopied(true);setCopyError('');}
    catch{setCopyError('Clipboard access is unavailable. The starter prompt is included in the downloaded README.');}
  }
  return <Panel title="AppForge Website Replication Skill">
    <p>Give your coding agent a reusable website-reconstruction workflow inspired by Craft Anything. It studies the reference, creates a blueprint, builds an independent implementation, and checks visual and functional differences.</p>
    <div className="web-stages">
      { [['01','Study the reference'],['02','Blueprint pages & components'],['03','Build an independent site'],['04','Check, refine & report']].map(([step,label])=><div key={step}><small>{step} / AGENT WORKFLOW</small><strong>{label}</strong></div>) }
    </div>
    <div className="actions">
      <button type="button" onClick={()=>window.location.assign('/downloads/appforge-website-replication-skill.zip')}>Download Agent Skill · ZIP</button>
      <button type="button" onClick={()=>void copyPrompt()}>{copied?'Starter prompt copied':'Copy starter prompt'}</button>
    </div>
    <p className="subtle">No AppForge API key is needed for this downloadable skill. The external AI agent must already have a model, browser access and project-file permissions. This ZIP does not configure an AI provider inside the hosted AppForge server; Craft Anything CLI/MCP is optional.</p>
    {copyError&&<p role="status">{copyError}</p>}
  </Panel>;
}
export default function WebsiteStudio({mission,onCommand}:{mission:Mission;onCommand:()=>void}){
  const [data,setData]=useState<WebSnapshot>({browserConfigured:false,busy:false}),[loading,setLoading]=useState(true),[pending,setPending]=useState(false),[message,setMessage]=useState(''),[path,setPath]=useState(''),[width,setWidth]=useState(1440),[pixel,setPixel]=useState<{similarity:number;changed:number}|null>(null),[pixelError,setPixelError]=useState('');
  const [wipe, setWipe] = useState(false);
  const [findingsOnly, setFindingsOnly] = useState(false);
  async function refresh(){const r=await fetch('/api/website',{cache:'no-store'});if(!r.ok)throw Error('Could not load website studies.');setData(await r.json() as WebSnapshot);}
  useEffect(()=>{let live=true;setLoading(true);setMessage('');fetch('/api/website',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('Website study service unavailable.');const v=await r.json() as WebSnapshot;if(live)setData(v);}).catch(e=>{if(live)setMessage(String(e));}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[mission.repository,mission.application]);
  useEffect(()=>{if(!data.busy)return;const t=window.setInterval(()=>void refresh().catch(e=>setMessage(String(e))),2500);return()=>clearInterval(t);},[data.busy]);
  async function act(action:string,input:Record<string,unknown>){setPending(true);setMessage('');try{const r=await fetch('/api/website/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});const payload=await r.json();if(!r.ok)throw Error(payload.error??'Website operation failed.');setData(payload as WebSnapshot);}catch(e){setMessage(e instanceof Error?e.message:'Operation failed.');}finally{setPending(false);}}
  const paths=[...new Set([...(data.reference?.study.pages.map(p=>p.path)??[]),...(data.candidate?.study.pages.map(p=>p.path)??[])])];
  const selected=paths.includes(path)?path:paths[0]??'';
  const aPage=data.reference?.study.pages.find(p=>p.path===selected),bPage=data.candidate?.study.pages.find(p=>p.path===selected);
  const a=aPage?.views.find(v=>v.width===width),b=bPage?.views.find(v=>v.width===width);
  useEffect(()=>{setPixel(null);setPixelError('');if(!a||!b)return;let active=true;Promise.all([decode(picture(a)),decode(picture(b))]).then(([x,y])=>{if(!active)return;if(x.width!==y.width||x.height!==y.height)throw Error('Images differ in dimensions.');let sum=0,changed=0;for(let i=0;i<x.data.length;i+=4){const d=Math.abs(x.data[i]-y.data[i])+Math.abs(x.data[i+1]-y.data[i+1])+Math.abs(x.data[i+2]-y.data[i+2]);sum+=d;if(d/3>24)changed++;}if(active)setPixel({similarity:Math.round((1-sum/(x.width*x.height*765))*10000)/100,changed:Math.round(changed/(x.width*x.height)*10000)/100});}).catch(e=>{if(active)setPixelError(String(e));});return()=>{active=false;};},[a,b]);
  if(!mission.repository||!mission.application)return <div className="stack website-studio"><SkillDownloadPanel/><Panel title="Set up a mission first"><p>Save the repository and application in Mission Setup before attaching website evidence.</p></Panel></div>;
  return <div className="stack website-studio">
    <SkillDownloadPanel/>
    <Panel title="Website reconstruction laboratory">
      <p className="subtle">Clean-room visitor evidence · measured, not imagined</p>
      <div className="web-stages">{[['Scout','Study original'],['Blueprint','Plan routes & components'],['Spark','Build independent code'],['Quill / Aegis','Compare & verify']].map(([agent,step],i)=><div key={agent}><small>0{i+1} / {agent}</small><strong>{step}</strong></div>)}</div>
      <p>Reference measurements are automatically included in agent context. Visual similarity is not proof of behavioral or functional equivalence; independent acceptance still applies.</p>
      <button onClick={onCommand}>Continue to Command Center</button>
      {loading&&<p role="status">Loading capture library…</p>}{data.busy&&<p role="status">Chromium is studying the website. You may switch tabs; results are saved to this mission.</p>}{(message||data.error)&&<p role="alert">{message||data.error}</p>}
    </Panel>
    <div className="web-capture-grid"><CaptureCard role="reference" record={data.reference} configured={data.browserConfigured} mode={data.browserMode} busy={loading||pending||data.busy} act={act}/><CaptureCard role="candidate" record={data.candidate} configured={data.browserConfigured} mode={data.browserMode} busy={loading||pending||data.busy} act={act}/></div>
    {paths.length>0&&<Panel title="03 · Responsive evidence and comparison">
      <div className="fields"><label>Page<select value={selected} onChange={e=>setPath(e.target.value)}>{paths.map(p=><option key={p}>{p}</option>)}</select></label><label>Viewport<select value={width} onChange={e=>setWidth(Number(e.target.value))}><option value={1440}>Desktop · 1440 px</option><option value={768}>Tablet · 768 px</option><option value={390}>Mobile · 390 px</option></select></label></div>
      {a && b && pixel && <button type="button" aria-pressed={wipe} onClick={()=>setWipe(!wipe)}>Overlay captures</button>}
      {wipe && a && b && pixel ? <CaptureWipe reference={a} candidate={b} /> : (<div className="web-capture-grid">{[['Reference',a],['Candidate',b]].map(([name,view])=><div key={String(name)} className="web-preview"><h3>{String(name)}</h3>{view?<img src={picture(view as WebView)} alt={String(name)+' at '+width+' px'}/>:<p>Missing page or capture at this width.</p>}</div>)}</div>)}

      {a&&b&&<><h3>Measured differences</h3><div className="web-metrics"><div><small>Pixel color similarity</small><strong>{pixel?pixel.similarity+'%':'—'}</strong></div><div><small>Changed pixels (threshold 24)</small><strong>{pixel?pixel.changed+'%':'—'}</strong></div>{comparison(a,b).map(([label,value])=><div key={label}><small>{label}</small><strong>{value===null?'N/A':value+'%'}</strong></div>)}<div><small>Page height (ref / build)</small><strong>{a.layout.page_h} / {b.layout.page_h}</strong></div><div><small>Horizontal overflow</small><strong>{a.layout.page_w>width?'Yes':'No'} / {b.layout.page_w>width?'Yes':'No'}</strong></div></div>{pixelError&&<p role="alert">{pixelError}</p>}<p className="subtle">Coverage compares observed sets, not sequence or complete behavior. Percentages apply to the selected page and viewport, not the entire project.</p></>}
      {(a||b)&&<><h3>{a?'Reference measurements':'Candidate measurements'}</h3><Measurements view={(a??b)!}/>{a&&b&&<details><summary>Candidate measurements</summary><Measurements view={b}/></details>}</>}
      {[['Reference',aPage],['Candidate',bPage]].map(([label,page])=>{const p=page as typeof aPage;return p&&p.states.length>0&&<details key={String(label)}><summary>{String(label)} captured disclosure states</summary><div className="web-capture-grid">{p.states.map((s,i)=><div className="web-preview" key={i}><p>{s.label} · {s.expanded?'Expanded':'Closed'}</p><img src={picture(s)} alt={s.label+' disclosure state'}/></div>)}</div></details>;})}
      {[data.reference,data.candidate].filter((r):r is SavedStudy=>Boolean(r)).map(r=><details key={r.id}><summary>{r.role} capture limits and browser diagnostics</summary>{[...r.study.limitations,...r.study.blocked.map(x=>'Blocked: '+x),...r.study.errors.map(x=>'Browser error: '+x),...r.study.failed.map(x=>'Failed request: '+x)].map((s,i)=><p key={i}>{s}</p>)}</details>)}
    </Panel>}
    {data.comparison&&<Panel title="04 · Whole-site evidence and repair backlog"><p>{data.comparison.matchedPairs} of {data.comparison.expectedPairs} observed page/viewport pairs matched · {data.comparison.reviewPairs} require review. Missing captured routes: {data.comparison.missingRoutes.join(', ')||'None'}. Additional captured routes: {data.comparison.extraRoutes.join(', ')||'None'}.</p><p className="subtle">{data.comparison.qualification}</p><label className="web-check"><input type="checkbox" checked={findingsOnly} onChange={e=>setFindingsOnly(e.target.checked)} />Show only rows requiring review</label><div className="table-wrap"><table><thead><tr><th>Path / viewport</th><th>Observed status</th><th>Findings</th></tr></thead><tbody>{data.comparison.rows.filter(row=>!findingsOnly || row.findings.length || row.status!=='observed-match').map(r=><tr key={r.path+':'+r.width}><td><button onClick={()=>{setPath(r.path);setWidth(r.width);}}>{r.path} · {r.width}px</button></td><td>{r.status}</td><td>{r.findings.length?r.findings.join(' '):'No difference in sampled structural checks.'}</td></tr>)}</tbody></table></div><button onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data.comparison,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='site-comparison.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Export repair backlog</button><p>Scout, Blueprint, Spark and Quill receive these findings automatically in the next mission operation.</p></Panel>}
    <CraftWorkbench key={mission.repository+'|'+mission.application} reference={a} candidate={b}/>
    <Panel title="Local browser tools"><p>From the appforge directory, install the browser verifier and capture authorized pages. Public HTTPS only by default. Capture a local development server with the explicit --local flag.</p><pre>{'npm --prefix verifier ci\nnpm --prefix verifier exec -- playwright install chromium\nnode verifier/website-study.mjs capture https://example.com reference.json\nnode verifier/website-study.mjs capture http://127.0.0.1:3000 candidate.json --local\nnode verifier/website-study.mjs compare reference.json candidate.json comparison.json'}</pre><p className="subtle">Visitor layout measurement adapted from Craft Anything (MIT); no original website source, form values, authentication credentials or brand assets are reused as implementation.</p></Panel>
  </div>;
}
