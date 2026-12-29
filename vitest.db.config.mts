import base from "./vitest.config.mts";

export default { ...base, test: { include: ["tests/db/**/*.test.ts"], testTimeout: 15_000 } };
