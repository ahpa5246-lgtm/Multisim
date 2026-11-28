import assert from 'node:assert/strict';
import test from 'node:test';
import { publicReferenceDiscovery } from './references.ts';
import { initialMission, openStore } from './store.ts';
import { workflow } from './workflow.ts';

test('Scout discovers published references from the app name and hands them to Blueprint', async () => {
  const store = openStore(':memory:', []);
  try {
    store.saveMission({ ...initialMission, repository: 'https://github.com/example/lab',
      application: 'Numerical Lab', objectives: 'Study the student workflows.', provider: 'OpenAI', model: 'fixture' });
    const task = store.listTasks()[0];
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1/0AAAAASUVORK5CYII=', 'base64');
    const discover = publicReferenceDiscovery(async input => {
      const url = new URL(String(input));
      if (url.hostname === 'upload.wikimedia.org') {
        assert.equal(url.pathname, '/lab.png');
        return new Response(png, { headers: { 'content-type': 'image/png' } });
      }
      assert.match(url.searchParams.get('q') ?? url.searchParams.get('gsrsearch') ?? '', /Numerical Lab/);
      if (url.hostname === 'www.bing.com') return new Response(`<rss><channel>
        <item><title>Numerical Lab &amp; tools</title><link>https://example.org/docs</link><description>Open a script.</description></item>
        <item><title>Unsafe destination</title><link>javascript:alert(1)</link></item>
      </channel></rss>`);
      assert.equal(url.hostname, 'commons.wikimedia.org');
      return Response.json({ query: { pages: [
        { title: 'File:Numerical Lab.png', index: 1, imageinfo: [{ mime: 'image/png',
          url: 'https://upload.wikimedia.org/lab.png',
          descriptionurl: 'https://commons.wikimedia.org/wiki/File:Numerical_Lab.png',
          extmetadata: { LicenseShortName: { value: 'CC BY 4.0' } } }] },
      ] } });
    });
    const engine = workflow(store, async ({ data, image }) => {
      const input = JSON.parse(data);
      assert.equal(input.targetReferences.sources[0].title, 'Numerical Lab & tools');
      assert.equal(input.targetReferences.sources.length, 1);
      assert.equal(input.targetReferences.images[0].license, 'CC BY 4.0');
      if (input.role === 'Scout') assert.equal(image?.base64, png.toString('base64'));
      else assert.equal(image, undefined);
      return { output: 'Reviewed references.', verdict: 'accept' };
    }, 'rules', undefined, undefined, undefined, undefined, undefined, discover);
    const scout = await engine.advance(task.id, undefined);
    assert.equal(scout.stage, 'Blueprint');
    assert.equal(store.getRun()?.targetReferences?.images.length, 1);
    const blueprint = await engine.advance(task.id, scout.revision);
    assert.equal(blueprint.status, 'approval');
  } finally { store.close(); }
});

test('configured model adapters send Scout the retrieved image along with the text', async () => {
  const { geminiProvider, openAIProvider } = await import('./provider.ts');
  const image = { mime: 'image/png', base64: 'fixture-image-bytes' };
  const modelRequest = { model: 'gemini-test', instructions: 'Inspect the visual reference.', data: 'Source evidence.', image };
  const output = JSON.stringify({ output: 'Observed layout.', verdict: 'accept' });
  const openAI = openAIProvider('fixture', async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    assert.deepEqual(body.input[0].content, [
      { type: 'input_text', text: modelRequest.data },
      { type: 'input_image', image_url: `data:${image.mime};base64,${image.base64}`, detail: 'low' },
    ]);
    return Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: output }] },
    ] });
  });
  const gemini = geminiProvider('fixture', async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    assert.deepEqual(body.contents[0].parts, [
      { text: modelRequest.data }, { inlineData: { mimeType: image.mime, data: image.base64 } },
    ]);
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: output }] } }] });
  });
  assert.equal((await openAI(modelRequest)).verdict, 'accept');
  assert.equal((await gemini(modelRequest)).verdict, 'accept');
});
