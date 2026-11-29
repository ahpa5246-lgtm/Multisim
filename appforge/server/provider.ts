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

export type GeminiResilience={fallback?:string;wait?:(ms:number)=>Promise<void>;onRetry?:(message:string)=>void};
export function geminiProvider(key: string, send: typeof fetch = fetch, options:GeminiResilience={}): Provider {
  const wait=options.wait??(ms=>new Promise<void>(resolve=>setTimeout(resolve,ms)));
  const migrations=new Map<string,string>();
  const cooldowns=new Map<string,number>();
  function safeMessage(value:string){return value.replaceAll(key,'[redacted]').replace(/AIza[\w-]{20,}/g,'[redacted]').slice(0,1800);}
  async function failure(response:Response){
    let body:{error?:{status?:string;message?:string;details?:{retryDelay?:string}[]}}={};
    try{body=await response.json();}catch{}
    const raw=response.headers.get('retry-after');
    const headerDelay=raw?(Number.isFinite(Number(raw))?Number(raw)*1000:Date.parse(raw)-Date.now()):0;
    const detailDelay=Math.max(0,...(body.error?.details??[]).map(x=>Number.parseFloat(x.retryDelay??'0')*1000).filter(Number.isFinite));
    return {delay:Math.max(0,Number.isFinite(headerDelay)?headerDelay:0,detailDelay),message:safeMessage([body.error?.status,body.error?.message].filter(Boolean).join(': '))};
  }
  return async ({ model, instructions, data, image, localMaxTokens, localFormat, outputSchema }) => {
    if (!/^gemini-[a-z0-9][a-z0-9.-]*$/.test(model)) {
      throw new Error('Use a Gemini model ID from Google AI Studio.');
    }
    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models';
    const headers = { 'x-goog-api-key': key, 'Content-Type': 'application/json' };
    function generate(id: string) {
      return send(`${endpoint}/${id}:generateContent`, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(90_000),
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

    let selected=migrations.get(model)??model;
    let response:Response|undefined;
    let fallbackUsed=false;
    const delays=[5000,15000,30000];
    for(let attempt=0;attempt<=delays.length;attempt++){
      const remaining=(cooldowns.get(selected)??0)-Date.now();
      if(remaining>0)throw Error('Gemini model '+selected+' is in rate-limit cooldown until '+new Date(Date.now()+remaining).toISOString());
      try{
        response=await generate(selected);
      }catch{
        // A timed-out request may have executed remotely; do not blindly duplicate billable work.
        throw Error('Gemini model '+selected+' request failed or timed out. Check connectivity before retrying.');
      }
      if(response.ok)break;
      const status=response.status;
      const info=await failure(response);
      if(status===404&&selected==='gemini-2.5-flash'&&!migrations.has(model)){
        const catalog=await send(endpoint+'?pageSize=100',{headers,signal:AbortSignal.timeout(15000),redirect:'error'});
        if(catalog.ok){
          const data=await catalog.json() as {models?:{name:string;supportedGenerationMethods?:string[]}[]};
          const replacement=['gemini-3.1-flash-lite','gemini-2.5-flash-lite'].find(id=>data.models?.some(e=>e.name==='models/'+id&&e.supportedGenerationMethods?.includes('generateContent')));
          if(replacement){migrations.set(model,replacement);selected=replacement;attempt--;continue;}
        }
      }
      const error='Gemini model '+selected+' returned HTTP '+status+(info.message?' — '+info.message:'');
      if(status===429){
        // Do not try a different model to evade a quota. Honor the provider's cooldown, or pause.
        const delay=info.delay||60000;
        cooldowns.set(selected,Date.now()+delay);
        throw Error(error+'; retry after '+new Date(Date.now()+delay).toISOString());
      }
      if(![500,502,503,504].includes(status))throw Error(error);
      if(info.delay>30000){cooldowns.set(selected,Date.now()+info.delay);throw Error(error+'; retry after '+new Date(Date.now()+info.delay).toISOString());}
      if(attempt===delays.length){
        if(!fallbackUsed&&options.fallback&&options.fallback!==selected&&/^gemini-[a-z0-9][a-z0-9.-]*$/.test(options.fallback)){
          fallbackUsed=true;selected=options.fallback;options.onRetry?.('Switching to explicitly configured Gemini fallback '+selected);
          response=await generate(selected);
          if(response.ok)break;
          const fallbackError=await failure(response);
          if(response.status===429)cooldowns.set(selected,Date.now()+(fallbackError.delay||60000));
          throw Error('Gemini fallback '+selected+' returned HTTP '+response.status+' — '+fallbackError.message);
        }
        throw Error(error+'; automatic retries exhausted');
      }
      const delay=Math.max(delays[attempt],info.delay);
      options.onRetry?.(error+'; retry '+(attempt+1)+' in '+delay/1000+'s');
      await wait(delay);
    }
    if(!response?.ok)throw Error('Gemini request ended without a successful response.');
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
