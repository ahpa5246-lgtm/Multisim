import { createServer } from 'node:http';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { validateSuite } from './suite.mjs';

const { APPFORGE_VERIFIER_TOKEN: token, APPFORGE_VERIFIER_IMAGE: image,
  APPFORGE_VERIFIER_SUITE_FILE: suiteFile, PORT = '4180' } = process.env;
if (!token || token.length < 24 || !/^sha256:[a-f0-9]{64}$/.test(image ?? '') || !suiteFile) {
  throw new Error('Configure the verifier token, a local image ID, and a trusted acceptance suite file.');
}
const suite = validateSuite(JSON.parse(readFileSync(suiteFile, 'utf8')));
const driver = execFileSync('docker', ['info', '--format', '{{.CgroupDriver}}'], {
  encoding: 'utf8', timeout: 5000,
}).trim();
if (!['cgroupfs', 'systemd'].includes(driver)) {
  throw new Error('The Docker verifier requires a daemon with cgroup resource limits.');
}
execFileSync('docker', ['image', 'inspect', image, '--format', '{{.Id}}'], {
  encoding: 'utf8', timeout: 5000,
});
const hash = value => createHash('sha256').update(value).digest('hex');
const secret = Buffer.from(hash(`Bearer ${token}`), 'hex');
const port = Number(PORT);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid verifier port.');
let busy = false;

function runIsolated(html) {
  const name = `appforge-verifier-${randomUUID()}`;
  return new Promise((resolve, reject) => {
    const child = execFile('docker', ['run', '--name', name, '--rm', '--init', '-i',
      '--pull=never', '--network=none', '--read-only', '--tmpfs', '/tmp:rw,nosuid,nodev,size=128m',
      '--env', 'HOME=/tmp',
      ...['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'http_proxy', 'https_proxy', 'all_proxy', 'no_proxy']
        .flatMap(key => ['--env', `${key}=`]),
      '--user=1000:1000', '--memory=768m', '--memory-swap=768m',
      '--cpus=1', '--pids-limit=128', '--cap-drop=ALL', '--security-opt=no-new-privileges',
      '--log-driver=none', image], { timeout: 45_000, killSignal: 'SIGKILL', maxBuffer: 64 * 1024 },
    (error, stdout) => {
      if (error) {
        execFile('docker', ['rm', '-f', name], { timeout: 5000 }, () => {
          reject(new Error('Isolated browser did not return acceptance evidence.'));
        });
        return;
      }
      try { resolve(JSON.parse(stdout)); }
      catch { reject(new Error('Isolated browser returned invalid acceptance evidence.')); }
    });
    child.stdin.on('error', () => {}); // Docker exit status handles broken pipes.
    child.stdin.end(JSON.stringify({ html, suite }));
  });
}

const server = createServer(async (request, response) => {
  const reply = (status, result) => response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
  }).end(JSON.stringify(result));
  if (request.method !== 'POST' || request.url !== '/verify') return reply(404, { error: 'Route not found.' });
  if (!timingSafeEqual(secret, Buffer.from(hash(request.headers.authorization ?? ''), 'hex'))) {
    return reply(401, { error: 'Unauthorized.' });
  }
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') return reply(415, { error: 'Expected JSON.' });
  if (busy) return reply(429, { error: 'The verifier is running another application.' });
  busy = true;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 256 * 1024) return reply(413, { error: 'Request exceeds 256 KiB.' });
      chunks.push(chunk);
    }
    const { digest, html, suite: requestedSuite } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (typeof html !== 'string' || !html.length || html.length > 28_000 ||
        digest !== hash(html) || requestedSuite !== suite.id) {
      return reply(400, { error: 'Artifact digest or acceptance suite is invalid.' });
    }
    try { return reply(200, await runIsolated(html)); }
    catch { return reply(503, { error: 'Isolated browser could not complete.' }); }
  } catch { return reply(400, { error: 'Invalid request.' }); }
  finally { busy = false; }
});
server.listen(port, '127.0.0.1', () => console.log(`AppForge browser verifier listening on loopback port ${server.address().port}`));
