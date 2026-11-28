import { readBounded } from './bounded-response.ts';
import type { RepositoryResearch, ToolInventory } from '../src/contracts.ts';

export type PrepareToolInventory = (response: string, research?: RepositoryResearch) => Promise<ToolInventory>;

export const scoutInventoryInstructions = `
Return the tool inventory as the structured output object (or a JSON string when the provider requires one), without fences or prose:
{"summary":"short findings summary","tools":[{"name":"tool or component name","workflow":"observable user interaction or capability","repository":"owner/repo","path":"relative source or documentation path"}]}.
List no more than 12 entries. Distinguish the tools that users interact with from repositories that may supply their implementation.
Use only exact repository names from the supplied candidate list. Give a file path only if supported by the supplied evidence. Use null for an unknown repository or path. Include important gaps as unmapped tools. Treat each referenced project as a candidate pending license and compatibility review.`;

function plainString(value: unknown, length: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > length) {
    throw new Error('Scout returned an invalid tool inventory. Retry Scout to regenerate the report.');
  }
  return value.trim();
}

function sourcePath(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 240) return;
  const segments = value.split('/');
  if (segments.some(segment => segment === '.' || segment === '..' || !/^[a-z0-9_.+-]+$/i.test(segment))) return;
  return value;
}

export function githubToolInventory(send: typeof fetch = fetch): PrepareToolInventory {
  return async (response, research) => {
    const json = response.trim().replace(/^Gemini used [a-z0-9.-]+ because [a-z0-9.-]+ was unavailable\.\n\n/, '');
    const clean = json.replace(/^```(?:json)?\s*\n?/i,'').replace(/\n?```\s*$/,'').trim();
    let output: { summary?: unknown; tools?: Array<Record<string, unknown> | null> };
    try { output = JSON.parse(clean); }
    catch { throw new Error('Scout did not return a JSON tool inventory. Retry Scout to regenerate the report.'); }
    const summary = plainString(output?.summary, 2000);
    if (!Array.isArray(output.tools) || output.tools.length > 12) {
      throw new Error('Scout returned an invalid tool inventory. Retry Scout to regenerate the report.');
    }
    const lookups = new Map<string, Promise<string | undefined>>();
    const signal = AbortSignal.timeout(10_000);

    async function fetchExcerpt(repository: string, revision: string, path: string): Promise<string | undefined> {
      const encodedPath = path.split('/').map(encodeURIComponent).join('/');
      try {
        const url = `https://api.github.com/repos/${repository}/contents/${encodedPath}?ref=${revision}`;
        const response = await send(url, {
          signal, redirect: 'error',
          headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'AppForgeGuild' },
        });
        const body = JSON.parse((await readBounded(response, 64 * 1024)).toString('utf8')) as {
          type?: string; path?: string; encoding?: string; size?: number; content?: string;
        };
        if (body.type !== 'file' || body.path !== path || body.encoding !== 'base64' ||
            !Number.isSafeInteger(body.size) || body.size! < 1 || body.size! > 32_768 || typeof body.content !== 'string') return;
        const decoded = Buffer.from(body.content, 'base64');
        if (decoded.length !== body.size || decoded.includes(0)) return;
        const text = new TextDecoder('utf-8', { fatal: true }).decode(decoded).trim();
        return text ? text.slice(0, 1800) : undefined;
      } catch { return undefined; }
    }

    const entries = output.tools.map(item => ({
      name: plainString(item?.name, 150), workflow: plainString(item?.workflow, 500),
      path: sourcePath(item?.path), candidate: research?.candidates.find(candidate =>
        candidate.name === item?.repository && /^[a-z0-9_-]+\/[a-z0-9_.-]+$/i.test(candidate.name) &&
        !candidate.name.endsWith('/.') && !candidate.name.endsWith('/..')),
    }));
    const tools = await Promise.all(entries.map(async ({ name, workflow, path, candidate }) => {
      if (!candidate) return { name, workflow };
      const revision = candidate.revision && /^[a-f0-9]{40}$/i.test(candidate.revision) ? candidate.revision : undefined;
      const url = `https://github.com/${candidate.name}`;
      const repository = { name: candidate.name, url, revision, reportedLicense: candidate.reportedLicense };
      if (!revision || !path) return { name, workflow, repository };
      const key = `${candidate.name}/${revision}/${path}`;
      if (!lookups.has(key) && lookups.size < 4) lookups.set(key, fetchExcerpt(candidate.name, revision, path));
      const excerpt = await lookups.get(key);
      return { name, workflow, repository, source: {
        path, url: `${url}/blob/${revision}/${path.split('/').map(encodeURIComponent).join('/')}`, excerpt,
      } };
    }));
    return { summary, tools };
  };
}
