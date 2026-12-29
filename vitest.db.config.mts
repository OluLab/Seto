import base from "./vitest.config.mts";

const config = { ...base, test: { include: ["tests/db/**/*.test.ts"], testTimeout: 15_000 } };
export default config;
