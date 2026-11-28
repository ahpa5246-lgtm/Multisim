import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const image = process.argv[2];
if (!image) throw new Error('Pass the locally built verifier image ID.');
const root = new URL('../../', import.meta.url);
const html = await readFile(new URL('examples/control-studio/index.html', root), 'utf8');
const reference = await readFile(new URL('docs/evidence/control-studio/scipy-step.csv', root), 'utf8');
const [header, ...samples] = reference.trim().split(/\r?\n/);
const suite = {
  id: 'manual-control-studio-vs-scipy',
  cases: [
    { name: 'Exported samples match independent SciPy data', steps: [
      { action: 'numeric-csv', selector: '#export', columns: header.split(','),
        rows: samples.map(row => row.split(',').map(Number)), tolerance: 1e-12 },
    ] },
    { name: 'Unstable systems cannot export a response', steps: [
      { action: 'fill', selector: '#a0', value: '-1' },
      { action: 'click', selector: 'form button' },
      { action: 'text', selector: '#status', includes: 'stable first-order system' },
      { action: 'disabled', selector: '#export' },
    ] },
  ],
};
const temp = await mkdtemp(join(tmpdir(), 'appforge-acceptance-'));
const suiteFile = join(temp, 'suite.json');
const token = randomUUID();
let server;
try {
  await writeFile(suiteFile, JSON.stringify(suite));
  server = spawn(process.execPath, [fileURLToPath(new URL('server.mjs', import.meta.url))], {
    env: { ...process.env, PORT: '0', APPFORGE_VERIFIER_IMAGE: image,
      APPFORGE_VERIFIER_TOKEN: token, APPFORGE_VERIFIER_SUITE_FILE: suiteFile },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const lines = createInterface({ input: server.stdout });
  const port = await Promise.race([
    once(lines, 'line').then(([line]) => Number(line.match(/\d+$/)?.[0])),
    once(server, 'exit').then(() => { throw new Error('Verifier failed to start.'); }),
  ]);
  assert.ok(port);
  async function verify(candidate, digest = createHash('sha256').update(candidate).digest('hex'), authorization = token) {
    return fetch(`http://127.0.0.1:${port}/verify`, {
      method: 'POST', signal: AbortSignal.timeout(55_000),
      headers: { authorization: `Bearer ${authorization}`, 'content-type': 'application/json' },
      body: JSON.stringify({ html: candidate, digest, suite: suite.id }),
    });
  }
  assert.equal((await verify(html, undefined, 'wrong')).status, 401);
  assert.equal((await verify(html, 'a'.repeat(64))).status, 400);
  const valid = await verify(html);
  assert.equal(valid.status, 200);
  const passing = await valid.json();
  assert.deepEqual(passing.checks.map(check => check.passed), [true, true]);
  const wrong = html.replace('-gain * Math.expm1', '-2 * gain * Math.expm1');
  assert.notEqual(wrong, html);
  const invalid = await verify(wrong);
  assert.equal(invalid.status, 200);
  const failing = await invalid.json();
  assert.deepEqual(failing.checks.map(check => check.passed), [false, true]);
  console.log(JSON.stringify({ passing, failing }, null, 2));
} finally {
  if (server?.exitCode === null) server.kill();
  await rm(temp, { recursive: true, force: true });
}
