import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createQuestionBank, roles, roundSize } from '../src/quiz.js';

const bank = JSON.parse(await readFile(new URL('../src/questions.json', import.meta.url), 'utf8'));
const byPrompt = new Map(bank.map(question => [question.prompt, question]));
const missedKey = 'product-judgement-missed';

function option(page, index) {
  return page.locator('.option[data-option="' + index + '"]');
}

async function start(page, role) {
  await page.getByRole('button', { name: role, exact: true }).click();
  await page.getByLabel('Untimed practice').check();
  await page.getByRole('button', { name: 'Start challenge' }).click();
  await expect(page.locator('#question')).toBeFocused();
}

async function audit(page) {
  const {violations} = await new AxeBuilder({ page }).withTags([
    'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa',
  ]).analyze();
  expect(violations).toEqual([]);
}

test('the new pools rotate without duplicates and retry no more than two missed questions', () => {
  const rotations = createQuestionBank(bank);
  for (const role of Object.keys(roles)) {
    const ids = new Set();
    const count = rotations.count(role);
    for (let index = 0; index < count / roundSize; index++) {
      for (const question of rotations.drawRound(role)) {
        expect(question.role).toBe(role);
        expect(ids.has(question.id)).toBe(false);
        ids.add(question.id);
      }
    }
    expect(ids.size).toBe(count);
  }

  const due = new Set(['po-03', 'pm-07', 'po-14', 'po-25']);
  const round = rotations.drawRound('po', due);
  expect(round.slice(0, 2).map(question => question.id)).toEqual(['po-03', 'po-14']);
  expect(new Set(round.map(question => question.id)).size).toBe(roundSize);
});

test('the hosted page exposes social metadata and serves a standalone download', async ({ page, request }) => {
  await page.goto('/');
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
  const image = await request.get('/og.png');
  expect(image.ok()).toBe(true);
  const bytes = await image.body();
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
  const download = page.waitForEvent('download');
  await page.getByRole('link', {name: 'Download HTML'}).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('index.html');
  const html = await readFile(await file.path(), 'utf8');
  expect(html).toContain('data:font/woff2;base64,');
  expect(html).toContain('SIL OPEN FONT LICENSE');
  await page.route('**/*', route => route.abort());
  await page.setContent(html);
  await start(page, roles.ai);
  await expect(page.locator('#question')).not.toHaveText('');
});

test('plays a keyboard round, exposes feedback, checks both themes and downloads a score image', async ({ page }) => {
  const scriptErrors = [];
  page.on('pageerror', error => scriptErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') scriptErrors.push(message.text());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 568 });
  const response = await page.goto('/');
  const csp = await response.headerValue('content-security-policy');
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp.match(/sha256-/g)).toHaveLength(2);
  expect(await response.headerValue('x-content-type-options')).toBe('nosniff');
  await expect(page.getByRole('button', {name:'AI Product Manager', exact:true})).toBeInViewport();
  await audit(page);
  await page.getByRole('button', { name: 'Dark mode' }).click();
  await audit(page);
  await start(page, roles.pm);
  await audit(page);
  await expect(page.locator('.role-confirmation')).toHaveCSS('animation-name', 'none');

  for (let step = 0; step < roundSize; step++) {
    const question = byPrompt.get(await page.locator('#question').textContent());
    expect(question.role).toBe('pm');
    const shortcut = await option(page, question.correct).locator('kbd').textContent();
    await page.keyboard.press(shortcut);
    await expect(page.locator('#verdict')).toBeFocused();
    await expect(page.locator('#verdict')).toHaveAccessibleDescription(question.why + ' +75 points');
    await expect(page.locator('#feedback')).toHaveCSS('animation-name', 'none');
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(step + 1));
    if (step === 0) {
      const best = option(page, question.correct);
      await expect(best).toHaveAttribute('aria-disabled', 'true');
      await expect(best).toHaveAccessibleName(/Best answer/);
      await best.focus();
      await expect(best).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('#current-score')).toHaveText('75');
      await audit(page);
      await page.locator('#verdict').focus();
    }
    await page.keyboard.press('Enter');
  }

  await expect(page.getByRole('heading', { name: 'Round complete', exact: true })).toBeFocused();
  await expect(page.locator('#result-score')).toHaveText('600');
  await expect(page.locator('#score-accessible')).toHaveText('600 of 600 points');
  await expect(page.getByRole('heading', { name: 'Competency breakdown' })).toBeVisible();
  await expect(page.locator('#reviews details')).toHaveCount(8);
  await audit(page);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Share result' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('product-judgement-result.png');
  const image = await readFile(await file.path());
  expect(image.toString('hex', 0, 8)).toBe('89504e470d0a1a0a');
  expect(image.readUInt32BE(16)).toBe(1200);
  expect(image.readUInt32BE(20)).toBe(630);
  expect(scriptErrors).toEqual([]);
});

test('persists misses, retries them first and clears them after a correct answer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await start(page, roles.po);
  const first = byPrompt.get(await page.locator('#question').textContent());
  for (let step = 0; step < roundSize; step++) {
    const question = byPrompt.get(await page.locator('#question').textContent());
    const choice = step === 0 ? (question.correct + 1) % 4 : question.correct;
    await option(page, choice).click();
    await page.getByRole('button', { name: /Next decision|See results/ }).click();
  }
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), missedKey)).toEqual([first.id]);
  await page.reload();
  await start(page, roles.po);
  await expect(page.locator('#question')).toHaveText(first.prompt);
  for (let step = 0; step < roundSize; step++) {
    const question = byPrompt.get(await page.locator('#question').textContent());
    await option(page, question.correct).click();
    await page.getByRole('button', { name: /Next decision|See results/ }).click();
  }
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), missedKey)).toEqual([]);
});

test('timed warning and expiry work with and without view transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', {name: roles.ai}).click();
  await page.getByRole('button', {name: 'Start challenge'}).click();
  await page.clock.fastForward(21_000);
  await expect(page.locator('#timer-alert')).toHaveText(/seconds remaining/);
  await page.clock.fastForward(5_000);
  await expect(page.locator('#feedback-points')).toHaveText('+0 points');
  await expect(page.locator('#verdict')).toHaveText('Time’s up');

  await page.clock.resume();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await start(page, roles.ai);
  const question = byPrompt.get(await page.locator('#question').textContent());
  await option(page, question.correct).click();
  await expect(page.locator('#feedback')).toHaveCSS('animation-name', 'reveal-feedback');
});
