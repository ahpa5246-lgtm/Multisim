import assert from 'node:assert/strict';
import test from 'node:test';
import { githubToolInventory } from './inventory.ts';
import { openStore, initialMission } from './store.ts';
import { workflow } from './workflow.ts';

const revision = 'c'.repeat(40);
const research = { query: 'editor', candidates: [{
  name: 'example/editor', url: 'https://github.com/example/editor', description: 'Editor',
  reportedLicense: 'BSD-3-Clause', branch: 'main', pushedAt: '', stars: 10, revision,
}] };

test('Scout forwards pinned tools and source evidence to all later agents', async () => {
  const store = openStore(':memory:', []);
  try {
    store.saveMission({ ...initialMission, application: 'Numerical workbench', objectives: 'Edit and run scripts.',
      provider: 'OpenAI', model: 'test-model' });
    const source = 'export function openScript() {}';
    const retrieve = githubToolInventory(async input => {
      const url = new URL(String(input));
      assert.equal(url.origin, 'https://api.github.com');
      assert.equal(url.pathname, '/repos/example/editor/contents/src/editor.ts');
      assert.equal(url.searchParams.get('ref'), revision);
      return Response.json({ type: 'file', path: 'src/editor.ts', encoding: 'base64',
        size: Buffer.byteLength(source), content: Buffer.from(source).toString('base64') });
    });
    const received: string[] = [];
    const engine = workflow(store, async ({ data, instructions }) => {
      const input = JSON.parse(data);
      if (input.role === 'Scout') {
        assert.match(instructions, /tool inventory/);
        return { verdict: 'accept', output: JSON.stringify({ summary: 'Use an existing editor.', tools: [
          { name: 'Script editor', workflow: 'Open and edit a script.', repository: 'example/editor', path: 'src/editor.ts' },
          { name: 'Profiler', workflow: 'Show timings.', repository: null, path: null },
        ] }) };
      }
      assert.equal(input.toolInventory.tools[0].repository.revision, revision);
      assert.equal(input.toolInventory.tools[0].source.excerpt, source);
      assert.equal(input.toolInventory.tools[1].repository, undefined);
      received.push(input.role);
      return { verdict: 'accept', output: 'Review complete.' };
    }, 'rules', undefined, undefined, undefined, async () => research, undefined, undefined, retrieve);
    const [task] = store.listTasks();
    let run = await engine.advance(task.id, undefined);
    assert.equal(run.stage, 'Blueprint');
    assert.equal(run.events.at(-1)?.detail, 'Use an existing editor.');
    run = await engine.advance(task.id, run.revision);
    run = engine.approve(task.id, run.revision);
    run = await engine.advance(task.id, run.revision);
    run = await engine.advance(task.id, run.revision);
    assert.equal(run.status, 'reviewed');
    assert.deepEqual(received, ['Blueprint', 'Spark', 'Quill']);
  } finally { store.close(); }
});

test('never fetches a source for an unlisted repository or an unsafe path', async () => {
  let requests = 0;
  const inventory = githubToolInventory(async () => { requests++; throw Error('unexpected request'); });
  const result = await inventory(JSON.stringify({ summary: 'Unverified entries', tools: [
    { name: 'Editor', workflow: 'Edit a file.', repository: 'other/not-discovered', path: 'src/editor.ts' },
    { name: 'Console', workflow: 'Show output.', repository: 'example/editor', path: '../private' },
  ] }), research);
  assert.equal(requests, 0);
  assert.equal(result.tools[0].repository, undefined);
  assert.equal(result.tools[1].source, undefined);
});
