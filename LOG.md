# Build log

Dated record of the choices, the failures and the measurements while building this
project.

Environment: Node 22.24, TypeScript 5.7, Playwright 1.66, @playwright/mcp 0.0.87,
Chromium 160, Ubuntu 22.04, **1 vCPU, 1 GB RAM**. Site:
https://www.selenium.dev/selenium/web (the Selenium project's public test pages).

## 2026-12-15

### Choosing the demo site

The project needed a public app that is not TodoMVC, Sauce Demo or the-internet. The
Selenium project publishes its own test pages (`/web-form.html`, `/alerts.html`): no
auth, no cookies, no JavaScript framework to wait for, and a form with every control a
form test wants. Also a different flavour from the other repos: a form and dialogs
instead of a shop or a todo list.

### The healing layer, and the first design mistake

**Design.** `SelfHealingLocator(name, strategies[])`. `resolve(page)` walks the
strategies in order, gives each `max(total / count, 2s)` so a broken locator cannot eat
the whole timeout, and returns the first Playwright `Locator` that finds a visible
element. If a fallback was needed, it records a `HealingEvent`.

**Mistake.** The first version recorded one event per resolution. A page that resolves
the same healed locator twice (fill it, then read it back) produced two identical
events, and the healing test failed with "Expected length: 1, Received length: 2".

**Fix.** One event per locator per test, with a `count` field that increments. Resolving
the same healed locator five times is one problem to fix, not five. The report line now
reads `(fallback 1, 2x)`.

**Why the count is not just cosmetic.** Without it, a page that heals constantly looks
the same as one that healed once. With it, the next step (fail after N healings) has
something to count.

### TypeScript strictness, and the two things it caught

1. `protected readonly page: Page` in `BasePage` meant specs could not use
   `webFormPage.page` in `expect(page).toHaveURL(...)`. Changed to `readonly page`, which
   is the right visibility for a page object: the page is part of its public surface.
2. `noUnusedParameters` flagged a fixture with no dependencies; fixed with the `({}, use)`
   form the Playwright docs use for auto fixtures.

The type check is a CI step (`npm run typecheck`), so a type error fails the build before
any browser starts.

### Form details that cost a cycle each

- The confirmation heading is "Form submitted", not "Received!" ("Received!" is the body
  text). The first version waited for the wrong heading and timed out.
- The date control is a plain text input expecting `MM/DD/YYYY`, not a native date input.
  Filling `2026-12-15` left it empty.
- The alerts page uses `<a id="alert">` links, not buttons, and a plain alert leaves no
  text on the page. The test asserts the dialog message instead of a page element.

### MCP session

Two iterations:

1. The first script typed into the todo input of the other repo (copy left over) and then
   checked for text that never appears in the accessibility tree, because an input's
   value is not page text. It reported "value appears: false" while the value was there.
2. The working version types into the form, clicks Submit through the server, and checks
   for the confirmation heading, which is real page text. Result: `confirmation on
   screen: true`, 4 code snippets captured.

### Parallel measurements

Ten tests:

| Run | Wall clock |
| --- | --- |
| `--workers=1` | 11.2s |
| `--workers=4` | 9.7s |

Shards:

| Shard | Tests | Wall clock |
| --- | --- | --- |
| 1/3 | 4 | 8.2s |
| 2/3 | 3 | 3.5s |
| 3/3 | 3 | 3.1s |

Different from the JavaScript repo, where more workers was slower. The reason is the
tests, not the machine: these ones wait on the healing layer's per-strategy timeouts
when a locator is slow, so there is enough work to overlap. On one CPU, 4 workers buying
1.5 seconds is marginal; sharding is still the bigger lever.

### CI runs

| Run | Commit | Result | Notes |
| --- | --- | --- | --- |
| #1 | initial push | see the Actions tab | typecheck + 3 shards x 2 workers |

### Things I would do differently

- Write the healing test first. It is the design, not a detail: the dedupe decision only
  became obvious once the test asserted on the event count.
- Check what the page actually says before writing the assertion ("Form submitted" vs
  "Received!"). Reading the page is cheaper than a 5 second timeout and a re-run.
