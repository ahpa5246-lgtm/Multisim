import { createHash } from 'node:crypto';

export type ProjectFile = { path: string; content: string };
export type ProjectBundle = { version: 1; entry: string; files: ProjectFile[] };

// Treat generated files as data, never execute them in the control plane.
export function validateProject(input: unknown): ProjectBundle {
  if (!input || typeof input !== 'object') throw new Error('Expected project bundle.');
  const p = input as Partial<ProjectBundle>;
  if (p.version !== 1 || !Array.isArray(p.files) || p.files.length < 2 || p.files.length > 256 || typeof p.entry !== 'string') throw new Error('Invalid project manifest.');
  const seen = new Set<string>();
  let bytes = 0;
  const files = p.files.map(file => {
    if (!file || typeof file.path !== 'string' || typeof file.content !== 'string' || file.path.length > 240 ||
        !file.path.split('/').every(part => /^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(part)) ||
        file.path.split('/').some(part => /^(node_modules|vendor|con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part) || part.endsWith('.')) ||
        /(^|\/)(id_rsa|credentials|secrets)(\.|$)/i.test(file.path)) throw new Error('Unsafe project path.');
    const key = file.path.toLowerCase();
    if (seen.has(key)) throw new Error('Duplicate project path.');
    seen.add(key);
    bytes += Buffer.byteLength(file.content);
    if (bytes > 4 * 1024 * 1024) throw new Error('Project exceeds size limit.');
    return { path: file.path, content: file.content };
  }).sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  for (const key of seen) {
    const parts = key.split('/');
    for (let i=1;i<parts.length;i++) if (seen.has(parts.slice(0,i).join('/'))) throw new Error('File/directory conflict.');
  }
  if (!files.some(f => f.path === p.entry)) throw new Error('Entry file missing.');
  return { version: 1, entry: p.entry, files };
}

export function projectDigest(input: unknown): string {
  return createHash('sha256').update(JSON.stringify(validateProject(input))).digest('hex');
}

export type Requirement = { id: string; workflow: string; mandatory: boolean; reference: string };
export type ProjectCheck = { requirementId: string; passed: boolean; evidence: string };
export function assertProjectRelease(project: unknown, requirements: Requirement[], evidence: { digest: string; checks: ProjectCheck[] }): void {
  if (evidence.digest !== projectDigest(project)) throw new Error('Project evidence digest mismatch.');
  const ids = new Set<string>();
  if (!requirements.length || !requirements.some(r => r.mandatory)) throw new Error('Mandatory requirements missing.');
  for (const r of requirements) {
    if (!r.id.trim() || ids.has(r.id) || !r.workflow.trim() || !r.reference.trim()) throw new Error('Invalid requirement baseline.');
    ids.add(r.id);
  }
  const checked = new Set<string>();
  for (const c of evidence.checks) {
    if (!ids.has(c.requirementId) || checked.has(c.requirementId) || !c.evidence.trim() || typeof c.passed !== 'boolean') throw new Error('Invalid project evidence.');
    checked.add(c.requirementId);
  }
  for (const r of requirements) if (r.mandatory && !evidence.checks.some(c => c.requirementId === r.id && c.passed)) throw new Error('Mandatory workflow not verified: ' + r.id);
}
