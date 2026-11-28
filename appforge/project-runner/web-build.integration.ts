import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWebProject} from '../server/web-build.ts';
import {verifyBrowserProject} from '../server/browser-engine.ts';
test('build and verify a React application in isolated toolchains',async()=>{
 const project={version:1,entry:'index.html',files:[
 {path:'package.json',content:JSON.stringify({type:'module',dependencies:{react:'19.2.0','react-dom':'19.2.0',vite:'7.3.8'}})},
 {path:'index.html',content:'<div id="root"></div><script type="module" src="/main.jsx"></script>'},
 {path:'main.jsx',content:'import React from "react";import {createRoot} from "react-dom/client";createRoot(document.getElementById("root")).render(React.createElement("button",{onClick:e=>e.target.textContent="Done"},"Start"));'}]};
 const built=await buildWebProject(project);
 const checks=await verifyBrowserProject(built.artifact,[{requirementId:'button',steps:[{action:'click',selector:'button'},{action:'text',selector:'button',value:'Done'}]}]);
 assert.equal(checks[0].passed,true,checks[0].evidence);
});
