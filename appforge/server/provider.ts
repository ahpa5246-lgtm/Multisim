import type { RunEvent } from '../src/contracts.ts';

export type ProviderResult = {
  output: string;
  verdict: 'accept' | 'revise';
  usage?: RunEvent['usage'];
};

export type ReferenceImageInput = { mime: string; base64: string };

export type Provider = (request: {
  model: string;
  instructions: string;
  data: string;
  image?: ReferenceImageInput;
  localMaxTokens?: number;
  localFormat?: 'scout-inventory';
  outputSchema?: Record<string,unknown>;
}) => Promise<ProviderResult>;

const inventorySchema = {type:'object',properties:{summary:{type:'string'},tools:{type:'array',items:{type:'object',properties:{name:{type:'string'},workflow:{type:'string'},repository:{type:['string','null']},path:{type:['string','null']}},required:['name','workflow','repository','path'],additionalProperties:false}}},required:['summary','tools'],additionalProperties:false};
function stageSchema(inventory:boolean,outputSchema?:Record<string,unknown>){return {type:'object',properties:{output:outputSchema??(inventory?inventorySchema:{type:'string'}),verdict:{type:'string',enum:['accept','revise']}},required:['output','verdict'],additionalProperties:false};}

export function openAIProvider(key: string, send: typeof fetch = fetch): Provider {
  return async ({ model, instructions, data, image, localMaxTokens, localFormat, outputSchema }) => {
    let response: Response;
    try {
      response = await send('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(90_000),
        redirect: 'error',
        body: JSON.stringify({
          model, instructions, input: image ? [{ role: 'user', content: [
            { type: 'input_text', text: data },
            { type: 'input_image', image_url: `data:${image.mime};base64,${image.base64}`, detail: 'low' },
          ] }] : data, store: false, max_output_tokens: localMaxTokens ? Math.min(16000, Math.max(2500, localMaxTokens)) : 2500,
          text: { format: {
            type: 'json_schema', name: 'engineering_stage', strict: true,
            schema: stageSchema(localFormat==='scout-inventory',outputSchema),
          } },
        }),
      });
    } catch {
      throw new Error('OpenAI request failed or timed out. Check connectivity before retrying.');
    }
    if (!response.ok) throw new Error(`OpenAI returned HTTP ${response.status}.`);
    const body = await response.json() as {
      status?: string;
      output?: { type: string; content?: { type: string; text?: string }[] }[];
      usage?: { input_tokens: number; output_tokens: number };
    };
    const raw = body.output?.flatMap(item => item.type === 'message' ? item.content ?? [] : [])
      .find(part => part.type === 'output_text')?.text;
    if (body.status !== 'completed' || !raw) throw new Error('OpenAI returned an incomplete stage response.');
    return parseStage('OpenAI', raw, body.usage?.input_tokens, body.usage?.output_tokens);
  };
}

function parseStage(provider: string, raw: string, input?: number, output?: number): ProviderResult {
  let value: { output?: string | object; verdict?: string };
  try { value = JSON.parse(raw); }
  catch { throw new Error(`${provider} returned malformed stage output.`); }
  if(value?.output && typeof value.output==='object' && !Array.isArray(value.output)) value.output=JSON.stringify(value.output);
  if (typeof value?.output !== 'string' || !value.output.trim() || value.output.length > 100_000 ||
      (value.verdict !== 'accept' && value.verdict !== 'revise')) {
    throw new Error(`${provider} returned an invalid stage result.`);
  }
  const usage = typeof input === 'number' && Number.isSafeInteger(input) && input >= 0 &&
    typeof output === 'number' && Number.isSafeInteger(output) && output >= 0 ? { input, output } : undefined;
  return { output: value.output, verdict: value.verdict, usage };
}

