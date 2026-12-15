import { test, expect } from '../src/fixtures/pages.fixture.js';

test.describe('web form', () => {
  test('submits a filled form and confirms it was received', async ({ webFormPage, healingReport }) => {
    await webFormPage.fillForm({
      text: 'Ziad',
      password: 'not-a-real-password',
      notes: 'written by a test',
      option: 'Two',
    });

    await webFormPage.submit();

    await expect(webFormPage.page).toHaveURL(/submitted-form.html/);
    expect(healingReport.events(), healingReport.summary()).toEqual([]);
  });

  test('keeps the values the user typed', async ({ webFormPage }) => {
    await webFormPage.fillForm({
      text: 'typed value',
      password: 'secret',
      notes: 'a note',
      option: 'One',
    });

    expect(await webFormPage.textValue()).toBe('typed value');
    expect(await webFormPage.notesValue()).toBe('a note');
    expect(await webFormPage.selectValue()).toBe('1');
  });

  test('shows the disabled and read-only fields as not editable', async ({ webFormPage }) => {
    await expect(await webFormPage.disabledField()).toBeDisabled();
    await expect(await webFormPage.readOnlyField()).toHaveAttribute('readonly', '');
  });

  test('accepts a typed date', async ({ webFormPage }) => {
    await webFormPage.pickDate('12/15/2026');

    expect(await webFormPage.dateValue()).toBe('12/15/2026');
  });

  test('accepts a checkbox and a radio choice', async ({ webFormPage }) => {
    await webFormPage.chooseOptions();

    await expect(await webFormPage.firstCheckbox()).toBeChecked();
    await expect(await webFormPage.secondRadio()).toBeChecked();
  });
});
