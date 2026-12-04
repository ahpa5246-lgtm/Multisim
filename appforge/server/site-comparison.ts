import type {SavedStudy,WebView} from './website-store.ts';
type Match={expected:number;matched:number;missing:string[]};
function match(a:string[],b:string[]):Match{
  const counts=new Map<string,number>();for(const x of b)counts.set(x,(counts.get(x)??0)+1);
  const missing:string[]=[];for(const x of a){const n=counts.get(x)??0;if(n)counts.set(x,n-1);else missing.push(x);}
  return {expected:a.length,matched:a.length-missing.length,missing:missing.slice(0,12)};
}
const controls=(v:WebView)=>v.blueprint.outline.filter(e=>['button','input','select','textarea'].includes(e.tag)||['button','tab','menuitem'].includes(e.role??'')).map(e=>[e.role||e.tag,e.type??'',e.text].join(' ').trim());
const headings=(v:WebView)=>v.blueprint.headings.map(h=>'H'+h.level+' '+h.text);
const fields=(v:WebView)=>v.blueprint.forms.flatMap(f=>f.fields.map(e=>[f.method,e.tag,e.type,e.label,e.required?'required':'optional'].join(' ')));
const landmarks=(v:WebView)=>v.layout.blocks.map(b=>b.tag+' '+(b.heading??''));
const count=(m:Match)=>m.expected-m.matched;
export function compareWebsite(reference:SavedStudy,candidate:SavedStudy){
  const referencePaths=reference.study.pages.map(p=>p.path),candidatePaths=candidate.study.pages.map(p=>p.path);
  const missingRoutes=referencePaths.filter(p=>!candidatePaths.includes(p)),extraRoutes=candidatePaths.filter(p=>!referencePaths.includes(p));
  const rows=reference.study.pages.flatMap(p=>p.views.map(v=>{
    const w=candidate.study.pages.find(x=>x.path===p.path)?.views.find(x=>x.width===v.width);
    const base={path:p.path,width:v.width,referenceDigest:v.digest};
    if(!w)return {...base,status:'missing' as const,findings:['No matching candidate capture; this does not prove that the route is absent from the application.']};
    const h=match(headings(v),headings(w)),c=match(controls(v),controls(w)),f=match(fields(v),fields(w)),l=match(landmarks(v),landmarks(w));
    const overflow=w.layout.page_w>w.width&&v.layout.page_w<=v.width;
    const a11y=w.blueprint.a11y.unnamed_controls-v.blueprint.a11y.unnamed_controls;
    const alt=w.blueprint.a11y.images_without_alt-v.blueprint.a11y.images_without_alt;
    const findings:string[]=[];
    if(overflow)findings.push('New horizontal overflow at '+v.width+' px.');
    if(count(h))findings.push(count(h)+' reference heading(s) not matched.');
    if(count(c))findings.push(count(c)+' reference visible control(s) not matched.');
    if(count(f))findings.push(count(f)+' reference form field(s) not matched.');
    if(count(l))findings.push(count(l)+' reference layout landmark(s) not matched.');
    if(a11y>0)findings.push(a11y+' additional unnamed control(s).');
    if(alt>0)findings.push(alt+' additional image(s) without alt text.');
    const heightDelta=w.layout.page_h-v.layout.page_h;
    if(v.layout.page_h&&Math.abs(heightDelta)/v.layout.page_h>.15)findings.push('Document height differs by '+heightDelta+' px; inspect layout.');
    return {...base,candidateDigest:w.digest,status:findings.length?'review' as const:'observed-match' as const,headings:h,controls:c,forms:f,landmarks:l,heightDelta,newOverflow:overflow,unnamedControlsDelta:a11y,missingAltDelta:alt,findings};
  }));
  return {kind:'captured-site-comparison' as const,referenceId:reference.id,candidateId:candidate.id,referenceSource:reference.source,candidateSource:candidate.source,referenceTarget:reference.study.target,candidateTarget:candidate.study.target,missingRoutes,extraRoutes,matchedPairs:rows.filter(r=>r.status!=='missing').length,expectedPairs:rows.length,reviewPairs:rows.filter(r=>r.status==='review').length,rows,qualification:'Comparison of bounded visitor captures, not independent functional acceptance. Missing captures are not proof that an application feature is absent. Text and form changes may be intentional; review rather than blindly copy.'};
}
export type SiteComparison=ReturnType<typeof compareWebsite>;
