// jest.config.js
export default {
  testEnvironment: 'node',
  coverageDirectory: 'coverage',
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/index.js'
  ],
  testMatch: ['**/__tests__/**/*.test.js'],
  // ✅ ESM Module Mapping
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1'
  },
  // ✅ Transform JS files with Babel
  transform: {
    '^.+\\.js$': 'babel-jest'
  },
  // ❌ REMOVE THIS LINE (Jest infers from package.json)
  // extensionsToTreatAsEsm: ['.js'],
  // ✅ Ignore node_modules except supertest
  transformIgnorePatterns: [
    '/node_modules/(?!(supertest)/)'
  ]
};