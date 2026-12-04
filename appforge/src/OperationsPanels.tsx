import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { Alert, Lesson, OperationsSnapshot, Report } from '../server/operations.ts';
import type { GuildSnapshot } from './contracts.ts';

export type OpsAction=(action:string,input:Record<string,unknown>)=>Promise<void>;
const empty:OperationsSnapshot={reports:[],lessons:[],alerts:[],webhookConfigured:false,automaticDelivery:false};
const when=(value:string)=>new Date(value).toLocaleString();
function Panel({title,children}:{title:string;children:ReactNode}){return <section className="panel"><h2>{title}</h2>{children}</section>;}
function download(report:Report){
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='appforge-report-'+report.id.replace(/[^a-z0-9-]/gi,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function useAction(act:OpsAction){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  async function submit(action:string,input:Record<string,unknown>,success:string){
    setBusy(true);setMessage('');
    try{await act(action,input);setMessage(success);return true;}
    catch(e){setMessage(e instanceof Error?e.message:'Request failed.');return false;}
    finally{setBusy(false);}
  }
  return {busy,message,submit};
}
export function OperationalReports({data,approve}:{data:GuildSnapshot;approve:()=>Promise<void>}){
  const [selected,setSelected]=useState(''),[query,setQuery]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const reports=(data.operations??empty).reports;
  const visible=reports.filter(r=>(r.application+' '+r.repository+' '+r.status).toLowerCase().includes(query.toLowerCase()));
  const report=visible.find(r=>r.id===selected)??visible.find(r=>r.id===data.run?.taskId)??visible[0];
  async function approval(){setBusy(true);setMessage('');try{await approve();setMessage('Plan approved. Continue in Command Center.');}catch(e){setMessage(String(e));}finally{setBusy(false);}}
  return <>
    <Panel title="Execution reports">
      <div className="fields"><label>Find report<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Project, repository or status"/></label>
      <label>Saved report<select value={report?.id??''} onChange={e=>setSelected(e.target.value)} disabled={!visible.length}><option value="" disabled>No report selected</option>{visible.map(r=><option key={r.id} value={r.id}>{r.application} · {r.status} · {when(r.updatedAt)}</option>)}</select></label></div>
      {!report?<p>No execution reports yet. Save a mission and start Scout or a build in Command Center.</p>:<>
        <h3>{report.application}</h3><p>{report.stage} · {report.status} · revision {report.revision} · {when(report.updatedAt)}</p>
        <p><a href={report.repository}>{report.repository}</a></p>
        <div className="actions"><button onClick={()=>download(report)}>Export report (JSON)</button>{report.id===data.run?.taskId&&data.run.status==='approval'&&<button disabled={busy||data.automaticBuild} onClick={()=>void approval()}>Approve current plan</button>}<span role="status">{message}</span></div>
        {report.plan?<details open><summary>Blueprint plan</summary><pre>{report.plan}</pre></details>:<p>No Blueprint plan recorded yet.</p>}
        {report.architecture&&<details><summary>Architecture</summary><pre>{report.architecture}</pre></details>}
        {report.files.length>0&&<details open><summary>File roadmap ({report.files.length})</summary><ul>{report.files.map(f=><li key={f.path}><code>{f.path}</code> — {f.purpose}{f.state&&<> · <strong>{f.state}</strong></>}</li>)}</ul></details>}
        <h3>Independent verification</h3>
        {!report.checks.length?<p>No independent acceptance results. Source review is not verification.</p>:<div className="table-wrap"><table><thead><tr><th>Check</th><th>Result</th><th>Evidence</th></tr></thead><tbody>{report.checks.map((c,i)=><tr key={i}><td>{c.name}</td><td>{c.passed?'Passed':'Failed'}</td><td>{c.evidence}</td></tr>)}</tbody></table></div>}
        {report.diagnostic&&<details><summary>Execution diagnostics</summary><pre>{report.diagnostic}</pre></details>}
        {report.agreement&&<details><summary>Agreement document</summary><pre>{report.agreement}</pre></details>}
        {report.publication&&<p><a href={report.publication}>Open published artifact</a></p>}
        <details><summary>Recent execution events ({report.events.length})</summary>{report.events.map((e,i)=><details key={i}><summary>{when(e.timestamp)} · {e.stage} · {e.kind}</summary><pre>{e.detail}</pre></details>)}</details>
      </>}
    </Panel>
  </>;
}
export function MemoryVault({data,act}:{data:GuildSnapshot;act:OpsAction}){
  const [query,setQuery]=useState(''),[scope,setScope]=useState('all'),[status,setStatus]=useState('all'),[project,setProject]=useState('current');
  const [title,setTitle]=useState(''),[body,setBody]=useState(''),[category,setCategory]=useState<Lesson['scope']>('Implementation');
  const {busy,message,submit}=useAction(act);
  const repository=data.mission.repository.replace(/\/$/,'').toLowerCase();
  const lessons=(data.operations??empty).lessons.filter(l=>(project==='all'||(l.repository===repository&&l.application.toLowerCase()===data.mission.application.toLowerCase()))&&(scope==='all'||scope===l.scope)&&(status==='all'||(status==='verified')===l.verified)&&[l.title,l.body,l.application,l.repository].join(' ').toLowerCase().includes(query.toLowerCase()));
  async function add(e:FormEvent){e.preventDefault();if(await submit('lesson',{title,body,scope:category},'Note saved as unverified.')){setTitle('');setBody('');}}
  return <div className="stack">
    <Panel title="Memory vault">
      <p>Verified acceptance evidence is saved automatically and reused in matching missions. Manual notes are never treated as verified evidence.</p>
      <div className="fields">
        <label>Search<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a lesson"/></label>
        <label>Scope<select value={scope} onChange={e=>setScope(e.target.value)}><option value="all">All scopes</option><option>Architecture</option><option>Implementation</option><option>Testing</option></select></label>
        <label>Evidence status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All lessons</option><option value="verified">Verified</option><option value="unverified">Operator notes</option></select></label>
        <label>Project<select value={project} onChange={e=>setProject(e.target.value)}><option value="current">Current mission</option><option value="all">All projects</option></select></label>
      </div>
      <p>{lessons.length} matching lessons</p>
      {!lessons.length&&<p>No matching lessons. Independent verification will populate this vault, or add an operator note below.</p>}
      {lessons.map(l=><details key={l.id}><summary>{l.title} · {l.verified?'Verified evidence':'Unverified note'}</summary><p>{l.application} · {l.scope} · {when(l.createdAt)}</p><pre>{l.body}</pre><button disabled={busy} onClick={()=>{if(window.confirm('Delete this lesson from memory?'))void submit('delete-lesson',{id:l.id},'Lesson deleted.');}}>Delete lesson</button></details>)}
    </Panel>
    <Panel title="Add operator note"><form onSubmit={add} className="stack"><label>Title<input required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/></label>
      <label>Scope<select value={category} onChange={e=>setCategory(e.target.value as Lesson['scope'])}><option>Architecture</option><option>Implementation</option><option>Testing</option></select></label>
      <label>Lesson<textarea required maxLength={6000} value={body} onChange={e=>setBody(e.target.value)} /></label>
      <button disabled={busy||!repository||!title.trim()||!body.trim()} type="submit">Save note</button><p role="status">{message}</p></form></Panel>
  </div>;
}
export function CourierAlerts({data,act,refresh}:{data:GuildSnapshot;act:OpsAction;refresh:()=>void}){
  const [filter,setFilter]=useState('all');
  const {busy,message,submit}=useAction(act);
  const ops=data.operations??empty;
  const alerts=ops.alerts.filter(a=>filter==='all'||(filter==='unread'?!a.read:a.delivery===filter));
  function deliver(a:Alert){if(window.confirm('Send this event summary to the configured webhook?'))void submit('deliver',{id:a.id},'Delivery attempt recorded; check HTTP status.');}
  return <div className="stack">
    <Panel title="Notification inbox"><p>{ops.alerts.filter(a=>!a.read).length} unread events · {ops.webhookConfigured?(ops.automaticDelivery?'Automatic webhook delivery enabled.':'Webhook configured; manual delivery enabled.'):'Local inbox active. Set APPFORGE_WEBHOOK_URL on the server to enable external delivery.'}</p>
      <div className="actions"><button onClick={refresh}>Refresh</button><button disabled={busy||!ops.alerts.some(a=>!a.read)} onClick={()=>void submit('read',{all:true},'All alerts marked read.')}>Mark all read</button></div>
      <label>Filter<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All notifications</option><option value="unread">Unread</option><option value="pending">Not sent</option><option value="failed">Failed delivery</option><option value="sent">Delivered</option></select></label>
      <p role="status">{message}</p>
      {!alerts.length?<p>No matching events. Notifications are recorded as the workflow runs.</p>:<div className="table-wrap"><table><thead><tr><th>Event</th><th>Project / time</th><th>Delivery / HTTP</th><th>Actions</th></tr></thead><tbody>
        {alerts.map(a=><tr key={a.id}><td>{!a.read&&<strong>Unread · </strong>}{a.event}<p>{a.message}</p></td><td>{a.application}<p>{when(a.createdAt)}</p></td><td>{a.delivery==='pending'?'Not sent':a.delivery}{a.httpStatus!==undefined?' · HTTP '+a.httpStatus:''}<p>{a.attempts} attempts{a.deliveryTime?' · '+when(a.deliveryTime):''}</p>{Boolean(a.history?.length)&&<details><summary>Delivery history</summary>{a.history?.map((h,i)=><p key={i}>{when(h.time)} · {h.status}{h.httpStatus!==undefined?' · HTTP '+h.httpStatus:''}</p>)}</details>}</td><td>{!a.read&&<button disabled={busy} onClick={()=>void submit('read',{id:a.id},'Marked read.')}>Mark read</button>}{ops.webhookConfigured&&['pending','failed'].includes(a.delivery)&&<button disabled={busy} onClick={()=>deliver(a)}>{a.delivery==='failed'?'Retry delivery':'Send webhook'}</button>}</td></tr>)}
      </tbody></table></div>}
    </Panel>
  </div>;
}
