import type { Locator, Page } from '@playwright/test';

/**
 * Self-healing locators.
 *
 * A locator is a named, ordered list of strategies. Each strategy is a different,
 * honest way of describing the same control (its name attribute, its id, its label).
 * Resolution tries them in order, gives each one a slice of the total wait, and
 * records an event when a fallback was needed.
 *
 * The rule this layer exists to keep: healing is never silent. A test that expects a
 * healing asserts on it; a test that does not asserts the report is empty.
 */
export interface Strategy {
  /** How this strategy finds the element, in words, for the report. */
  readonly description: string;
  /** The Playwright locator for this strategy. */
  readonly locate: (page: Page) => Locator;
}

export interface HealingEvent {
  readonly locator: string;
  readonly brokenStrategy: string;
  readonly usedStrategy: string;
  readonly fallbackIndex: number;
  /** How many times this locator had to heal during the test. */
  count: number;
}

const events: HealingEvent[] = [];

export const HealingReport = {
  reset(): void {
    events.length = 0;
  },
  events(): HealingEvent[] {
    return events.map((event) => ({ ...event }));
  },
  isHealed(locatorName: string): boolean {
    return events.some((event) => event.locator === locatorName);
  },
  summary(): string {
    if (events.length === 0) {
      return 'Self-healing report: every locator resolved on its primary strategy.';
    }
    const lines = events.map(
      (event) =>
        `  - ${event.locator}: primary "${event.brokenStrategy}" failed, healed with "${event.usedStrategy}" (fallback ${event.fallbackIndex}, ${event.count}x)`,
    );
    return [`Self-healing report: ${events.length} locator(s) needed a fallback`, ...lines].join('\n');
  },
};

export class SelfHealingLocator {
  constructor(
    readonly name: string,
    readonly strategies: Strategy[],
    readonly timeoutMs = 10_000,
  ) {
    if (strategies.length === 0) {
      throw new Error(`A locator needs at least one strategy: ${name}`);
    }
  }

  /** Returns the first strategy that actually finds a visible element. */
  async resolve(page: Page): Promise<Locator> {
    const perStrategy = Math.max(Math.floor(this.timeoutMs / this.strategies.length), 2_000);

    for (let index = 0; index < this.strategies.length; index++) {
      const strategy = this.strategies[index];
      const locator = strategy.locate(page);
      try {
        await locator.first().waitFor({ state: 'visible', timeout: perStrategy });
        if (index > 0) {
          // One event per locator per test, with a count: resolving the same healed
          // locator five times is one problem to fix, not five.
          const existing = events.find((event) => event.locator === this.name);
          if (existing) {
            existing.count += 1;
          } else {
            events.push({
              locator: this.name,
              brokenStrategy: this.strategies[0].description,
              usedStrategy: strategy.description,
              fallbackIndex: index,
              count: 1,
            });
          }
        }
        return locator;
      } catch {
        // Not found with this strategy; try the next one.
      }
    }

    throw new Error(
      `Locator '${this.name}' did not resolve. Strategies tried, in order: ${this.strategies
        .map((strategy) => strategy.description)
        .join(' -> ')}`,
    );
  }

  /**
   * A copy of this locator whose primary strategy is broken on purpose, keeping the
   * real ones as fallbacks. Used by the healing test to simulate a front-end change.
   */
  withBrokenPrimary(broken: Strategy): SelfHealingLocator {
    return new SelfHealingLocator(this.name, [broken, ...this.strategies], this.timeoutMs);
  }
}
