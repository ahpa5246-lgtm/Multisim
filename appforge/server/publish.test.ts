import assert from 'node:assert/strict';
import test from 'node:test';
import { githubPublisher } from './publish.ts';

test('publishes a single agreement on a new branch based on the default branch', async () => {
  const requests: { path: string; method: string; body?: Record<string, unknown> }[] = [];
  const responses = [
    { default_branch: 'main' }, { object: { sha: 'base' } }, { tree: { sha: 'base-tree' } },
    { sha: 'new-tree' }, { sha: 'new-commit' }, {},
  ];
  const publisher = githubPublisher('fixture-token', async (url, init) => {
    const parsed = new URL(String(url));
    assert.equal(parsed.origin, 'https://api.github.com');
    requests.push({ path: parsed.pathname, method: init?.method ?? '', body: init?.body ? JSON.parse(String(init.body)) : undefined });
    return Response.json(responses[requests.length - 1]);
  });
  const result = await publisher('https://github.com/example/lab', '# Commitment');
  assert.match(result.branch, /^appforge\/agreement-/);
  assert.equal(requests[1].path, '/repos/example/lab/git/ref/heads/main');
  assert.equal(requests[3].body?.base_tree, 'base-tree');
  assert.deepEqual(requests[4].body?.parents, ['base']);
  assert.deepEqual(requests[5].body, { ref: `refs/heads/${result.branch}`, sha: 'new-commit' });
  assert.equal(requests.length, 6);
});
