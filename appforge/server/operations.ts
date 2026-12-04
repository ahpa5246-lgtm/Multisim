import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { GuildRun, Mission } from '../src/contracts.ts';

export type Lesson = {id:string;repository:string;application:string;scope:'Architecture'|'Implementation'|'Testing';title:string;body:string;verified:boolean;createdAt:string};
export type Alert = {id:string;repository:string;application:string;event:string;message:string;createdAt:string;read:boolean;delivery:'pending'|'sending'|'sent'|'failed';httpStatus?:number;deliveryTime?:string;attempts:number;history?:{time:string;status:'sent'|'failed';httpStatus?:number}[]};
export type Report = {id:string;repository:string;application:string;updatedAt:string;revision:number;stage:string;status:string;plan:string;architecture:string;files:{path:string;purpose:string;state?:'generated'|'pending'}[];checks:{name:string;passed:boolean;evidence:string}[];events:{stage:string;kind:string;timestamp:string;detail:string}[];agreement:string;publication:string;diagnostic:string};
export type OperationsSnapshot = {reports:Report[];lessons:Lesson[];alerts:Alert[];webhookConfigured:boolean;automaticDelivery:boolean};
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
const scopeKey=(mission:Mission)=>mission.repository.replace(/\/$/,'').toLowerCase();
const limit=(s:string|undefined,n:number)=>(s??'').slice(0,n);
const parse=<T>(row:{data:unknown})=>JSON.parse(String(row.data)) as T;
function str(value:unknown,max:number){if(typeof value!=='string'||!value.trim()||value.length>max)throw Error('Invalid or empty field.');return value.trim();}
function object(value:unknown){if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Expected an object.');return value as Record<string,unknown>;}
const scopes=['Architecture','Implementation','Testing'] as const;

export function openOperations(db:DatabaseSync){
  db.exec(`
    CREATE TABLE IF NOT EXISTS ops_reports(id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS ops_lessons(id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS ops_alerts(id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS ops_deleted_lessons(id TEXT PRIMARY KEY);
  `);
  function list<T>(table:'ops_reports'|'ops_lessons'|'ops_alerts',max=200):T[]{
    return db.prepare('SELECT data FROM '+table+' ORDER BY rowid DESC LIMIT ?').all(max).map(row=>parse<T>(row as {data:unknown}));
  }
  function get<T>(table:'ops_reports'|'ops_lessons'|'ops_alerts',id:string):T|undefined{
    const row=db.prepare('SELECT data FROM '+table+' WHERE id=?').get(id);
    return row?parse<T>(row as {data:unknown}):undefined;
  }
  function put<T extends {id:string}>(table:'ops_reports'|'ops_lessons'|'ops_alerts',value:T,ignore=false){
    db.prepare('INSERT INTO '+table+'(id,data) VALUES (?,?) ON CONFLICT(id) DO '+(ignore?'NOTHING':'UPDATE SET data=excluded.data')).run(value.id,JSON.stringify(value));
  }
  function capture(mission:Mission,run:GuildRun){
    const repository=scopeKey(mission),application=mission.application;
    const checks=run.projectVerification?.checks.map(c=>({name:c.requirementId,passed:c.passed,evidence:limit(c.evidence,2000)}))??run.applicationArtifact?.verification?.checks.map(c=>({name:c.name,passed:c.passed,evidence:'Independent application acceptance suite'}))??[];
    const old=get<Report>('ops_reports',run.taskId);
    const specialistPlan=run.agentStages?.filter(s=>s.role==='Blueprint'&&s.verdict==='accept').map(s=>s.level+' — '+s.output).join('\n\n');
    const generatedPaths=new Set((run.projectCandidate?.files??run.sparkCheckpoint?.files??[]).map(f=>f.path));
    const report:Report={id:run.taskId,repository,application,updatedAt:run.events.at(-1)?.timestamp??new Date().toISOString(),revision:run.revision,stage:run.stage,status:run.status,plan:limit(specialistPlan||run.events.findLast(e=>e.stage==='Blueprint'&&e.kind==='completed')?.detail,16000),architecture:limit(run.sparkCheckpoint?.architecture,12000),files:run.sparkCheckpoint?.plan?.files.map(f=>({path:f.path,purpose:f.purpose,state:generatedPaths.has(f.path)?'generated' as const:'pending' as const}))??run.projectCandidate?.files.map(f=>({path:f.path,purpose:'Generated source',state:'generated' as const}))??[],checks,events:run.events.slice(-80).map(e=>({stage:e.stage,kind:e.kind,timestamp:e.timestamp,detail:limit(e.detail,4000)})),agreement:limit(run.artifact?.markdown,24000),publication:run.projectPublication?.url??run.applicationArtifact?.publication?.url??run.artifact?.publication?.url??'',diagnostic:limit(run.projectDiagnostic?.status?run.projectDiagnostic.status+' — '+run.projectDiagnostic.detail:undefined,4000)};
    // Preserve the previous execution when a restart clears its event history.
    if(old?.events.length&&!run.events.length)put('ops_reports',{...old,id:old.id+':archive:'+old.revision});
    put('ops_reports',report);
    const notify=(event:string,message:string,key:string,createdAt:string)=>{
      const id=hash(repository+'|'+run.taskId+'|'+key);
      put<Alert>('ops_alerts',{id,repository,application,event,message,createdAt,read:false,delivery:'pending',attempts:0},true);
    };
    const event=run.events.at(-1);
    if(event&&['failed','interrupted','approved','published','completed','final-review'].includes(event.kind)&&(!old||old.events.at(-1)?.timestamp!==event.timestamp||old.events.at(-1)?.kind!==event.kind||old.events.at(-1)?.stage!==event.stage||old.events.at(-1)?.detail!==limit(event.detail,4000))){
      notify(event.stage+' '+event.kind,event.stage+' — '+event.kind,'event:'+event.timestamp+':'+run.revision,event.timestamp);
    }
    if(old?.status!==run.status&&['approval','paused','reviewed'].includes(run.status)){
      notify('Workflow '+run.status,run.status==='approval'?'A plan requires approval.':run.status==='paused'?'Workflow paused; review the execution log.':'Source review complete; independent verification is separate.','status:'+run.revision,report.updatedAt);
    }
    // Only independently verified checks become verified memory. A model review never qualifies.
    if(checks.length&&checks.every(c=>c.passed)){
      const digest=run.projectVerification?.digest??run.applicationArtifact?.verification?.digest;
      if(digest){
        for(const check of checks){
          const id=hash(repository+'|'+application+'|'+digest+'|'+check.name);
          if(db.prepare('SELECT id FROM ops_deleted_lessons WHERE id=?').get(id))continue;
          put<Lesson>('ops_lessons',{id,repository,application,scope:'Testing',title:limit(check.name,200),body:limit(check.evidence,2000)+'\nArtifact digest: '+digest,verified:true,createdAt:report.updatedAt},true);
        }
        notify('Independent verification passed',checks.length+' independent checks passed.','verification:'+digest,report.updatedAt);
      }
    }
  }
  function snapshot():Omit<OperationsSnapshot,'webhookConfigured'|'automaticDelivery'>{
    return {reports:list<Report>('ops_reports',100).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)),lessons:list<Lesson>('ops_lessons',500),alerts:list<Alert>('ops_alerts',500)};
  }
  function memory(mission:Mission){
    return list<Lesson>('ops_lessons',500).filter(l=>l.repository===scopeKey(mission)&&l.application.toLowerCase()===mission.application.toLowerCase()&&l.verified).slice(0,8).map(l=>({title:l.title,evidence:l.body}));
  }
  function addLesson(mission:Mission,input:unknown){
    if(!mission.repository||!mission.application)throw Error('Save a mission first.');
    const v=object(input),scope=v.scope;
    if(!scopes.includes(scope as typeof scopes[number]))throw Error('Invalid lesson scope.');
    const lesson:Lesson={id:randomUUID(),repository:scopeKey(mission),application:mission.application,scope:scope as Lesson['scope'],title:str(v.title,200),body:str(v.body,6000),verified:false,createdAt:new Date().toISOString()};
    put('ops_lessons',lesson);return lesson;
  }
  function deleteLesson(input:unknown){
    const id=str(object(input).id,100);
    if(!get<Lesson>('ops_lessons',id))throw Error('Lesson not found.');
    db.prepare('INSERT OR IGNORE INTO ops_deleted_lessons VALUES (?)').run(id);
    db.prepare('DELETE FROM ops_lessons WHERE id=?').run(id);
  }
  function markRead(input:unknown){
    const v=object(input);
    if(v.all===true){db.exec("UPDATE ops_alerts SET data=json_set(data,'$.read',json('true')) WHERE json_extract(data,'$.read')=0");return;}
    const a=get<Alert>('ops_alerts',str(v.id,100));if(!a)throw Error('Alert not found.');put('ops_alerts',{...a,read:true});
  }
  function resetInterrupted(){
    for(const row of db.prepare("SELECT data FROM ops_alerts WHERE json_extract(data,'$.delivery')='sending'").all()){
      const a=parse<Alert>(row as {data:unknown}),time=new Date().toISOString();
      put('ops_alerts',{...a,delivery:'failed',deliveryTime:time,history:[...(a.history??[]),{time,status:'failed' as const}].slice(-20)});
    }
  }
  async function deliver(id:string,url:URL,token:string|undefined,request:typeof fetch=fetch){
    const a=get<Alert>('ops_alerts',id);if(!a)throw Error('Alert not found.');
    if(a.delivery==='sending'||a.delivery==='sent')throw Error('Alert already sending or delivered.');
    const attempt:Alert={...a,delivery:'sending',attempts:a.attempts+1,httpStatus:undefined,deliveryTime:new Date().toISOString()};
    put('ops_alerts',attempt);
    let result:Alert;
    try{
      const response=await request(url,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':a.id,...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({id:a.id,event:a.event,message:a.message,createdAt:a.createdAt}),redirect:'error',signal:AbortSignal.timeout(10000)});
      await response.body?.cancel().catch(()=>{});
      result={...attempt,delivery:response.ok?'sent':'failed',httpStatus:response.status,deliveryTime:new Date().toISOString()};
    }catch{result={...attempt,delivery:'failed',deliveryTime:new Date().toISOString()};}
    // Preserve a read acknowledgement made during the network request.
    result.read=get<Alert>('ops_alerts',id)?.read??result.read;
    result.history=[...(a.history??[]),{time:result.deliveryTime!,status:result.delivery==='sent'?'sent' as const:'failed' as const,httpStatus:result.httpStatus}].slice(-20);
    put('ops_alerts',result);return result;
  }
  function pending(){return db.prepare("SELECT data FROM ops_alerts WHERE json_extract(data,'$.delivery')='pending' ORDER BY rowid ASC LIMIT 5").all().map(row=>parse<Alert>(row as {data:unknown}));}
  return {capture,snapshot,memory,addLesson,deleteLesson,markRead,resetInterrupted,deliver,pending};
}
