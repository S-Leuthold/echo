const nextJest = require('next/jest')

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files
  dir: './',
})

// Add any custom config to be passed to Jest
const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testEnvironment: 'jsdom',
  testPathIgnorePatterns: [
    '<rootDir>/.next/', 
    '<rootDir>/node_modules/',
    '<rootDir>/tests/visual/',  // Exclude Playwright visual tests
    '.*\\.spec\\.ts$',   // Exclude Playwright test files
    // Re-enable previously excluded test files - will fix individually
    // '<rootDir>/src/hooks/__tests__/useSessionApi.test.tsx',
    // '<rootDir>/src/hooks/__tests__/useSessionState.test.ts',
    // '<rootDir>/src/components/session/states/__tests__/',
    // '<rootDir>/src/services/__tests__/sessionApiService.test.ts',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    // Mock heavy dependencies at module level
    '^recharts$': '<rootDir>/src/__mocks__/heavy-dependencies.tsx',
    '^@uiw/react-md-editor$': '<rootDir>/src/__mocks__/heavy-dependencies.tsx',
    '^novel$': '<rootDir>/src/__mocks__/heavy-dependencies.tsx',
  },
  // Transform configuration for ES modules
  transform: {
    '^.+\\.(js|jsx|ts|tsx)$': ['babel-jest', { presets: ['next/babel'] }],
  },
  transformIgnorePatterns: [
    '/node_modules/(?!(recharts|@uiw/react-md-editor|novel)/)',
  ],
  collectCoverageFrom: [
    'src/**/*.{js,jsx,ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/index.{js,jsx,ts,tsx}',
    '!src/**/*.stories.{js,jsx,ts,tsx}',
  ],
  coverageThreshold: {
    global: {
      branches: 60,
      functions: 60,
      lines: 60,
      statements: 60,
    },
  },
}

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
module.exports = createJestConfig(customJestConfig)