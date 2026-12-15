import { expect, type Page } from '@playwright/test';
import { BasePage } from './BasePage.js';
import { standardLocators, type WebFormLocators } from './WebFormLocators.js';

/**
 * The Selenium project's public web form.
 *
 * The page owns its locators and exposes intent, not elements: fillText, chooseOptions,
 * submit. Every lookup goes through the self-healing layer, so a renamed attribute
 * degrades the page instead of breaking it.
 */
export class WebFormPage extends BasePage {
  readonly path = '/web-form.html';

  constructor(
    page: Page,
    readonly locators: WebFormLocators = standardLocators(),
  ) {
    super(page);
  }

  async fillText(value: string) {
    await (await this.locators.text.resolve(this.page)).fill(value);
    return this;
  }

  async fillPassword(value: string) {
    await (await this.locators.password.resolve(this.page)).fill(value);
    return this;
  }

  async fillNotes(value: string) {
    await (await this.locators.textArea.resolve(this.page)).fill(value);
    return this;
  }

  async chooseOption(label: string) {
    await (await this.locators.select.resolve(this.page)).selectOption({ label });
    return this;
  }

  async fillForm(values: { text: string; password: string; notes: string; option: string }) {
    await this.fillText(values.text);
    await this.fillPassword(values.password);
    await this.fillNotes(values.notes);
    await this.chooseOption(values.option);
    return this;
  }

  async chooseOptions() {
    await (await this.locators.firstCheckbox.resolve(this.page)).check();
    await (await this.locators.secondRadio.resolve(this.page)).check();
    return this;
  }

  async pickDate(date: string) {
    await (await this.locators.date.resolve(this.page)).fill(date);
    return this;
  }

  async submit() {
    await (await this.locators.submit.resolve(this.page)).click();
    await expect(this.page.getByRole('heading', { name: 'Form submitted' })).toBeVisible();
    return this;
  }

  async headingText(): Promise<string> {
    return (await this.locators.heading.resolve(this.page)).innerText();
  }

  async textValue(): Promise<string> {
    return (await this.locators.text.resolve(this.page)).inputValue();
  }

  async selectValue(): Promise<string> {
    return (await this.locators.select.resolve(this.page)).inputValue();
  }

  async notesValue(): Promise<string> {
    return (await this.locators.textArea.resolve(this.page)).inputValue();
  }

  async dateValue(): Promise<string> {
    return (await this.locators.date.resolve(this.page)).inputValue();
  }

  async disabledField() {
    return this.locators.disabled.resolve(this.page);
  }

  async readOnlyField() {
    return this.locators.readOnly.resolve(this.page);
  }

  async firstCheckbox() {
    return this.locators.firstCheckbox.resolve(this.page);
  }

  async secondRadio() {
    return this.locators.secondRadio.resolve(this.page);
  }
}
