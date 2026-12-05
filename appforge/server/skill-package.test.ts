import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSkillArchive } from './skill-package.ts';

test('downloadable website skill is a complete ZIP package', async () => {
  const archive = await createSkillArchive();
  assert.equal(archive.readUInt32LE(0), 0x04034b50);
  assert.equal(archive.readUInt32LE(archive.length - 22), 0x06054b50);
  assert.ok(archive.includes(Buffer.from('appforge-website-replication/SKILL.md')));
  assert.ok(archive.includes(Buffer.from('appforge-website-replication/references/tool-catalog.md')));
  assert.ok(archive.includes(Buffer.from('appforge-website-replication/scripts/audit-site.mjs')));
  assert.ok(archive.length > 10000);
});
