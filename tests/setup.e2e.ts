import '@testing-library/jest-dom';
import { beforeAll, afterAll, beforeEach } from 'vitest';

// E2E test setup
const TEST_PORT = process.env.TEST_PORT || '3001';
const TEST_BASE_URL = process.env.TEST_BASE_URL || `http://localhost:${TEST_PORT}`;

let testServer: any;

beforeAll(async () => {
  // Set test environment
  process.env.NODE_ENV = 'test';
  process.env.PORT = TEST_PORT;
  
  // Mock external services
  process.env.MONITORING_WEBHOOK_URL = undefined;
  process.env.SLACK_WEBHOOK_URL = undefined;
  
  try {
    // Start test server if not already running
    const { createServer } = await import('../server/index.js');
    testServer = await createServer();
    
    // Start listening
    await new Promise<void>((resolve) => {
      testServer.listen(TEST_PORT, () => {
        console.log(`Test server running on port ${TEST_PORT}`);
        resolve();
      });
    });
  } catch (error) {
    console.warn('Test server setup failed:', error);
  }
});

afterAll(async () => {
  if (testServer) {
    await new Promise<void>((resolve) => {
      testServer.close(() => {
        console.log('Test server closed');
        resolve();
      });
    });
  }
});

beforeEach(() => {
  // Reset any global state before each E2E test
});

// Export test configuration
export { TEST_BASE_URL, TEST_PORT };

// Mock browser APIs
global.ResizeObserver = class ResizeObserver {
  constructor(callback: ResizeObserverCallback) {}
  observe(target: Element, options?: ResizeObserverOptions) {}
  unobserve(target: Element) {}
  disconnect() {}
};

global.IntersectionObserver = class IntersectionObserver {
  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {}
  observe(target: Element) {}
  unobserve(target: Element) {}
  disconnect() {}
  readonly root: Element | Document | null = null;
  readonly rootMargin: string = '';
  readonly thresholds: ReadonlyArray<number> = [];
};

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});