import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProject, projectDigest, assertProjectRelease } from './project-bundle.ts';

const project = { version: 1, entry: 'src/main.ts', files: [
  { path: 'src/main.ts', content: 'export const value = 1;' },
  { path: 'README.md', content: 'Example project' },
] };
const requirements = [
  { id: 'console', workflow: 'Execute command', mandatory: true, reference: 'Reference command output' },
  { id: 'workspace', workflow: 'Inspect variable', mandatory: true, reference: 'Reference workspace output' },
];
test('project manifest normalizes order and fingerprints all source files', () => {
  assert.equal(projectDigest(project), projectDigest({...project, files: [...project.files].reverse()}));
  assert.notEqual(projectDigest(project), projectDigest({...project, files: project.files.map(f => ({...f, content: f.content + ' '}))}));
});
test('unsafe, duplicate and conflicting paths are rejected', () => {
  for (const path of ['../escape.ts', '/absolute.ts', '.github/workflows/run.yml', 'src\\main.ts', 'SRC/MAIN.TS', 'src', 'src/main.ts/extra.ts']) {
    assert.throws(() => validateProject({...project, files: [...project.files, {path, content: ''}]}));
  }
  assert.throws(() => validateProject({...project, entry: 'missing.ts'}));
});
test('one successful feature cannot release an incomplete project', () => {
  const evidence = { digest: projectDigest(project), checks: [{requirementId: 'console', passed: true, evidence: 'Executed command'}] };
  assert.throws(() => assertProjectRelease(project, requirements, evidence), /workspace/);
  const complete = {...evidence, checks: [...evidence.checks, {requirementId: 'workspace', passed: true, evidence: 'Variable present'}]};
  assert.doesNotThrow(() => assertProjectRelease(project, requirements, complete));
  assert.throws(() => assertProjectRelease(project, requirements, {...complete, digest: 'wrong'}), /digest/);
});
