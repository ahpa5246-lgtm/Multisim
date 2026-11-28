import type { Mission, RepositoryResearch } from '../src/contracts.ts';

export type DiscoverRepositories = (mission: Mission) => Promise<RepositoryResearch>;

type SearchItem = {
  full_name: string;
  default_branch: string;
  description: string | null;
  pushed_at: string;
  archived: boolean;
  stargazers_count: number;
  license: { spdx_id: string } | null;
};

export function githubDiscovery(send: typeof fetch = fetch): DiscoverRepositories {
  return async mission => {
    const words = mission.application.match(/[\p{L}\p{N}]+/gu)?.slice(0, 5) ?? [];
    const query = words.join(' ');
    if (!query) return { query, candidates: [] };
    const signal = AbortSignal.timeout(12_000);
    const request = (path: string, accept = 'application/vnd.github+json') =>
      send(`https://api.github.com${path}`, { headers: { Accept: accept }, signal, redirect: 'error' });
    const search = async (term: string) => {
      const params = new URLSearchParams({ q: `${term} in:name,description,readme archived:false fork:false`, per_page: '12' });
      const response = await request(`/search/repositories?${params}`);
      if (!response.ok) throw new Error(`GitHub discovery returned HTTP ${response.status}.`);
      const { items } = await response.json() as { items: SearchItem[] };
      return items.filter(item => !item.archived && /^[\w.-]+\/[\w.-]+$/.test(item.full_name) &&
        item.license?.spdx_id && !['NOASSERTION', 'NONE'].includes(item.license.spdx_id)).slice(0, 4);
    };
    let candidates = await search(query);
    const executedQuery = !candidates.length && words.length > 1 ? words[0] : query;
    if (executedQuery !== query) candidates = await search(executedQuery);
    return { query: executedQuery, candidates: await Promise.all(candidates.map(async item => {
      let documentation: string | undefined;
      try {
        const readme = await request(`/repos/${item.full_name}/readme`, 'application/vnd.github.raw+json');
        if (readme.ok) documentation = (await readme.text()).slice(0, 2400);
      } catch { /* Metadata remains useful when documentation is unavailable. */ }
      return {
        name: item.full_name, url: `https://github.com/${item.full_name}`,
        reportedLicense: item.license!.spdx_id, description: (item.description ?? '').slice(0, 350),
        branch: item.default_branch, pushedAt: item.pushed_at, stars: item.stargazers_count, documentation,
      };
    })) };
  };
}
