import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm, chmod } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { validateProject, projectDigest } from './project-bundle.ts';

// Only an operator-provisioned local image is allowed. No generated Dockerfile or host execution.
export async function runOctaveProject(input: unknown, image = 'appforge-octave:local') {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_./:@-]{0,200}$/.test(image)) throw new Error('Invalid runner image.');
  const project = validateProject(input);
  if (!project.entry.endsWith('.m')) throw new Error('Octave entry must be an .m script.');
  const dir = await mkdtemp(join(tmpdir(), 'appforge-octave-'));
  const name = 'appforge-' + randomUUID();
  try {
    await chmod(dir, 0o755);
    for (const file of project.files) {
      const path = join(dir, file.path);
      await mkdir(dirname(path), {recursive:true, mode:0o755});
      await writeFile(path, file.content, {mode:0o644, flag:'wx'});
    }
    const result = await new Promise<{exitCode: number | null; output: string; timedOut: boolean; truncated: boolean}>((resolve,reject) => {
      const proc = spawn('docker', ['run','--rm','--name',name,'--pull=never','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--user=65532:65532','--memory=768m','--memory-swap=768m','--cpus=1','--pids-limit=64','--tmpfs','/tmp:rw,nosuid,nodev,size=128m','--mount','type=bind,src='+dir+',dst=/work,readonly',image,'/work/'+project.entry], {stdio:['ignore','pipe','pipe']});
      let output = '', size = 0, timedOut = false, truncated = false;
      const stop = () => { const killer = spawn('docker',['rm','-f',name],{stdio:'ignore'}); killer.on('error',()=>{}); proc.kill('SIGKILL'); };
      const timer = setTimeout(() => {timedOut=true; stop();}, 30000);
      const append = (chunk: Buffer) => {size += chunk.length; if(size <= 65536) output += chunk.toString(); else if(!truncated){truncated=true;stop();}};
      proc.stdout.on('data',append); proc.stderr.on('data',append);
      proc.once('error',error=>{clearTimeout(timer);reject(error);});
      proc.once('close',exitCode=>{clearTimeout(timer);resolve({exitCode,output,timedOut,truncated});});
    });
    return {digest:projectDigest(project),...result};
  } finally { await rm(dir,{recursive:true,force:true}); }
}
