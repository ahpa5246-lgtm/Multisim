import type { Mission, TargetReferences } from '../src/contracts.ts';
import type { ReferenceImageInput } from './provider.ts';

export type DiscoverTarget = (mission: Mission) => Promise<{
  references: TargetReferences;
  visual?: ReferenceImageInput;
}>;

const maxSearchBytes = 192 * 1024;
const maxImageBytes = 384 * 1024;
const imageTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);

async function readBounded(response: Response, limit: number): Promise<Buffer> {
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel();
    throw new Error('Reference response unavailable or too large.');
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks, size);
      size += value.byteLength;
      if (size > limit) throw new Error('Reference response is too large.');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function plain(value: string, limit: number): string {
  return value.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
    .replace(/<[^<>]*>/g, ' ')
    .replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, entity: string) =>
      ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" })[entity] ?? '')
    .replace(/\s+/g, ' ').trim().slice(0, limit);
}

function httpsLink(value: string | undefined, host?: string): string | undefined {
  if (!value || value.length > 1800) return;
  const url = URL.parse(value);
  if (url?.protocol === 'https:' && !url.username && !url.password && !url.port &&
      (!host || url.hostname === host)) return url.href;
}

async function webSources(query: string, request: (url: URL) => Promise<Response>) {
  const url = new URL('https://www.bing.com/search');
  url.search = new URLSearchParams({ q: query, format: 'rss' }).toString();
  const xml = (await readBounded(await request(url), maxSearchBytes)).toString('utf8');
  if (!/<rss\b/i.test(xml)) throw new Error('Unexpected web search response.');
  return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].slice(0, 10).flatMap(([, item]) => {
    const field = (tag: string) => item.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i'))?.[1] ?? '';
    const url = httpsLink(plain(field('link'), 1801));
    const title = plain(field('title'), 200);
    return url && title ? [{ url, title, excerpt: plain(field('description'), 550) }] : [];
  });
}

type CommonsPage = {
  title: string;
  index?: number;
  imageinfo?: { mime?: string; url?: string; thumburl?: string; descriptionurl?: string;
    extmetadata?: { LicenseShortName?: { value?: string } } }[];
};

async function visualSources(query: string, request: (url: URL) => Promise<Response>) {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query', generator: 'search', gsrsearch: query,
    gsrnamespace: '6', gsrlimit: '8', prop: 'imageinfo', iiurlwidth: '320',
    iiprop: 'url|mime|extmetadata', iiextmetadatafilter: 'LicenseShortName',
    format: 'json', formatversion: '2',
  }).toString();
  const response = await readBounded(await request(url), maxSearchBytes);
  const data = JSON.parse(response.toString('utf8')) as { error?: unknown; query?: { pages?: CommonsPage[] } };
  if (data.error) throw new Error('Commons rejected the search.');
  return (data.query?.pages ?? []).sort((left, right) => (left.index ?? 99) - (right.index ?? 99)).flatMap(page => {
    const file = page.imageinfo?.[0];
    if (!file?.mime || !imageTypes.has(file.mime)) return [];
    const url = httpsLink(file.descriptionurl, 'commons.wikimedia.org');
    const imageUrl = httpsLink(file.thumburl ?? file.url, 'upload.wikimedia.org');
    return url && imageUrl ? [{
      title: plain(page.title.replace(/^File:/, ''), 200), url, imageUrl,
      license: plain(file.extmetadata?.LicenseShortName?.value ?? '', 100) || undefined,
    }] : [];
  }).slice(0, 4);
}

function matchesImageType(bytes: Buffer, mime: string): boolean {
  if (mime === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  if (mime === 'image/jpeg') return bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'));
  return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
}

export function publicReferenceDiscovery(send: typeof fetch = fetch): DiscoverTarget {
  return async mission => {
    const target = (mission.application.match(/[\p{L}\p{N}.+-]+/gu) ?? []).join(' ').slice(0, 140);
    const webQueries = [`${target} official documentation product features`,
      `"${target}" desktop interface user guide editor workspace`];
    const imageQuery = `${target} screenshot`;
    const signal = AbortSignal.timeout(12_000);
    const request = (url: URL) => send(url, { signal, redirect: 'error',
      headers: { 'User-Agent': 'AppForgeGuild/0.1 (public source research)' } });
    const [web, commons] = await Promise.all([
      Promise.allSettled(webQueries.map(query => webSources(query, request))),
      Promise.allSettled([visualSources(imageQuery, request)]),
    ]);
    const lists = web.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
    const found = Array.from({ length: 10 }, (_, index) =>
      lists.flatMap(list => list[index] ? [list[index]] : [])).flat();
    const sources = found.filter((source, index) => found.findIndex(other => other.url === source.url) === index).slice(0, 6);
    const images = commons.flatMap(result => result.status === 'fulfilled' ? result.value : []);
    let visual: ReferenceImageInput | undefined;
    if (images.length) {
      try {
        const response = await request(new URL(images[0].imageUrl));
        const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
        const bytes = await readBounded(response, maxImageBytes);
        if (mime && imageTypes.has(mime) && matchesImageType(bytes, mime)) {
          visual = { mime, base64: bytes.toString('base64') };
        }
      } catch { /* Keep the source link even if the visual input is unavailable. */ }
    }
    return {
      references: {
        queries: [...webQueries, imageQuery], sources, images,
        visualSource: visual ? images[0].url : undefined,
        issues: [
          ...(web.some(result => result.status === 'rejected') ? ['Some web queries could not be completed.'] : []),
          ...(commons.some(result => result.status === 'rejected') ? ['Wikimedia image search could not be completed.'] : []),
        ],
      },
      visual,
    };
  };
}
