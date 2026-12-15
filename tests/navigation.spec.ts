import { test, expect } from '../src/fixtures/pages.fixture.js';

test.describe('page basics', () => {
  test('has the expected title and heading', async ({ webFormPage }) => {
    expect(await webFormPage.title()).toBe('Web form');
    expect(await webFormPage.headingText()).toBe('Web form');
  });
});
