# Playwright (TypeScript): CLI, MCP server, parallelism, self-healing locators

The same Playwright project shape as my JavaScript repo, written in TypeScript, on a
different demo site, plus the piece that matters most to me: a self-healing locator
layer.

1. **The CLI** runs, filters, shards and reports the suite.
2. **The MCP server** is started and driven for real, with the session saved.
3. **Parallel execution** with workers and sharded CI jobs.
4. **Self-healing locators**: ordered strategies per locator, a real fallback, a
   recorded healing event, and a per-test report that tests assert on.

Ten tests against the Selenium project's public web form and alerts pages.
All ten pass.

## Stack

| Piece | Version |
| --- | --- |
| Node.js | 22 |
| TypeScript | 5.7 (strict) |
| Playwright Test | 1.66 |
| Playwright MCP | 0.0.87 |
| CI | GitHub Actions, 3 shards |

## Quick start

```bash
npm ci
npx playwright install chromium

npm test              # ten tests, parallel
npm run typecheck     # tsc --noEmit, strict
npm run test:headed   # watch it
npm run report        # open the HTML report
npm run mcp:explore   # drive the MCP server, write docs/mcp-session.md
```

## The self-healing layer

A locator is a named list of strategies, in priority order:

```ts
text: new SelfHealingLocator('webForm.text', [
  { description: 'name attribute', locate: (page) => page.locator('[name="my-text"]') },
  { description: 'id',             locate: (page) => page.locator('#my-text-id') },
  { description: 'label',          locate: (page) => page.getByLabel('Text input') },
]),
```

`resolve(page)` tries each strategy, giving each a slice of the total wait, returns the
first locator that finds a visible element, and records a `HealingEvent` when a fallback
was the one that worked. If nothing resolves it throws with every strategy listed.

The tests use it in both directions:

- `healing.spec.ts` builds the same page with `afterFrontEndChange()`, where the text
  input's primary strategy points at an attribute that no longer exists, then asserts
  the form still fills, that `HealingReport.isHealed('webForm.text')` is true, and that
  the event names the broken strategy and the one that worked.
- the clean tests assert `healingReport.events()` is empty.

Healing is never silent. That is the whole design, and NOTES.md explains the reasoning,
the cost, and what I would not do with it.

## The three tool pillars

- **CLI**: `playwright test`, `--grep`, `--project`, `--workers`, `--shard`, `--headed`,
  `--ui`, `--repeat-each`, `show-report`, `show-trace`, `codegen`. Reporters: list,
  html, json.
- **MCP**: `scripts/mcp-explore.mjs` starts `@playwright/mcp`, lists its 25 tools,
  navigates to the form, snapshots it, types into the text input, clicks Submit, and
  confirms the "Form submitted" page. The transcript and the Playwright code the server
  returned are in `docs/mcp-session.md`.
- **Parallel**: `fullyParallel`, workers from config, and a 3-shard CI matrix with 2
  workers per shard. Measured numbers in LOG.md.

## Project structure

```
src/core/healing.ts             SelfHealingLocator, HealingReport, HealingEvent
src/config/env.ts               every setting, from env vars with defaults
src/pages/BasePage.ts           navigation and the page handle
src/pages/WebFormLocators.ts    the locator sets: standard() and afterFrontEndChange()
src/pages/WebFormPage.ts        the form, expressed as intent
src/pages/AlertsPage.ts         the alerts page and its dialog handling
src/fixtures/pages.fixture.ts   the seam: pages + an auto fixture that resets the report
tests/                          web-form, healing, alerts, navigation
scripts/mcp-explore.mjs         the real MCP session
docs/mcp-session.md             what the server actually returned
```

## Tests

| Spec | What it covers |
| --- | --- |
| `web-form.spec.ts` | submit and confirm, keep typed values, disabled and read-only fields, a typed date, checkbox and radio |
| `healing.spec.ts` | a broken primary strategy is healed and recorded; a clean page reports no healing |
| `alerts.spec.ts` | an alert is read and accepted; a confirm dialog is accepted |
| `navigation.spec.ts` | title and heading |

## Where to add things

- **A test**: a file in `tests/`, importing `test` and `expect` from
  `src/fixtures/pages.fixture.ts`.
- **A page**: a class in `src/pages/` extending `BasePage`, with its locators in a
  `WebFormLocators`-style set, then one line in `src/fixtures/pages.fixture.ts`.
- **A config value**: one line in `src/config/env.ts` with a default. Nothing else reads
  `process.env`.
- **A locator strategy**: another entry in the locator's strategy list. Order is
  priority, and every strategy must be an honest way of describing the same control.

## What I would add next

- Merge the three shard reports into one HTML report.
- Track healing over time: fail the run if a locator heals more than N times, so a
  tolerated break becomes a fix.
- Firefox and WebKit projects.
- Screenshots attached to the HTML report on failure (Playwright already saves them;
  the report shows them, the artefact keeps them).
