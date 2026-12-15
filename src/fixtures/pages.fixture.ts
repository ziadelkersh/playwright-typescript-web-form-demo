import { test as base } from '@playwright/test';
import { WebFormPage } from '../pages/WebFormPage.js';
import { AlertsPage } from '../pages/AlertsPage.js';
import { HealingReport } from '../core/healing.js';

/**
 * The seam where a new page is wired in.
 *
 * `healingReport` is an auto fixture: it clears the report before every test, so a
 * test that asserts "nothing healed" cannot be fooled by the test before it.
 */
export type Fixtures = {
  healingReport: typeof HealingReport;
  webFormPage: WebFormPage;
  alertsPage: AlertsPage;
};

export const test = base.extend<Fixtures>({
  healingReport: [
    async ({}, use) => {
      HealingReport.reset();
      await use(HealingReport);
    },
    { auto: true },
  ],
  webFormPage: async ({ page }, use) => {
    const webFormPage = new WebFormPage(page);
    await webFormPage.open();
    await use(webFormPage);
  },
  alertsPage: async ({ page }, use) => {
    const alertsPage = new AlertsPage(page);
    await alertsPage.open();
    await use(alertsPage);
  },
});

export { expect } from '@playwright/test';
