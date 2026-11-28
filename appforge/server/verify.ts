import { createHash } from 'node:crypto';
import type { ApplicationVerification, Mission } from '../src/contracts.ts';

export type VerifyApplication = (mission: Mission, html: string) => Promise<ApplicationVerification>;

export function artifactDigest(html: string): string {
  return createHash('sha256').update(html).digest('hex');
}

export function remoteVerifier(endpoint: string, token: string, suite: string, send: typeof fetch = fetch): VerifyApplication {
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) {
    throw new Error('The configured verifier must use an HTTPS URL without credentials.');
  }
  return async (mission, html) => {
    const digest = artifactDigest(html);
    let response: Response;
    try {
      response = await send(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(75_000),
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ digest, suite, html, application: mission.application,
          objectives: mission.objectives, repository: mission.repository }),
      });
    } catch {
      throw new Error('The acceptance verifier could not be reached or timed out.');
    }
    if (!response.ok) throw new Error(`Acceptance verifier returned HTTP ${response.status}.`);
    const result = await response.json() as Partial<ApplicationVerification>;
    if (result?.digest !== digest || result.suite !== suite || !Array.isArray(result.checks) ||
        result.checks.length < 1 || result.checks.length > 100 ||
        result.checks.some(check => !check || typeof check.name !== 'string' || !check.name.trim() ||
          check.name.length > 200 || typeof check.passed !== 'boolean')) {
      throw new Error('The verifier did not return matching acceptance evidence.');
    }
    return { digest, suite, checks: result.checks.map(({ name, passed }) => ({ name, passed })) };
  };
}
