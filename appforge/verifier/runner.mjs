import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { compareNumericCsv, validateSuite } from './suite.mjs';

const chunks = await Array.fromAsync(process.stdin);
const { html, suite } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
validateSuite(suite);
const digest = createHash('sha256').update(html).digest('hex');
const checks = [];
const browser = await chromium.launch();
try {
  for (const entry of suite.cases) {
    const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block' });
    let passed = false;
    try {
      const page = await context.newPage();
      const entryUrl = 'http://appforge.invalid/';
      await context.route('**/*', route => route.request().url() === entryUrl && route.request().isNavigationRequest()
        ? route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })
        : route.abort());
      let pageError = false;
      page.on('pageerror', () => { pageError = true; });
      page.setDefaultTimeout(2000);
      await page.goto(entryUrl, { timeout: 4000 });
      for (const step of entry.steps) {
        const element = page.locator(step.selector);
        switch (step.action) {
          case 'fill': await element.fill(step.value); break;
          case 'click': await element.click(); break;
          case 'text':
            if (!(await element.innerText()).includes(step.includes)) throw new Error('Text differs from reference.');
            break;
          case 'disabled':
            if (!await element.isDisabled()) throw new Error('Control is enabled.');
            break;
          case 'numeric-csv': {
            const [download] = await Promise.all([page.waitForEvent('download'), element.click()]);
            const csv = await download.createReadStream();
            const chunks = [];
            let size = 0;
            for await (const chunk of csv) {
              size += chunk.length;
              if (size > 256 * 1024) throw new Error('CSV exceeds the download limit.');
              chunks.push(chunk);
            }
            if (!compareNumericCsv(Buffer.concat(chunks).toString('utf8'), step)) throw new Error('CSV differs from reference.');
            break;
          }
        }
      }
      passed = !pageError;
    } catch { /* A timeout or failed assertion is a failed check. */ }
    finally { await context.close(); }
    checks.push({ name: entry.name, passed });
  }
} finally { await browser.close(); }

process.stdout.write(JSON.stringify({ digest, suite: suite.id, checks }));
