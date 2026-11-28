import type { RunEvent } from '../src/contracts.ts';

export type ProviderResult = {
  output: string;
  verdict: 'accept' | 'revise';
  usage?: RunEvent['usage'];
};

export type Provider = (request: {
  model: string;
  instructions: string;
  data: string;
}) => Promise<ProviderResult>;

export function openAIProvider(key: string, send: typeof fetch = fetch): Provider {
  return async ({ model, instructions, data }) => {
    let response: Response;
    try {
      response = await send('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(90_000),
        redirect: 'error',
        body: JSON.stringify({
          model, instructions, input: data, store: false, max_output_tokens: 2500,
          text: { format: {
            type: 'json_schema', name: 'engineering_stage', strict: true,
            schema: {
              type: 'object',
              properties: { output: { type: 'string' }, verdict: { type: 'string', enum: ['accept', 'revise'] } },
              required: ['output', 'verdict'], additionalProperties: false,
            },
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
  let value: { output?: string; verdict?: string };
  try { value = JSON.parse(raw); }
  catch { throw new Error(`${provider} returned malformed stage output.`); }
  if (typeof value?.output !== 'string' || !value.output.trim() || value.output.length > 28_000 ||
      (value.verdict !== 'accept' && value.verdict !== 'revise')) {
    throw new Error(`${provider} returned an invalid stage result.`);
  }
  const usage = typeof input === 'number' && Number.isSafeInteger(input) && input >= 0 &&
    typeof output === 'number' && Number.isSafeInteger(output) && output >= 0 ? { input, output } : undefined;
  return { output: value.output, verdict: value.verdict, usage };
}

export function geminiProvider(key: string, send: typeof fetch = fetch): Provider {
  return async ({ model, instructions, data }) => {
    if (!/^gemini-[a-z0-9][a-z0-9.-]*$/.test(model)) {
      throw new Error('Use a Gemini model ID from Google AI Studio.');
    }
    let response: Response;
    try {
      response = await send(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(90_000),
        redirect: 'error',
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instructions }] },
          contents: [{ role: 'user', parts: [{ text: data }] }],
          generationConfig: {
            maxOutputTokens: 4096,
            responseMimeType: 'application/json',
            responseJsonSchema: {
              type: 'object',
              properties: { output: { type: 'string' }, verdict: { type: 'string', enum: ['accept', 'revise'] } },
              required: ['output', 'verdict'],
            },
          },
        }),
      });
    } catch {
      throw new Error('Gemini request failed or timed out. Check connectivity before retrying.');
    }
    if (!response.ok) throw new Error(`Gemini returned HTTP ${response.status}.`);
    const body = await response.json() as {
      candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
    };
    const candidate = body.candidates?.[0];
    const raw = candidate?.content?.parts?.filter(part => !part.thought).map(part => part.text ?? '').join('');
    if (candidate?.finishReason !== 'STOP' || !raw) throw new Error('Gemini returned an incomplete stage response.');
    const input = body.usageMetadata?.promptTokenCount;
    const output = body.usageMetadata?.candidatesTokenCount;
    return parseStage('Gemini', raw, input, output === undefined ? undefined : output + (body.usageMetadata?.thoughtsTokenCount ?? 0));
  };
}
