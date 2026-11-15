import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Automatically cleanup DOM after each test
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// Mock window.scrollTo and Element.prototype.scrollTo if not implemented in jsdom
if (!window.scrollTo) {
  window.scrollTo = vi.fn();
}

if (!Element.prototype.scrollTo) {
  Element.prototype.scrollTo = vi.fn();
}

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = vi.fn();
}

// Mock navigator.clipboard
Object.assign(navigator, {
  clipboard: {
    writeText: vi.fn().mockResolvedValue(undefined),
    readText: vi.fn().mockResolvedValue(''),
  },
});
