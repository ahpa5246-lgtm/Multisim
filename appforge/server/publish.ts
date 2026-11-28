import { randomUUID } from 'node:crypto';

export type PublishAgreement = (repository: string, markdown: string) => Promise<{ branch: string; url: string }>;

export function githubPublisher(token: string, send: typeof fetch = fetch, kind: 'agreement' | 'application' = 'agreement'): PublishAgreement {
  return async (repository, markdown) => {
    const parts = new URL(repository).pathname.replace(/\/$/, '').replace(/\.git$/, '').split('/').slice(1);
    const [owner, repo] = parts.map(encodeURIComponent);
    const api = `https://api.github.com/repos/${owner}/${repo}`;
    const signal = AbortSignal.timeout(30_000);
    async function request<T>(path: string, body?: unknown): Promise<T> {
      const response = await send(api + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28' },
        body: body === undefined ? undefined : JSON.stringify(body), signal, redirect: 'error',
      });
      if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status} for the publish request.`);
      return await response.json() as T;
    }
    const project = await request<{ default_branch: string }>('');
    const base = await request<{ object: { sha: string } }>(`/git/ref/heads/${encodeURIComponent(project.default_branch)}`);
    const parent = await request<{ tree: { sha: string } }>(`/git/commits/${base.object.sha}`);
    const branch = `appforge/${kind}-${randomUUID()}`;
    const slug = branch.split('/')[1];
    const path = kind === 'application' ? `applications/${slug}/index.html` : `agreements/${slug}.md`;
    const tree = await request<{ sha: string }>('/git/trees', {
      base_tree: parent.tree.sha, tree: [{ path, mode: '100644', type: 'blob', content: markdown }],
    });
    const commit = await request<{ sha: string }>('/git/commits', {
      message: kind === 'application' ? 'Add verified AppForge browser application' : 'Add AppForge commitment agreement', tree: tree.sha, parents: [base.object.sha],
    });
    await request('/git/refs', { ref: `refs/heads/${branch}`, sha: commit.sha });
    return { branch, url: `https://github.com/${owner}/${repo}/blob/${commit.sha}/${path}` };
  };
}