export function geminiProvider(key: string, send: typeof fetch = fetch): Provider {
  return async ({ model, instructions, data, image, localMaxTokens, localFormat, outputSchema }) => {
    if (!/^gemini-[a-z0-9][a-z0-9.-]*$/.test(model)) {
      throw new Error('Use a Gemini model ID from Google AI Studio.');
    }
    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models';
    const headers = { 'x-goog-api-key': key, 'Content-Type': 'application/json' };
    const signal = AbortSignal.timeout(90_000);
    function generate(id: string) {
      return send(`${endpoint}/${id}:generateContent`, {
        method: 'POST',
        headers,
        signal,
        redirect: 'error',
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instructions }] },
          contents: [{ role: 'user', parts: [{ text: data },
            ...(image ? [{ inlineData: { mimeType: image.mime, data: image.base64 } }] : []),
          ] }],
          generationConfig: {
            maxOutputTokens: localMaxTokens ? Math.min(16000, Math.max(4096, localMaxTokens)) : 4096,
            responseMimeType: 'application/json',
            responseJsonSchema: stageSchema(localFormat==='scout-inventory',outputSchema),
          },
        }),
      });
    }

    let selected = model;
    let response: Response;
    try {
      response = await generate(selected);
      // Migrate the old recommended model only when Google reports it unavailable.
      if (response.status === 404 && selected === 'gemini-2.5-flash') {
        const catalog = await send(`${endpoint}?pageSize=100`, { headers, signal, redirect: 'error' });
        if (catalog.ok) {
          const { models } = await catalog.json() as {
            models?: { name: string; supportedGenerationMethods?: string[] }[];
          };
          const replacement = ['gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'].find(id =>
            models?.some(entry => entry.name === `models/${id}` && entry.supportedGenerationMethods?.includes('generateContent')));
          if (replacement) {
            selected = replacement;
            response = await generate(selected);
          }
        }
      }
    } catch {
      throw new Error('Gemini request failed or timed out. Check connectivity before retrying.');
    }
    if (response.status === 404) {
      throw new Error(`Gemini model ${selected} is unavailable for generateContent. Choose a model available to this project in Mission Setup.`);
    }
    if (!response.ok) throw new Error(`Gemini model ${selected} returned HTTP ${response.status}.`);
    const body = await response.json() as {
      candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
    };
    const candidate = body.candidates?.[0];
    const raw = candidate?.content?.parts?.filter(part => !part.thought).map(part => part.text ?? '').join('');
    if (candidate?.finishReason !== 'STOP' || !raw) throw new Error('Gemini returned an incomplete stage response.');
    const input = body.usageMetadata?.promptTokenCount;
    const output = body.usageMetadata?.candidatesTokenCount;
    const result = parseStage('Gemini', raw, input, output === undefined ? undefined : output + (body.usageMetadata?.thoughtsTokenCount ?? 0));
    if (selected !== model) result.output = `Gemini used ${selected} because ${model} was unavailable.\n\n${result.output}`;
    return result;
  };
}

export function localModelProvider(endpoint: string, send: typeof fetch = fetch): Provider {
  const origin = URL.parse(endpoint);
  if (!origin || origin.protocol !== 'http:' || origin.hostname !== '127.0.0.1' || !origin.port ||
      origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('APPFORGE_LOCAL_MODEL_URL must be an HTTP loopback origin with an explicit port.');
  }
  const url = new URL('/v1/chat/completions', origin);
  return async ({ model, instructions, data, localMaxTokens, localFormat, outputSchema }) => {
    const inventory = localFormat === 'scout-inventory';
    const localSchema = outputSchema ?? (inventory ? {
      type: 'object',
      properties: { summary: { type: 'string' }, tools: {
        type: 'array', maxItems: 6, items: {
          type: 'object', additionalProperties: false,
          properties: { name: { type: 'string' }, workflow: { type: 'string' },
            repository: { anyOf: [{ type: 'string' }, { type: 'null' }] },
            path: { anyOf: [{ type: 'string' }, { type: 'null' }] } },
          required: ['name', 'workflow', 'repository', 'path'],
        },
      } }, required: ['summary', 'tools'], additionalProperties: false,
    } : { type: 'string' });
    let response: Response;
    try {
      response = await send(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(480_000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model, max_tokens: localMaxTokens ?? 4096, temperature: 0.2, stream: false,
          messages: [{ role: 'system', content: instructions }, { role: 'user', content: data }],
          response_format: { type: 'json_schema', schema: {
            type: 'object',
            properties: { output: localSchema, verdict: { type: 'string', enum: ['accept', 'revise'] } },
            required: ['output', 'verdict'], additionalProperties: false,
          } },
        }),
      });
    } catch {
      throw new Error('Local model request failed or timed out. Check that the model server is running.');
    }
    if (!response.ok) throw new Error(`Local model returned HTTP ${response.status}.`);
    const body = await response.json() as {
      choices?: { finish_reason?: string; message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const choice = body.choices?.[0];
    if (choice?.finish_reason !== 'stop' || !choice.message?.content) {
      throw new Error('Local model returned an incomplete stage response.');
    }
    let content = choice.message.content;
    if (inventory) {
      let payload: { output?: unknown; verdict?: unknown };
      try { payload = JSON.parse(content); }
      catch { throw new Error('Local Scout returned malformed structured output.'); }
      if (!payload?.output || typeof payload.output !== 'object' || Array.isArray(payload.output)) {
        throw new Error('Local Scout did not return an inventory object.');
      }
      content = JSON.stringify({ output: JSON.stringify(payload.output), verdict: payload.verdict });
    }
    return parseStage('Local model', content, body.usage?.prompt_tokens, body.usage?.completion_tokens);
  };
}
