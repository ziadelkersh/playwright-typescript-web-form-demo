/**
 * The single configuration seam.
 *
 * Every value a run can need is read here, once, from an environment variable with
 * a default. Nothing else in the project reads process.env, and no test hardcodes a
 * URL, a timeout or a piece of test data.
 */
export interface Env {
  readonly baseURL: string;
  readonly outputDir: string;
  readonly actionTimeout: number;
  readonly expectTimeout: number;
  readonly testTimeout: number;
  readonly workers: number | undefined;
  readonly retries: number;
  readonly isCI: boolean;
  readonly mcpPort: number;
}

const num = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const env: Env = {
  baseURL: process.env.BASE_URL ?? 'https://www.selenium.dev/selenium/web',
  outputDir: process.env.OUTPUT_DIR ?? 'test-results',
  actionTimeout: num(process.env.ACTION_TIMEOUT, 10_000),
  expectTimeout: num(process.env.EXPECT_TIMEOUT, 5_000),
  testTimeout: num(process.env.TEST_TIMEOUT, 30_000),
  workers: process.env.WORKERS ? num(process.env.WORKERS, 1) : undefined,
  retries: process.env.CI ? num(process.env.RETRIES, 2) : 0,
  isCI: Boolean(process.env.CI),
  mcpPort: num(process.env.MCP_PORT, 8931),
};

export default env;
