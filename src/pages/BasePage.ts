import type { Page } from '@playwright/test';
import { env } from '../config/env.js';

/**
 * What every page shares. Small on purpose: if something is true of only one
 * screen it belongs in that screen's class.
 */
export abstract class BasePage {
  protected constructor(readonly page: Page) {}

  /** The path of this page, relative to env.baseURL. */
  abstract readonly path: string;

  async open(): Promise<this> {
    await this.page.goto(`${env.baseURL}${this.path}`);
    return this;
  }

  async title(): Promise<string> {
    return this.page.title();
  }
}
