import assert from 'node:assert/strict';
import test from 'node:test';
import { localModelProvider } from './provider.ts';

test('local model adapter sends a JSON schema and reads actual reported usage', async () => {
  const provider = localModelProvider('http://127.0.0.1:18990', async (url, init) => {
    assert.equal(String(url), 'http://127.0.0.1:18990/v1/chat/completions');
    assert.equal(init?.redirect, 'error');
    const body = JSON.parse(String(init?.body));
    assert.equal(body.model, 'local-test');
    assert.equal(body.messages[1].content, 'mission');
    assert.equal(body.response_format.type, 'json_schema');
    return Response.json({ choices: [{ finish_reason: 'stop', message: {
      content: '{"output":"Proposed workbench","verdict":"accept"}',
    } }], usage: { prompt_tokens: 15, completion_tokens: 8 } });
  });
  assert.deepEqual(await provider({ model: 'local-test', instructions: 'rules', data: 'mission' }), {
    output: 'Proposed workbench', verdict: 'accept', usage: { input: 15, output: 8 },
  });
});

test('local adapter cannot forward mission data to remote hosts', () => {
  for (const endpoint of ['https://example.com', 'http://127.0.0.1.evil.com:99', 'http://user@127.0.0.1:99',
    'http://127.0.0.1:99/path', 'http://127.0.0.1:99/?x=y']) {
    assert.throws(() => localModelProvider(endpoint), /loopback/);
  }
});

test('local Scout uses a nested schema instead of asking the model to encode JSON as text', async () => {
  const inventory = { summary: 'Existing editor', tools: [{
    name: 'Script editor', workflow: 'Edit a script', repository: null, path: null,
  }] };
  const provider = localModelProvider('http://127.0.0.1:18990', async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    assert.equal(body.response_format.schema.properties.output.type, 'object');
    return Response.json({ choices: [{ finish_reason: 'stop', message: {
      content: JSON.stringify({ output: inventory, verdict: 'accept' }),
    } }] });
  });
  const result = await provider({ model: 'local-test', instructions: 'rules', data: 'mission', localFormat: 'scout-inventory' });
  assert.deepEqual(JSON.parse(result.output), inventory);
});
