import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * TASK-8.8: English-only product and static privacy gate, on the real build.
 * Every page a guest can reach shows English text only, every control has an
 * English name, normal play requests nothing but this site's own files, and
 * text from an imported file is shown as plain text.
 */

// Letters outside basic Latin would mean copy in another language.
const FOREIGN_LETTER = /[^\t\n\r\u0020-\u007e\u00b7\u00d7\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u2190-\u21ff\u2212\u2713\u25b2\u25bc]/u;

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
}

test('the build ships English file names and no copy in another script (8.8.1)', () => {
  const dist = join(process.cwd(), 'dist');
  const names = files(dist).map((f) => relative(dist, f).replace(/\\/g, '/'));
  expect(names.length).toBeGreaterThan(4);
  expect(names.filter((n) => !/^[a-z0-9][a-z0-9._/-]*$/i.test(n))).toEqual([]);
  for (const f of files(dist).filter((n) => !n.endsWith('.map'))) {
    // Literal characters only: escaped ranges in a library's regular expressions are not copy.
    const text = readFileSync(f, 'utf8');
    const foreign = [...text].filter((ch) => FOREIGN_LETTER.test(ch));
    expect(foreign, relative(dist, f)).toEqual([]);
  }
});

const ROUTES = ['#/', '#/play', '#/learn', '#/scenarios', '#/exams', '#/daily', '#/stats', '#/settings', '#/exams/E1', '#/learn/L1-basics', '#/not-a-route'];
const LESSONS = Array.from({ length: 24 }, (_, i) => `#/learn/L${String(i + 1).padStart(2, '0')}`);

/** Visible text and every accessible name on the page, with each control that has no name. */
async function copyOf(page: Page): Promise<{ text: string; unnamed: string[] }> {
  return page.evaluate(() => {
    const nameOf = (el: Element): string => {
      const labelledBy = el.getAttribute('aria-labelledby');
      if (labelledBy) return labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim();
      const aria = el.getAttribute('aria-label');
      if (aria) return aria.trim();
      if (el.id) {
        const label = document.querySelector(`label[for="${el.id}"]`);
        if (label) return (label.textContent ?? '').trim();
      }
      const wrapping = el.closest('label');
      if (wrapping) return (wrapping.textContent ?? '').trim();
      // innerText is empty for a control inside a closed disclosure; its text still names it.
      return ((el as HTMLElement).innerText || el.textContent || '').trim() || (el.getAttribute('title') ?? '').trim();
    };
    const controls = [...document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [role="slider"], [role="tab"]')];
    const attrs = [...document.querySelectorAll('[aria-label], [title], [alt], [placeholder], [aria-valuetext]')].flatMap((el) =>
      ['aria-label', 'title', 'alt', 'placeholder', 'aria-valuetext'].map((a) => el.getAttribute(a) ?? ''),
    );
    return {
      text: [document.title, document.body.innerText, ...attrs, ...controls.map(nameOf)].join('\n'),
      unnamed: controls.filter((el) => nameOf(el) === '').map((el) => el.outerHTML.slice(0, 80)),
    };
  });
}

test('every page a guest can reach is English, and every control has an English name (8.8.4)', async ({ page }) => {
  test.setTimeout(120_000);
  for (const route of [...ROUTES, ...LESSONS]) {
    await page.goto(`/${route}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { text, unnamed } = await copyOf(page);
    expect([...text].filter((ch) => FOREIGN_LETTER.test(ch)), route).toEqual([]);
    expect(unnamed, route).toEqual([]);
  }
  // A played session, its debrief and its replay.
  await page.goto('/#/play/news-00010f10ffab');
  await page.getByRole('button', { name: 'Submit quote' }).click();
  for (let i = 0; i < 4; i += 1) await page.getByRole('button', { name: 'Play one round' }).click();
  for (const step of ['desk', 'debrief', 'replay']) {
    if (step === 'debrief') {
      await page.getByRole('button', { name: 'End session' }).click();
      await page.getByRole('button', { name: 'Yes, end it now' }).click();
      await page.getByRole('link', { name: 'See your debrief' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
    }
    if (step === 'replay') {
      await page.getByRole('link', { name: 'Watch the replay' }).click();
      await expect(page.getByText(/the result matches the recorded run exactly/)).toBeVisible();
    }
    const { text, unnamed } = await copyOf(page);
    expect([...text].filter((ch) => FOREIGN_LETTER.test(ch)), step).toEqual([]);
    expect(unnamed, step).toEqual([]);
  }
});

test('normal play loads only this site’s own built files with GET, and sends nothing (8.8.3)', async ({ page, baseURL }) => {
  const dist = join(process.cwd(), 'dist');
  const shipped = new Set(['/', ...files(dist).map((f) => `/${relative(dist, f).replace(/\\/g, '/')}`)]);
  const seen: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.protocol === 'data:' || url.protocol === 'blob:') return;
    seen.push(`${r.method()} ${url.origin === new URL(baseURL ?? '').origin ? url.pathname : url.href}`);
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Play free' }).click();
  await page.goto('/#/play/classic-00010f10ffab');
  await page.getByRole('button', { name: 'Submit quote' }).click();
  for (let i = 0; i < 12; i += 1) await page.getByRole('button', { name: 'Play one round' }).click();
  await page.getByRole('link', { name: 'See your debrief' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
  await page.goto('/#/learn/L04');
  await page.goto('/#/daily');
  await page.goto('/#/exams');
  await page.goto('/#/stats');
  expect(seen.length).toBeGreaterThan(2);
  expect(seen.filter((r) => !r.startsWith('GET ') || !shipped.has(r.slice(4)))).toEqual([]);
});

test('text from an imported scenario file is shown as plain text, and markup is refused (8.8.5)', async ({ page }) => {
  const template = JSON.parse(readFileSync(join(process.cwd(), 'content/templates/scenario-S90.json'), 'utf8')) as Record<string, unknown>;
  const dialogs: string[] = [];
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  await page.goto('/#/scenarios');
  const input = page.getByLabel(/Scenario file/);

  const hostile = { ...template, title: 'Market <img src=x onerror=alert(1)>', summary: '<script>alert(2)</script>' };
  await input.setInputFiles({ name: 'hostile.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(hostile)) });
  // Both the title and the summary are refused, each with the reason.
  await expect(page.getByText(/text may not contain links, scripts or markup/)).toHaveCount(2);
  expect(await page.locator('main img[src="x"], main script').count()).toBe(0);

  const odd = { ...template, modeId: 'oddtext', id: 'S92', title: 'Ask & bid "quotes" {braces} 100% & more' };
  await input.setInputFiles({ name: 'odd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(odd)) });
  const review = page.getByRole('region', { name: `Review before playing: ${odd.title}` });
  await expect(review).toBeVisible();
  await expect(review.getByRole('heading').first()).toHaveText(`Review before playing: ${odd.title}`);
  expect(dialogs).toEqual([]);
});
