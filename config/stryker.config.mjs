/**
 * Mutation testing for the logic in src/lib: `pnpm test:mutation`. Stryker changes the code in small
 * ways, one at a time, and checks that some unit test fails each time. A change no test notices shows
 * code the tests run without really checking. It runs on its own, outside `pnpm check` and CI, since
 * it takes a while.
 *
 * @type {import("@stryker-mutator/api/core").PartialStrykerOptions}
 */
export default {
  testRunner: "vitest",
  // Named, as pnpm keeps plugins where Stryker does not look for them.
  plugins: ["@stryker-mutator/vitest-runner"],
  // Each change runs the tests that reach it, found from the coverage, rather than from the files that
  // import it, which Vitest cannot work out from the sandbox's Windows paths.
  vitest: { configFile: "config/vitest.stryker.config.ts", related: false },
  mutate: ["src/lib/**/*.ts", "!src/lib/**/*.d.ts"],
  coverageAnalysis: "perTest",
  reporters: ["clear-text", "progress", "html", "json"],
  htmlReporter: { fileName: "reports/mutation/index.html" },
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  // Always a full run: an incremental one reuses old results for mutants it can't tie to tests
  // (constants set when a module loads), and can misreport the score against the threshold.
  // The last full run scored 96.09%; below 95% the run fails, so the score can only go up.
  thresholds: { high: 100, low: 95, break: 95 },
  timeoutMS: 20_000,
  tempDirName: ".stryker-tmp",
  cleanTempDir: "always",
};
