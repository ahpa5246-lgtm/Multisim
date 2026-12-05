#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const target = process.argv[2];
const output = resolve(process.argv[3] || './website-study');
const flags = process.argv.slice(4);
const requestedOrigins = flags.filter(value => value.startsWith('--allow-origin=')).map(value => value.slice('--allow-origin='.length));

if (!target) {
  process.stderr.write('Usage: node scripts/audit-site.mjs https://example.com ./website-study [--allow-origin=https://cdn.example.com]\n');
  process.exit(2);
}

function parsePublicHttps(value, label) {
  let url;
  try { url = new URL(value); }
  catch { throw new Error(label + ' must be a valid HTTPS URL.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      url.hash || !url.hostname.includes('.') || isIP(url.hostname.replace(/[\[\]]/g, '')) ||
      url.hostname.endsWith('.local') || url.hostname.endsWith('.localhost')) {
    throw new Error(label + ' must be a public HTTPS hostname without credentials or a custom port.');
  }
  return url;
}

function publicIPv4(ip) {
  if (isIP(ip) !== 4) return false;
  const [a,b,c] = ip.split('.').map(Number);
  return !(a===0 || a===10 || a===127 || a>=224 ||
    (a===100 && b>=64 && b<=127) || (a===169 && b===254) ||
    (a===172 && b>=16 && b<=31) ||
    (a===192 && (b===0 || b===2 || b===168)) ||
    (a===198 && (b===18 || b===19 || (b===51 && c===100))) ||
    (a===203 && b===0 && c===113));
}

async function pinPublicHost(hostname) {
  const records = await lookup(hostname, { all: true, family: 4 });
  if (!records.length || records.some(record => !publicIPv4(record.address))) {
    throw new Error('Host does not resolve exclusively to permitted public IPv4 addresses: ' + hostname);
  }
  return records[0].address;
}

const url = parsePublicHttps(target, 'Target');
const extra = requestedOrigins.map(value => {
  const origin = parsePublicHttps(value, 'Allowed asset origin');
  if (origin.pathname !== '/' || origin.search) throw new Error('Allowed asset origins must be origins only, such as https://cdn.example.com.');
  return origin;
});
if (extra.length > 8 || requestedOrigins.some(value => !value.trim())) {
  throw new Error('Provide at most eight non-empty allowed asset origins.');
}
const origins = [...new Map([url, ...extra].map(item => [item.origin, item])).values()];
const pins = await Promise.all(origins.map(async item => ({ hostname: item.hostname, address: await pinPublicHost(item.hostname) })));
const rules = [...new Map(pins.map(item => [item.hostname, item.address])).entries()]
  .map(([hostname, address]) => 'MAP ' + hostname + ' ' + address);
const resolverRule = '--host-resolver-rules=' + [...rules, 'MAP * ~NOTFOUND', 'EXCLUDE localhost'].join(', ');

let chromiumModule;
try { chromiumModule = (await import('playwright')).chromium; }
catch {
  process.stderr.write('Playwright is not installed. Ask the user before installing dependencies or browser binaries.\\n');
  process.exit(2);
}

const widths = [1440, 768, 390];
const records = [];
await mkdir(output, { recursive: true });

const browser = await chromiumModule.launch({
  headless: true,
  args: ['--disable-background-networking', '--disable-quic', '--no-proxy-server', resolverRule]
});
try {
  for (const width of widths) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      deviceScaleFactor: 1,
      serviceWorkers: 'block',
      acceptDownloads: false,
      ignoreHTTPSErrors: false
    });
    await context.addInitScript(() => { window.open = () => null; });
    const blockedOrigins = new Set();
    await context.route('**/*', async route => {
      const request = route.request();
      let requestUrl;
      try { requestUrl = new URL(request.url()); }
      catch { return route.abort(); }
      if (!['GET', 'HEAD'].includes(request.method()) || !origins.some(item => item.origin === requestUrl.origin) ||
          (request.isNavigationRequest() && requestUrl.origin !== url.origin)) {
        blockedOrigins.add(requestUrl.origin + ' ' + request.method());
        return route.abort();
      }
      return route.continue();
    });
    await context.routeWebSocket('**/*', socket => socket.close());

    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];
    page.on('console', message => {
      if (message.type() === 'error' && consoleErrors.length < 30) consoleErrors.push(message.text().slice(0, 500));
    });
    page.on('pageerror', error => {
      if (pageErrors.length < 30) pageErrors.push(String(error).slice(0, 500));
    });
    page.on('requestfailed', request => {
      if (failedRequests.length < 40) {
        failedRequests.push({
          url: (() => { try { const u = new URL(request.url()); return u.origin + u.pathname; } catch { return ''; } })(),
          error: String(request.failure()?.errorText || 'Request failed').slice(0, 200)
        });
      }
    });

    let response = null;
    let navigationError = null;
    try {
      response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    } catch (error) {
      navigationError = String(error instanceof Error ? error.message : error).slice(0, 600);
    }

    const observation = await page.evaluate(() => {
      const visible = element => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
      };
      const box = element => {
        const rect = element.getBoundingClientRect();
        return {
          x: Math.round(rect.x), y: Math.round(rect.y),
          width: Math.round(rect.width), height: Math.round(rect.height)
        };
      };
      const safeLink = value => {
        try {
          const parsed = new URL(value, location.href);
          if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) return '';
          return parsed.origin + parsed.pathname;
        } catch { return ''; }
      };
      const styleRecord = element => {
        const style = getComputedStyle(element);
        return {
          fontFamily: style.fontFamily,
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          lineHeight: style.lineHeight,
          color: style.color,
          backgroundColor: style.backgroundColor,
          borderColor: style.borderColor,
          borderRadius: style.borderRadius,
          boxShadow: style.boxShadow,
          padding: style.padding,
          margin: style.margin,
          display: style.display,
          gap: style.gap
        };
      };
      const selectors = 'header,nav,main,footer,section,article,h1,h2,h3,button,a,input,select,textarea,img';
      const outline = [...document.querySelectorAll(selectors)].filter(visible).slice(0, 180).map(element => ({
        tag: element.tagName.toLowerCase(),
        role: element.getAttribute('role') || '',
        name: (element.getAttribute('aria-label') || element.innerText || element.getAttribute('alt') || '').trim().replace(/\s+/g, ' ').slice(0, 160),
        box: box(element),
        style: styleRecord(element),
        type: element.getAttribute('type') || ''
      }));
      const headings = [...document.querySelectorAll('h1,h2,h3,h4')].filter(visible).slice(0, 80).map(element => ({
        level: Number(element.tagName.slice(1)),
        text: (element.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 180)
      }));
      const links = [...document.querySelectorAll('a[href]')].filter(visible).slice(0, 100).map(element => ({
        text: (element.innerText || element.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 120),
        href: safeLink(element.href)
      })).filter(link => link.href);
      const forms = [...document.querySelectorAll('form')].filter(visible).slice(0, 20).map(form => ({
        method: (form.method || 'get').toUpperCase(),
        action: safeLink(form.action),
        fields: [...form.querySelectorAll('input,select,textarea,button')].slice(0, 30).map(field => ({
          tag: field.tagName.toLowerCase(),
          type: field.getAttribute('type') || '',
          label: (field.labels ? [...field.labels].map(label => label.innerText).join(' ') : '') || field.getAttribute('aria-label') || '',
          required: Boolean(field.required),
          disabled: Boolean(field.disabled)
        }))
      }));
      const images = [...document.querySelectorAll('img')].filter(visible).slice(0, 100).map(image => ({
        alt: image.getAttribute('alt') || '',
        hasAlt: image.hasAttribute('alt'),
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
        box: box(image)
      }));
      const sampleElements = ['body','main','header','h1','h2','button','a'].map(selector => {
        const element = document.querySelector(selector);
        return element && visible(element) ? { selector, style: styleRecord(element), box: box(element) } : null;
      }).filter(Boolean);
      return {
        title: document.title,
        language: document.documentElement.lang || '',
        viewport: { width: innerWidth, height: innerHeight },
        document: {
          width: document.documentElement.scrollWidth,
          height: document.documentElement.scrollHeight,
          horizontalOverflow: document.documentElement.scrollWidth > innerWidth
        },
        headings,
        links,
        forms,
        images,
        outline,
        sampleElements,
        accessibility: {
          imagesWithoutAlt: images.filter(image => !image.hasAlt).length,
          unnamedButtons: [...document.querySelectorAll('button')].filter(visible).filter(element => !(element.innerText || element.getAttribute('aria-label') || element.getAttribute('title') || '').trim()).length,
          unnamedInputs: [...document.querySelectorAll('input,select,textarea')].filter(visible).filter(element => !(element.labels?.length || element.getAttribute('aria-label') || element.getAttribute('aria-labelledby'))).length
        }
      };
    });

    const firstFold = resolve(output, 'first-fold-' + width + '.png');
    const fullPage = resolve(output, 'full-page-' + width + '.png');
    await page.screenshot({ path: firstFold, animations: 'disabled' }).catch(error => {
      navigationError = (navigationError ? navigationError + '; ' : '') + 'First-fold screenshot failed: ' + String(error).slice(0, 300);
    });
    let fullPageStatus = 'captured';
    if (observation.document.height > 16000) fullPageStatus = 'omitted: page exceeds 16000 CSS pixels';
    else await page.screenshot({ path: fullPage, fullPage: true, animations: 'disabled' }).catch(error => {
      fullPageStatus = 'failed: ' + String(error).slice(0, 300);
    });
    records.push({
      url: url.origin + url.pathname,
      viewportWidth: width,
      httpStatus: response?.status() ?? null,
      finalUrl: (() => { try { const u = new URL(page.url()); return u.origin + u.pathname; } catch { return ''; } })(),
      navigationError,
      screenshots: { firstFold: 'first-fold-' + width + '.png', fullPage: fullPageStatus === 'captured' ? 'full-page-' + width + '.png' : fullPageStatus },
      allowedOrigins: origins.map(item => item.origin),
      blockedOrigins: [...blockedOrigins].slice(0, 40),
      observation,
      consoleErrors: consoleErrors.slice(0, 30),
      pageErrors: pageErrors.slice(0, 30),
      failedRequests: failedRequests.slice(0, 40)
    });
    await context.close();
  }
} finally {
  await browser.close();
}

const report = {
  schema: 'appforge-website-audit-v1',
  capturedAt: new Date().toISOString(),
  target: url.origin + url.pathname,
  mode: 'read-only public visitor observation; only GET/HEAD; no forms submitted; no credentials collected',
  limitations: [
    'Cross-origin resources are blocked unless the user explicitly allows their HTTPS origin.',
    'Only approved origins load; the browser pins each hostname to a validated public IPv4 address.',
    'The first 900 CSS pixels are represented by the measured viewport; full-page screenshots are also saved.',
    'Dynamic content and browser environment differences can affect captures.'
  ],
  viewports: records
};
await writeFile(resolve(output, 'study.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
process.stdout.write('Saved read-only website audit to ' + output + '\n');
