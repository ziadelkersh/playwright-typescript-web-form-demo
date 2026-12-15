import type { Page } from '@playwright/test';
import { SelfHealingLocator } from '../core/healing.js';

export interface WebFormLocators {
  text: SelfHealingLocator;
  password: SelfHealingLocator;
  textArea: SelfHealingLocator;
  select: SelfHealingLocator;
  disabled: SelfHealingLocator;
  readOnly: SelfHealingLocator;
  date: SelfHealingLocator;
  firstCheckbox: SelfHealingLocator;
  secondRadio: SelfHealingLocator;
  submit: SelfHealingLocator;
  heading: SelfHealingLocator;
}

const byName = (name: string) => (page: Page) => page.locator(`[name="${name}"]`);

/** The locators as the page is today. */
export const standardLocators = (): WebFormLocators => ({
  text: new SelfHealingLocator('webForm.text', [
    { description: 'name attribute', locate: byName('my-text') },
    { description: 'id', locate: (page) => page.locator('#my-text-id') },
    { description: 'label', locate: (page) => page.getByLabel('Text input') },
  ]),
  password: new SelfHealingLocator('webForm.password', [
    { description: 'name attribute', locate: byName('my-password') },
    { description: 'input type', locate: (page) => page.locator('input[type="password"]') },
  ]),
  textArea: new SelfHealingLocator('webForm.textArea', [
    { description: 'name attribute', locate: byName('my-textarea') },
    { description: 'tag', locate: (page) => page.locator('textarea') },
  ]),
  select: new SelfHealingLocator('webForm.select', [
    { description: 'name attribute', locate: byName('my-select') },
    { description: 'tag', locate: (page) => page.locator('select') },
  ]),
  disabled: new SelfHealingLocator('webForm.disabled', [
    { description: 'name attribute', locate: byName('my-disabled') },
    { description: 'disabled attribute', locate: (page) => page.locator('input[disabled]') },
  ]),
  readOnly: new SelfHealingLocator('webForm.readOnly', [
    { description: 'name attribute', locate: byName('my-readonly') },
    { description: 'readonly attribute', locate: (page) => page.locator('input[readonly]') },
  ]),
  date: new SelfHealingLocator('webForm.date', [
    { description: 'name attribute', locate: byName('my-date') },
    { description: 'id', locate: (page) => page.locator('#my-date-id') },
  ]),
  firstCheckbox: new SelfHealingLocator('webForm.firstCheckbox', [
    { description: 'id', locate: (page) => page.locator('#my-check-1') },
    { description: 'first checkbox by name', locate: (page) => page.locator('input[name="my-check"]').first() },
  ]),
  secondRadio: new SelfHealingLocator('webForm.secondRadio', [
    { description: 'id', locate: (page) => page.locator('#my-radio-2') },
    { description: 'second radio by name', locate: (page) => page.locator('input[name="my-radio"]').nth(1) },
  ]),
  submit: new SelfHealingLocator('webForm.submit', [
    { description: 'role and name', locate: (page) => page.getByRole('button', { name: 'Submit' }) },
    { description: 'submit input', locate: (page) => page.locator('button[type="submit"], input[type="submit"]') },
  ]),
  heading: new SelfHealingLocator('webForm.heading', [
    { description: 'role heading', locate: (page) => page.getByRole('heading', { name: 'Web form' }) },
    { description: 'first h1', locate: (page) => page.locator('h1') },
  ]),
});

/**
 * The same page after somebody renamed the text input on the front end. Only the
 * primary strategy of one locator changes; the fallbacks still describe the control
 * correctly, which is the point of the layer.
 */
export const afterFrontEndChange = (): WebFormLocators => {
  const locators = standardLocators();
  return {
    ...locators,
    text: locators.text.withBrokenPrimary({
      description: 'old name attribute (no longer in the page)',
      locate: byName('user-name'),
    }),
  };
};
