import { test, expect } from '../src/fixtures/pages.fixture.js';

test.describe('dialogs', () => {
  test('reads and accepts an alert', async ({ alertsPage }) => {
    const message = await alertsPage.triggerAlert();

    expect(message).toBe('cheese');
  });

  test('accepts a confirmation dialog', async ({ alertsPage }) => {
    const message = await alertsPage.triggerConfirm();

    expect(message.length).toBeGreaterThan(0);
    await expect(alertsPage.page).toHaveURL(/simpleTest\.html/);
  });
});
