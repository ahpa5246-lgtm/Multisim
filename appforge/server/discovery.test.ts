import assert from 'node:assert/strict';
import test from 'node:test';
import { githubDiscovery } from './discovery.ts';
import { initialMission } from './store.ts';

test('discovery returns documented candidates and excludes unclassified licenses', async () => {
  const readmes: string[] = [];
  const discover = githubDiscovery(async url => {
    const target = new URL(String(url));
    assert.equal(target.origin, 'https://api.github.com');
    if (target.pathname === '/search/repositories') {
      assert.match(target.searchParams.get('q') ?? '', /^Numerical Lab /);
      const item = { default_branch: 'main', description: 'Numerical tools', pushed_at: '2026-01-01', archived: false, stargazers_count: 24 };
      return Response.json({ items: [
        { ...item, full_name: 'example/numerics', license: { spdx_id: 'BSD-3-Clause' } },
        { ...item, full_name: 'example/unknown', license: { spdx_id: 'NOASSERTION' } },
      ] });
    }
    readmes.push(target.pathname);
    return new Response('Supports matrix multiplication.');
  });
  const research = await discover({ ...initialMission, application: 'Numerical Lab' });
  assert.deepEqual(readmes, ['/repos/example/numerics/readme']);
  assert.equal(research.candidates[0].reportedLicense, 'BSD-3-Clause');
  assert.match(research.candidates[0].documentation ?? '', /matrix multiplication/);
});
