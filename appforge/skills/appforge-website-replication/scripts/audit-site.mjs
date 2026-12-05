#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const target = process.argv[2];
const output = resolve(process.argv[3] || './website-study');

if (!target) {
  process.stderr.write('Usage: node scripts/audit-site.mjs https://example.com ./website-study\n');
  process.exit(2);
}

let url;
try {
  url = new URL(target);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Only public HTTP(S) URLs without embedded credentials are supported.');
} catch (error) {
  process.stderr.write(String(error instanceof Error ? error.message : error) + '\n');
  process.exit(2);
}

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  process.stderr.write('Playwright is not installed. Ask the user before installing dependencies or browser binaries.\n');
  process.exit(2);
}

const safeTarget = new URL(url.href);
safeTarget.search = '';
safeTarget.hash = '';
const widths = [1440, 768, 390];
const records = [];
await mkdir(output, { recursive: true });

const browser = await chromium.launch({ headless: true });
try {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];
    page.on('console', message => {
      if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 500));
    });
    page.on('pageerror', error => pageErrors.push(String(error).slice(0, 500)));
    page.on('requestfailed', request => failedRequests.push({
      url: (() => { try { const u = new URL(request.url()); return u.origin + u.pathname; } catch { return ''; } })(),
      error: String(request.failure()?.errorText || 'Request failed').slice(0, 200)
    }));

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
        name: (element.getAttribute('aria-label') || element.innerText || element.getAttribute('alt') || '').trim().replace(/\\s+/g, ' ').slice(0, 160),
        box: box(element),
        style: styleRecord(element),
        type: element.getAttribute('type') || ''
      }));
      const headings = [...document.querySelectorAll('h1,h2,h3,h4')].filter(visible).slice(0, 80).map(element => ({
        level: Number(element.tagName.slice(1)),
        text: (element.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 180)
      }));
      const links = [...document.querySelectorAll('a[href]')].filter(visible).slice(0, 100).map(element => ({
        text: (element.innerText || element.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 120),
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

    const screenshot = resolve(output, 'viewport-' + width + '.png');
    await page.screenshot({ path: screenshot, fullPage: true, animations: 'disabled' }).catch(error => {
      navigationError = (navigationError ? navigationError + '; ' : '') + 'Screenshot failed: ' + String(error).slice(0, 300);
    });
    records.push({
      url: safeTarget.origin + safeTarget.pathname,
      viewportWidth: width,
      httpStatus: response?.status() ?? null,
      finalUrl: (() => { try { const u = new URL(page.url()); return u.origin + u.pathname; } catch { return ''; } })(),
      navigationError,
      screenshot: 'viewport-' + width + '.png',
      observation,
      consoleErrors: consoleErrors.slice(0, 30),
      pageErrors: pageErrors.slice(0, 30),
      failedRequests: failedRequests.slice(0, 40)
    });
    await page.close();
  }
} finally {
  await browser.close();
}

const report = {
  schema: 'appforge-website-audit-v1',
  capturedAt: new Date().toISOString(),
  target: safeTarget.origin + safeTarget.pathname,
  mode: 'read-only visitor observation; no forms submitted; no credentials collected',
  viewports: records
};
await writeFile(resolve(output, 'study.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
process.stdout.write('Saved read-only website audit to ' + output + '\n');
