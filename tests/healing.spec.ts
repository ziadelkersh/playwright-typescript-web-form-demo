import { test, expect } from '../src/fixtures/pages.fixture.js';
import { WebFormPage } from '../src/pages/WebFormPage.js';
import { afterFrontEndChange } from '../src/pages/WebFormLocators.js';

test.describe('self-healing locators', () => {
  test('a renamed attribute is healed by the fallback, and the healing is recorded', async ({ page, healingReport }) => {
    // The same page, with one locator whose primary strategy no longer exists.
    const webFormPage = new WebFormPage(page, afterFrontEndChange());
    await webFormPage.open();

    await webFormPage.fillText('healed value');
    expect(await webFormPage.textValue()).toBe('healed value');

    expect(healingReport.isHealed('webForm.text'), healingReport.summary()).toBe(true);

    const event = healingReport.events().find((candidate) => candidate.locator === 'webForm.text');
    expect(event?.fallbackIndex).toBe(1);
    expect(event?.brokenStrategy).toContain('old name attribute');
    expect(event?.usedStrategy).toBe('name attribute');

    // One event per locator, however many times it had to heal, and nothing else in
    // the page needed healing.
    expect(healingReport.events()).toHaveLength(1);
    expect(event?.count).toBeGreaterThanOrEqual(1);
  });

  test('a clean page reports no healing at all', async ({ webFormPage, healingReport }) => {
    await webFormPage.fillText('no healing needed');

    expect(healingReport.events(), healingReport.summary()).toEqual([]);
    expect(healingReport.isHealed('webForm.text')).toBe(false);
  });
});
