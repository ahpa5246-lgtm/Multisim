import {readFile,writeFile} from 'node:fs/promises';
import {validateProject,projectDigest} from '../server/project-bundle.ts';
import {executeProject} from '../server/execution-engine.ts';
const job=JSON.parse(await readFile(new URL('../diagnostic-request.json',import.meta.url),'utf8'));
if(!/^[a-f0-9]{40}$/.test(job.commit)||!/^appforge\/drafts\/[a-z0-9-]+$/.test(job.branch)||!Array.isArray(job.paths)||job.paths.length>256)throw Error('Invalid diagnostic request');
const repository=process.env.GITHUB_REPOSITORY;
if(!repository||!/^[-\w.]+\/[-\w.]+$/.test(repository))throw Error('Invalid repository');
const prefix='applications/'+job.branch.split('/').at(-1);
async function read(path:string){
 const res=await fetch('https://raw.githubusercontent.com/'+repository+'/'+job.commit+'/'+path.split('/').map(encodeURIComponent).join('/'),{redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error('Source read failed: '+res.status);
 const buffer=await res.arrayBuffer();if(buffer.byteLength>4*1024*1024)throw Error('Oversized source');
 return new TextDecoder('utf-8',{fatal:true}).decode(buffer);
}
const meta=JSON.parse(await read(prefix+'-draft.json'));
const manifest=validateProject({version:1,entry:meta.entry,files:job.paths.map((path:string)=>({path,content:''}))});
const project=validateProject({...manifest,files:await Promise.all(manifest.files.map(async f=>({...f,content:await read(prefix+'/'+f.path)})))});
if(projectDigest(project)!==job.digest||meta.digest!==job.digest)throw Error('Candidate digest mismatch');
if(!project.entry.endsWith('.py'))throw Error('Only scientific Python diagnostics are currently supported');
const lab=job.branch.startsWith('appforge/drafts/self-healing-lab-');
const trustedTest="import unittest\nfrom arithmetic import multiply\nclass FixedAcceptance(unittest.TestCase):\n    def test_products(self):\n        for a,b in [(6,7),(-3,4),(0,19),(8,9),(2.5,4),(-2,-5)]:\n            self.assertEqual(multiply(a,b),a*b)\n";
// Test bytes originate in the trusted diagnostics branch, not in the candidate.
const executionProject=lab?validateProject({version:1,entry:'main.py',files:[...project.files.filter(f=>!f.path.startsWith('tests/')),{path:'tests/test_fixed_acceptance.py',content:trustedTest}]}):project;
const result=await executeProject(executionProject,true);
if(lab && !/Ran 1 test/.test(result.stdout))throw Error('Fixed acceptance test did not run');
// Do not emit candidate output as GitHub workflow commands.
console.log(JSON.stringify(result));
if(result.exitCode!==0||result.timedOut||result.truncated)process.exitCode=1;
