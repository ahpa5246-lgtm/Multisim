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
    const componentQueries = [...mission.objectives.matchAll(/^\s*(?:[-*]\s*)?component:\s*([^\r\n]+)$/gim)]
      .map(match => (match[1].match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 6).join(' '))
      .filter(Boolean);
    const terms = [...new Set(componentQueries)].slice(0, 4);
    if (!terms.length) terms.push(query);
    const results = await Promise.allSettled(terms.map(search));
    const successful = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
    if (!successful.length) throw new Error('GitHub component search was unavailable.');
    const executedTerms = [...terms];
    if (!componentQueries.length && !successful.some(items => items.length) && words.length > 1) {
      successful.push(await search(words[0]));
      executedTerms.push(words[0]);
    }
    // Keep one or more results per capability before filling remaining slots.
    const ordered = successful.flatMap(items => items.slice(0, 1))
      .concat(successful.flatMap(items => items.slice(1)));
    const unique = ordered.filter((item, index) => ordered.findIndex(other => other.full_name === item.full_name) === index);
    return {
      query: executedTerms.join(' · '),
      issue: results.some(result => result.status === 'rejected') ? 'Some capability queries failed.' : undefined,
      candidates: await Promise.all(unique.slice(0, 4).map(async item => {
        let documentation: string | undefined;
        let revision: string | undefined;
        let rootEntries: string[] | undefined;
        try {
          const commit = await request(`/repos/${item.full_name}/commits/${encodeURIComponent(item.default_branch)}`);
          if (commit.ok) {
            const { sha } = await commit.json() as { sha?: string };
            if (sha && /^[a-f0-9]{40}$/i.test(sha)) revision = sha;
          }
          const ref = revision ? `?ref=${revision}` : '';
          const [readme, root] = await Promise.allSettled([
            request(`/repos/${item.full_name}/readme${ref}`, 'application/vnd.github.raw+json'),
            ...(revision ? [request(`/repos/${item.full_name}/contents${ref}`)] : []),
          ]);
          if (readme?.status === 'fulfilled' && readme.value.ok) documentation = (await readme.value.text()).slice(0, 2400);
          if (root?.status === 'fulfilled' && root.value.ok) {
            const entries = await root.value.json() as { name: string }[];
            rootEntries = entries.slice(0, 20).map(entry => entry.name.slice(0, 120));
          }
        } catch { /* Retain the candidate even when evidence retrieval is incomplete. */ }
        return {
          name: item.full_name, url: `https://github.com/${item.full_name}`,
          reportedLicense: item.license!.spdx_id, description: (item.description ?? '').slice(0, 350),
          branch: item.default_branch, pushedAt: item.pushed_at, stars: item.stargazers_count,
          documentation, revision, rootEntries,
        };
      })),
    };
  };
}
