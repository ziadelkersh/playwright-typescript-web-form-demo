import type { Page } from '@playwright/test';
import { BasePage } from './BasePage.js';

/**
 * The Selenium project's alerts page. Dialogs are handled through the page's
 * dialog event, which is why the page class owns the handler and the test only
 * asks for the outcome.
 */
export class AlertsPage extends BasePage {
  readonly path = '/alerts.html';

  private lastDialogMessage = '';

  constructor(page: Page) {
    super(page);
    page.on('dialog', async (dialog) => {
      this.lastDialogMessage = dialog.message();
      await dialog.accept();
    });
  }

  get alertLink() {
    return this.page.locator('#alert');
  }

  get confirmLink() {
    return this.page.locator('#confirm');
  }

  async triggerAlert(): Promise<string> {
    await this.alertLink.click();
    return this.lastDialogMessage;
  }

  async triggerConfirm(): Promise<string> {
    await this.confirmLink.click();
    return this.lastDialogMessage;
  }
}
