import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyDesktopProject} from '../server/desktop-engine.ts';
test('desktop application receives keyboard events and changes native window state',async()=>{
 const project={version:1,entry:'main.py',files:[{path:'main.py',content:'import tkinter as tk\nr=tk.Tk()\nr.title("Ready")\nr.geometry("400x300")\nr.bind("<F2>",lambda e:r.title("Changed"))\nr.mainloop()\n'},{path:'README.md',content:'Fixture'}]};
 const checks=await verifyDesktopProject(project,[{requirementId:'interaction',steps:[{action:'window-title',value:'Ready'},{action:'key',value:'F2'},{action:'window-title',value:'Changed'}]},{requirementId:'negative',steps:[{action:'window-title',value:'Wrong'}]}]);
 assert.equal(checks[0].passed,true,checks[0].evidence);assert.equal(checks[1].passed,false);
});
