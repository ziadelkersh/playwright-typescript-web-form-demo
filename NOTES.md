# Notes to myself: how this TypeScript project works

The JavaScript repo in this account is the same shape without a type system and without
the healing layer. This file covers what is different here, and it goes deeper on the
healing layer, because that is the part worth understanding properly.

## The layout, and what each part owns

```
src/core/healing.ts            SelfHealingLocator, HealingEvent, HealingReport
src/config/env.ts              every setting, read from env vars, with defaults
src/pages/BasePage.ts          the base URL and navigation
src/pages/WebFormLocators.ts   locator sets: standardLocators() and afterFrontEndChange()
src/pages/WebFormPage.ts       the form, as intent: fillText, chooseOptions, submit
src/pages/AlertsPage.ts        the alerts page and its dialog handler
src/fixtures/pages.fixture.ts  the seam: pages plus an auto fixture that resets the report
tests/*.spec.ts                the tests
playwright.config.ts           workers, reporters, timeouts, traces
scripts/mcp-explore.mjs        drives the real MCP server over stdio
docs/mcp-session.md            what the server actually returned
```

Dependency direction: tests use fixtures, fixtures use pages, pages use `BasePage`, the
healing layer and `env`. No test imports `process.env` or a raw selector.

## The self-healing layer, in detail

### The data

```ts
interface Strategy {
  description: string;                 // "name attribute", for the report
  locate: (page: Page) => Locator;     // the Playwright locator for this strategy
}

class SelfHealingLocator {
  name: string;
  strategies: Strategy[];              // priority order
  timeoutMs: number;                   // total budget for all strategies
}
```

A `HealingEvent` has five fields: `locator` (the name), `brokenStrategy` (the primary
that failed), `usedStrategy` (the one that worked), `fallbackIndex` (1 for the first
fallback) and `count` (how many times that locator healed during the test).

### The algorithm

`resolve(page)`:

1. Split the budget: `perStrategy = max(timeout / strategies.length, 2000ms)`. With three
   strategies and a 10 second budget that is 3.3 seconds each, so a completely broken
   locator fails in 10 seconds rather than 30.
2. For each strategy, call `locator.first().waitFor({ state: 'visible', timeout })`.
   Playwright's own wait does the polling, which is why this layer adds no timing logic
   of its own.
