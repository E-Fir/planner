// Test setup file
import { config } from '../src/config/index.js';

// Set test environment
process.env.NODE_ENV = 'test';

// Override config for tests
config.dataDirectory = './test/data';