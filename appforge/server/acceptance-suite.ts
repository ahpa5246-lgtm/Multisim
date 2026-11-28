import type {ProjectCheck,ProjectBundle} from './project-bundle.ts';
import type {ExecutionResult} from './execution-engine.ts';

// Operator-owned suites are not supplied by generated projects or API callers.
export type AcceptanceCase={requirementId:string;kind:'stdout-exact'|'stdout-contains';expected:string};
export function evaluateExecution(project:ProjectBundle,result:ExecutionResult,cases:AcceptanceCase[]):ProjectCheck[]{
 const ids=new Set<string>();
 return cases.map(c=>{
  if(!c||typeof c.requirementId!=='string'||!c.requirementId.trim()||ids.has(c.requirementId)||typeof c.expected!=='string'||!c.expected.trim()||c.expected.length>8192||!['stdout-exact','stdout-contains'].includes(c.kind))throw new Error('Invalid trusted acceptance case');
  ids.add(c.requirementId);
  const completed=result.exitCode===0&&!result.timedOut&&!result.truncated;
  const matched=c.kind==='stdout-exact'?result.stdout.trim()===c.expected.trim():result.stdout.includes(c.expected);
  return {requirementId:c.requirementId,passed:completed&&matched,evidence:JSON.stringify({entry:project.entry,kind:c.kind,exitCode:result.exitCode,timedOut:result.timedOut,truncated:result.truncated,expected:c.expected,observed:result.stdout.slice(0,8192),stderr:result.stderr.slice(0,2048)}).slice(0,16000)};
 });
}
