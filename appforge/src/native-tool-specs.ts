// Shared allowlist for actual offline Craft Anything tools. Not an arbitrary CLI gateway.
export const investigationTools=[
 {id:'core_investigation_show',name:'Investigation overview',example:{}},
 {id:'core_brief_write',name:'Write investigation brief',example:{question:'What must the rebuilt application do?',purpose:'Independent implementation',constraints:['Use visitor evidence only'],done_when:'Acceptance checks pass'}},
 {id:'core_plan_update',name:'Update investigation plan',example:{steps:[{title:'Study reference',status:'todo'},{title:'Verify implementation',status:'todo'}]}},
 {id:'core_hypothesis_record',name:'Record hypothesis',example:{claim:'The navigation adapts to smaller screens',prediction:'Observe the mobile menu'}},
 {id:'core_hypothesis_update',name:'Update hypothesis',example:{hypothesis_id:'hyp_1',status:'testing',note:'Needs independent verification'}},
 {id:'core_finding_record',name:'Record evidence-backed finding',example:{statement:'The screenshots differ',evidence_ids:[],confidence:'derived'}},
 {id:'core_finding_edit',name:'Edit finding',example:{finding_id:'fnd_1',statement:'Updated observation',evidence_ids:[],confidence:'derived'}},
 {id:'core_handoff_write',name:'Write agent handoff',example:{text:'Record the remaining unknowns and next acceptance steps.'}},
 {id:'core_unknowns_show',name:'List open questions',example:{}},
 {id:'core_unknown_add',name:'Record unresolved question',example:{question:'Does the mobile layout preserve navigation?',domain:'website',probes:['Inspect mobile viewport']}},
 {id:'core_evidence_show',name:'Read evidence ledger',example:{}},
 {id:'core_evidence_groups_list',name:'Browse evidence groups',example:{group:'other',limit:20}},
 {id:'core_journal_read',name:'Read native execution journal',example:{limit:20}},
] as const;
export const hostedNativeIds=['web_pixels_compare','web_walkthrough_check',...investigationTools.map(x=>x.id)];
export type InvestigationId=typeof investigationTools[number]['id'];