3. The first strategy that finds a visible element wins. If it was not the primary,
   record a healing event (or increment the existing one's count).
4. If none of them works, throw an error naming the locator and listing every strategy
   tried, in order.

### Why one event per locator, not per resolution

The first version recorded an event every time. A page that fills a healed field and
then reads it back recorded the same healing twice, and the test that asserts "one
locator healed" failed with two events. Resolving the same healed locator five times is
one problem to fix, so the report keeps one event and counts. The count is what makes
the next step possible: failing the run when a locator heals more than N times, which
turns a tolerated break into a fix.

### The two directions of assertion

```ts
// the healing test: it happened, and here is exactly how
expect(healingReport.isHealed('webForm.text')).toBe(true);
expect(event.brokenStrategy).toContain('old name attribute');
expect(event.usedStrategy).toBe('name attribute');

// the clean tests: it did not happen
expect(healingReport.events()).toEqual([]);
```

The second is the one that keeps the layer honest. Without it, self-healing quietly
becomes a way to never notice that the application changed.

The report is reset by an **auto fixture** in `pages.fixture.ts`, so it is cleared before
every test even when the test does not ask for it. A test that asserts "nothing healed"
cannot be fooled by the test that ran before it.

### How the healing test simulates a change

`afterFrontEndChange()` returns the standard locator set with one locator's primary
strategy replaced by a selector that does not exist (`[name="user-name"]`). The real
strategies stay as fallbacks. The test then builds a `WebFormPage` with that set and uses
it normally:

```ts
const webFormPage = new WebFormPage(page, afterFrontEndChange());
await webFormPage.open();
await webFormPage.fillText('healed value');       // heals, and says so
```

Nothing is mocked and nothing is stubbed: the primary selector genuinely is not in the
page, so the healing is real.

### What it costs, and what I will not do with it

- **Cost: time.** Each failed strategy burns its slice. A healed locator is slower than a
  correct one, which is another reason to fix it rather than enjoy it.
- **Cost: silence, if you let it.** Every healing must be recorded and asserted somewhere.
- **Cost: wrong-element risk.** A fallback that is a guess can heal onto the wrong
  element, and a test that passes against the wrong element is worse than a failing one.
  So every strategy is an honest alternative description (name, id, label), never a
  random XPath.
- **What I will not do:** add a strategy for a locator that has no honest alternative;
  let a locator heal on every run without fixing it; heal without a report.

## One test, end to end

`healing.spec.ts` → "a renamed attribute is healed by the fallback":

1. Playwright starts a worker and a page.
2. The auto fixture `healingReport` runs: `HealingReport.reset()`.
3. The test builds `new WebFormPage(page, afterFrontEndChange())` and calls `open()`,
   which navigates to `env.baseURL + '/web-form.html'`.
4. `fillText('healed value')` asks the locator to resolve:
   - strategy 1 `[name="user-name"]` waits 3.3s and finds nothing;
   - strategy 2 `[name="my-text"]` finds the input immediately, records a healing event,
     and returns the locator;
   - the page fills it.
5. `textValue()` resolves again. The primary still fails, the fallback wins again, and the
   event's `count` goes to 2.
6. The assertions check the value, that the locator is reported as healed, the broken
   strategy, the used strategy, the fallback index, and that the report has exactly one
   event (nothing else healed).
7. Teardown closes the page; a failure would leave a screenshot, a video and, on retry, a
   trace.

## The CLI

```bash
npx playwright test                          # all ten, parallel
npx playwright test tests/healing.spec.ts
npx playwright test --grep "healed"
npx playwright test --workers=1              # serial, for comparing timings
npx playwright test --shard=2/3
npx playwright test --repeat-each=5
npx playwright test --headed | --ui | --debug
npx playwright show-report
npx playwright show-trace test-results/.../trace.zip
npx playwright codegen https://www.selenium.dev/selenium/web/web-form.html
npm run typecheck
```

Reporters: `list`, `html`, `json` (to `test-results/results.json`), configured in
`playwright.config.ts`.

## The MCP server

`scripts/mcp-explore.mjs` starts `node_modules/@playwright/mcp/cli.js --headless
--isolated` and speaks JSON-RPC to it:

1. `initialize`, then `notifications/initialized`
2. `tools/list` → 25 tools
3. `browser_navigate` to the form
4. `browser_snapshot` → the accessibility tree (67 lines, has the form heading)
5. `browser_type` with `{element, target, text, submit}` → types into `[name="my-text"]`
6. `browser_click` on `button[type="submit"]`
7. `browser_snapshot` → the confirmation is on screen: **true**
8. `browser_take_screenshot`

The full transcript, including the Playwright code the server returns for each action, is
in `docs/mcp-session.md`.

### Where MCP helps, and where the CLI is better

**MCP**: exploring an unfamiliar page, getting a verified locator without guessing,
watching what the app actually does while an agent drafts a test, and one-off
conversational checks ("fill this and tell me what the page says").

**CLI**: running, filtering, sharding, retrying, reporting, traces, and the exit code a
pipeline gates on. An MCP session is a conversation; a spec is a file you can trust on
every push.

Rule: explore with MCP, commit a spec.

## Parallel execution

- `fullyParallel: true`: tests inside a file run in parallel.
- `workers`: `WORKERS` env var, else 4 in CI, else Playwright's default.
- `--shard=N/3`: the CI workflow runs three shards, two workers each.

Measured on this sandbox (1 vCPU):

| Run | Wall clock |
| --- | --- |
| 10 tests, `--workers=1` | 11.2s |
| 10 tests, `--workers=4` | 9.7s |
| shard 1/3 (4 tests) | 8.2s |
| shard 2/3 (3 tests) | 3.5s |
| shard 3/3 (3 tests) | 3.1s |

Unlike the JavaScript repo, workers helped slightly here: these tests wait on the healing
layer's per-strategy timeouts, so there is real work to overlap. On one CPU the gain is
small; on a 4-vCPU runner it should be larger, and sharding is still the bigger lever
because it adds machines rather than contending for one.

## TypeScript, compared with the JavaScript repo

What the type system actually bought here:

- `Strategy` and `HealingEvent` are types, so a malformed strategy (no `locate`, wrong
  signature) is a compile error, not a runtime surprise in CI.
- The fixture types (`Fixtures`) make `test('...', async ({ webFormPage }) => ...)`
  autocomplete and typo-proof: asking for a fixture that does not exist fails at compile
  time.
- `noUnusedLocals` / `noUnusedParameters` caught a leftover import and a fixture
  parameter.

What it costs: a build step (`npm run typecheck` in CI), a `tsconfig.json` to keep in
order, and `.js` extensions on relative imports under ESM (which looks odd until you
remember Node needs them at runtime).

What is the same in both: Playwright's API, the config shape, the CLI, the MCP server and
the parallelism knobs. The language changes the guardrails, not the model.

## Where to add things

### A new test

```ts
import { test, expect } from '../src/fixtures/pages.fixture.js';

test('does the thing', async ({ webFormPage, healingReport }) => {
  await webFormPage.fillText('a value');
  expect(await webFormPage.textValue()).toBe('a value');
  expect(healingReport.events()).toEqual([]);
});
```

### A new page

1. `src/pages/MyPage.ts` extending `BasePage`, with its locators in a locator set file
   like `WebFormLocators.ts` (one `SelfHealingLocator` per control, strategies in priority
   order).
2. Add the type to `Fixtures` and one line to `base.extend(...)` in
   `src/fixtures/pages.fixture.ts`.
3. Use it by name in a spec.

### A new config value

One line in `src/config/env.ts`:

```ts
maxRetries: num(process.env.MAX_RETRIES, 3),
```

Then `env.maxRetries`. Nothing else reads `process.env`.

### A new locator strategy

Another entry in that locator's strategy list. Order is priority. Only add one when it is
a different, honest description of the same control.
