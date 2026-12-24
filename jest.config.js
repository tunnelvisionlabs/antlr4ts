module.exports = {
  testEnvironment: "node",
  moduleNameMapper: {
    "^antlr4ts$": "<rootDir>/runtime/typescript/dist/index.js",
  },
  testMatch: ["<rootDir>/test/dist/**/Test*.js"],
  testPathIgnorePatterns: ["/node_modules/"],
  coverageDirectory: "coverage",
  coverageReporters: ["text", "lcov", "html"],
  collectCoverageFrom: [
    "runtime/typescript/dist/**/*.js",
    "!runtime/typescript/dist/**/*.d.ts",
  ],
};
