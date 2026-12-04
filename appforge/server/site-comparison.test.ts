import assert from 'node:assert/strict';import {test} from 'node:test';import {compareWebsite} from './site-comparison.ts';import type {SavedStudy,WebView} from './website-store.ts';
const view=(width:number,labels:string[],pageWidth=width):WebView=>({width,height:900,digest:'sample',screenshot:'',blueprint:{title:'Fixture',lang:'en',text:'',design:{},outline:labels.map(text=>({tag:'button',text,box:{x:0,y:0,w:1,h:1}})),headings:[],links:[],forms:[],a11y:{unnamed_controls:0,images_without_alt:0,landmarks:{}},assets:{images:[]}},layout:{page_w:pageWidth,page_h:900,type:{},blocks:[]}});
const study=(role:SavedStudy['role'],pages:SavedStudy['study']['pages']):SavedStudy=>({role,id:role,source:'imported',createdAt:'',study:{version:1,kind:'website-study',target:'https://example.com',capturedAt:'',widths:[390],pages,limitations:[],blocked:[],errors:[],failed:[]}});
test('comparison flags missing route, duplicate control and mobile overflow without asserting behavioral parity',()=>{
 const a=study('reference',[{path:'/',views:[view(390,['Start','Start'])],states:[]},{path:'/about',views:[view(390,[])],states:[]}]);
 const b=study('candidate',[{path:'/',views:[view(390,['Start'],500)],states:[]}]);
 const r=compareWebsite(a,b);assert.deepEqual(r.missingRoutes,['/about']);assert.equal(r.matchedPairs,1);assert.equal(r.rows[0].status,'review');assert.equal(r.rows[1].status,'missing');assert.equal(r.rows[0].controls?.matched,1);assert.equal(r.rows[0].newOverflow,true);assert.match(r.qualification,/not independent/);
});
