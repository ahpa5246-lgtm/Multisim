import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { initialMission, openStore, validateMission } from './store.ts';
import type { Task } from '../src/contracts.ts';

const example: Task = {
  id: 'MS-001', feature: 'Exact-frequency AC', expectedBehavior: 'Return one sample',
  acceptance: [], requiredTests: [], dependencies: [], files: [], status: 'planned', verification: [],
};

test('saved mission and tasks survive restart and reseeding', () => {
  const directory = mkdtempSync(join(tmpdir(), 'appforge-'));
  try {
    const path = join(directory, 'guild.sqlite');
    const first = openStore(path, [example]);
    try {
      first.saveMission({ ...initialMission, provider: 'test-provider', tokenBudget: 9000 });
      assert.throws(() => first.saveMission({ ...initialMission, retryLimit: -1 }), /retryLimit/);
    } finally { first.close(); }
    const second = openStore(path, [{ ...example, status: 'running' }]);
    try {
      assert.equal(second.getMission().provider, 'test-provider');
      assert.equal(second.getMission().tokenBudget, 9000);
      assert.deepEqual(second.listTasks(), [example]);
    } finally { second.close(); }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('rejects credential URLs and excludes fields outside the settings contract', () => {
  assert.throws(() => validateMission({ ...initialMission, repository: 'https://user:key@github.com/owner/repo' }), /without credentials/);
  assert.deepEqual(validateMission({ ...initialMission, apiKey: 'ignored', instructions: 'ignored' }), initialMission);
});

test('rejects cyclic or missing task dependencies', () => {
  assert.throws(() => openStore(':memory:', [{ ...example, dependencies: [example.id] }]), /cycle/);
  assert.throws(() => openStore(':memory:', [{ ...example, dependencies: ['missing'] }]), /Unknown/);
});
