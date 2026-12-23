import { expect, test } from '@playwright/test';

/** Academy to lesson to practice game (TASK-3.1). */
test('a reader opens a lesson, uses its lab and glossary, and starts the practice game', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/learn');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Academy');
  await page.getByRole('region', { name: /^Level 1/ }).getByRole('link', { name: 'Bid, Ask and Midprice' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bid, Ask and Midprice');

  const lab = page.getByRole('group', { name: 'Spread calculator' });
  await lab.getByLabel('Ask (ticks)').fill('10004');
  await expect(lab.getByRole('status')).toContainText('Spread: 9 ticks');

  const term = page.getByRole('button', { name: 'spread', exact: true }).first();
  await term.press('Enter');
  await expect(term).toHaveAttribute('aria-expanded', 'true');

  await page.getByRole('heading', { name: 'Practice' }).scrollIntoViewIfNeeded();
  await expect(page.getByText(/sections read$/)).not.toHaveText(/^0 of/);

  await page.getByRole('button', { name: 'Play Classic' }).click();
  await expect(page).toHaveURL(/#\/play\/classic-[0-9a-f]{12}$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trading desk');
  expect(errors).toEqual([]);
});

test('lessons 2 to 6 run their labs and lead to a short game', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/learn/L03');
  await expect(page.getByRole('group', { name: 'Order trace' }).getByRole('status')).toContainText('an average of 10,002.875 ticks per unit');
  await page.getByRole('link', { name: /^Next/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Expected Value');
  await page.getByRole('button', { name: 'Pays 60 only on a six' }).click();
  await expect(page.getByRole('group', { name: 'Expected value of a die claim' }).getByRole('status')).toContainText('Expected value: 10 ticks.');
  await page.goto('/#/learn/L06');
  await page.getByRole('button', { name: 'Run 120 seconds' }).click();
  await expect(page.getByRole('group', { name: 'Market sandbox' }).getByRole('status')).toContainText('Your trades are worth');
  await page.getByRole('button', { name: /^Play / }).click();
  await expect(page).toHaveURL(/#\/play\/[a-z]+-[0-9a-f]{12}$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trading desk');
  expect(errors).toEqual([]);
});

test('order book lessons: a crossing limit order, the queue and a cancel', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/learn/L11');
  const lab = page.getByRole('group', { name: 'Order trace' });
  await expect(lab.getByRole('listitem')).toHaveText(['2 units at 10,002 ticks from Trader A', '1 unit at 10,002 ticks from you']);
  await lab.getByLabel(/arrived before Trader A's/).check();
  await expect(lab.getByRole('status')).toContainText('Your sell order traded 2 units.');
  await page.goto('/#/learn/L12');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Partial Fills and Cancels');
  await page.getByRole('button', { name: 'Cancel the resting 2 units' }).click();
  await expect(page.getByRole('table', { name: 'The book after the cancel' })).not.toContainText('Bid10,002');
  expect(errors).toEqual([]);
});

test('risk and news lessons: the same market before and after a headline', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/learn/L16');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Public News');
  const labs = page.getByRole('group', { name: 'Market sandbox' });
  await labs.nth(0).getByRole('button', { name: 'Run 40 seconds' }).click();
  await expect(labs.nth(0).getByRole('status')).toContainText('Your trades are worth +$0.08');
  await labs.nth(1).getByRole('button', { name: 'Run 60 seconds' }).click();
  await expect(labs.nth(1).getByRole('status')).toContainText('Your trades are worth -$0.49');
  await page.goto('/#/learn/L14');
  await page.getByRole('button', { name: 'Run 40 seconds' }).click();
  await expect(page.getByRole('group', { name: 'Market sandbox' }).getByRole('status')).toContainText('beyond the scenario limit');
  expect(errors).toEqual([]);
});

test('progress is saved in the browser, survives a reload and can be reset', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/learn/L04');
  const check = page.getByRole('group', { name: /expected value\?$/ });
  await check.getByLabel('35 ticks').check();
  await check.getByRole('button', { name: 'Check answer' }).click();
  await expect(check.getByRole('status')).toContainText('Correct.');
  await page.getByRole('heading', { name: 'Practice' }).scrollIntoViewIfNeeded();
  await page.getByRole('link', { name: /^Next:/ }).scrollIntoViewIfNeeded();
  await expect(page.getByText(/sections read/)).not.toHaveText(/^0 of/);
  await page.reload();
  await page.goto('/#/stats');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My progress');
  await expect(page.getByText(/Your progress is saved in this browser \(IndexedDB\)/)).toBeVisible();
  const row = page.getByRole('row', { name: /^Probability/ });
  await expect(row).toContainText('1 of');
  await page.getByRole('button', { name: 'Reset progress' }).click();
  await page.getByRole('button', { name: 'Yes, delete my progress' }).click();
  await expect(page.getByText('Your learning progress was deleted from this browser.')).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^0 of 24 lessons read/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('the scenarios screen filters scenarios and starts a run', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/scenarios');
  await expect(page.getByRole('heading', { level: 2, name: /\(S\d\d\)$/ })).toHaveCount(10);
  await page.getByLabel('Difficulty').selectOption('intermediate');
  await expect(page.getByRole('heading', { level: 2, name: /\(S\d\d\)$/ })).toHaveText(['Inventory Trap (S03)', 'Informed Traders (S04)', 'Breaking News (S05)', 'Liquidity Drought (S06)']);
  await page.getByRole('button', { name: 'Play Informed Traders' }).click();
  await expect(page).toHaveURL(/#\/play\/informed-[0-9a-f]{12}$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trading desk');
  expect(errors).toEqual([]);
});

test('the S02 walkthrough link opens Tight or Wide? on its fixture seed', async ({ page }) => {
  await page.goto('/#/play/tightwide-tightorwide');
  await expect(page.getByText('Tight or Wide?: round 1 is ready.')).toBeVisible();
  const record = page.getByRole('region', { name: 'Run record' });
  await expect(record).toContainText('S02, version 1');
  await expect(record).toContainText('tightorwide');
});

test('an Informed Traders debrief reveals the hidden news only after the run', async ({ page }) => {
  await page.goto('/#/play/informed-informedflow');
  await expect(page.getByText('Informed Traders: round 1 is ready.')).toBeVisible();
  const clock = page.getByRole('region', { name: 'Session clock' });
  for (let round = 1; round <= 12; round += 1) {
    const center = page.getByRole('button', { name: 'Center on market' });
    if (await center.isEnabled()) await center.click();
    const submit = page.getByRole('button', { name: 'Submit quote' });
    if (await submit.isEnabled()) await submit.click();
    await page.getByRole('button', { name: 'Play one round' }).click();
    await expect(clock).toContainText(`Round ${round}: `);
    await expect(page.getByRole('main')).not.toContainText('Private upgrade');
  }
  await expect(clock).toContainText('Session over');
  await page.getByRole('link', { name: 'See your debrief' }).click();
  const reveal = page.getByRole('region', { name: 'What was hidden during the run' });
  await expect(reveal).toContainText('At 0:50, hidden news: Private upgrade');
  await expect(page.getByRole('region', { name: "This scenario's objectives and risks" })).toBeVisible();
});

test('guided practice holds the clock at a Breaking News checkpoint and explains it', async ({ page }) => {
  await page.goto('/#/play/news-breakingnews');
  const clock = page.getByRole('region', { name: 'Session clock' });
  for (let round = 1; round <= 4; round += 1) await page.getByRole('button', { name: 'Play one round' }).click();
  await expect(clock).toContainText('0:40 of 2:00');
  await expect(clock).toContainText('Review at 0:40: News just arrived.');
  await expect(page.getByRole('main')).toContainText('Regulator fines the SYNTH issuer');
  await page.getByRole('button', { name: 'Play one round' }).click();
  await expect(clock).toContainText('Review at 0:50: Ten seconds after the news.');
});

test('latency challenge shows quotes on their way, delivers them after 2 seconds and explains the delay in the debrief', async ({ page }) => {
  await page.goto('/#/play/latency-slowlink');
  const onTheWay = page.getByRole('region', { name: 'Orders on their way' });
  await expect(onTheWay).toContainText('Every order and cancel takes 2 seconds of simulated time to reach the market.');
  await page.getByRole('button', { name: 'Play one round' }).click();
  await page.getByRole('button', { name: 'Center on market' }).click();
  await page.getByRole('button', { name: 'Submit quote' }).click();
  await expect(page.getByRole('main')).toContainText('Quote sent: buy');
  const waiting = onTheWay.getByRole('list', { name: 'Commands on the way' }).getByRole('listitem');
  await expect(waiting).toHaveCount(2);
  await expect(waiting.first()).toContainText('sent at 0:10, arrives at 0:12.');
  await page.getByRole('button', { name: 'Play one round' }).click();
  await expect(onTheWay).toContainText('Nothing on the way.');
  for (let round = 3; round <= 12; round += 1) await page.getByRole('button', { name: 'Play one round' }).click();
  await page.getByRole('link', { name: 'See your debrief' }).click();
  await expect(page.getByRole('region', { name: "This scenario's objectives and risks" })).toContainText('Each of your 2 commands took 2 seconds to reach the market.');
});

test('the multi-regime tournament plays three chapters to the end and scores each one in the debrief', async ({ page }) => {
  await page.goto('/#/play/tournament-tournament');
  const clock = page.getByRole('region', { name: 'Session clock' });
  for (let round = 1; round <= 18; round += 1) {
    const center = page.getByRole('button', { name: 'Center on market' });
    if (await center.isEnabled()) await center.click();
    const submit = page.getByRole('button', { name: 'Submit quote' });
    if (await submit.isEnabled()) await submit.click();
    await page.getByRole('button', { name: 'Play one round' }).click();
    if (round === 6) await expect(clock).toContainText('Review at 1:00: Chapter 2: Headline.');
    if (round === 12) await expect(clock).toContainText('Review at 2:00: Chapter 3: Storm.');
  }
  await expect(clock).toContainText('Session over');
  await page.getByRole('link', { name: 'See your debrief' }).click();
  const table = page.getByRole('table', { name: 'Results by chapter, adding up to the whole session' });
  await expect(table.getByRole('rowheader')).toHaveText(['Quiet market', 'Headline', 'Storm', 'Whole session']);
  await expect(page.getByRole('region', { name: 'Chapter by chapter' })).toContainText('Your best chapter was');
});
