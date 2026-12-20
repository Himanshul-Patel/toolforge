import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { diffText, diffJson, ApiError } from './diff';

describe('Diff API Client', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('posts text diff payload with options and returns response', async () => {
    const mockResponse = {
      identical: false,
      summary: { added: 1, removed: 1, unchanged: 1, totalChunks: 1 },
      chunks: [],
      sideBySide: [],
      unified: [],
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => mockResponse,
    } as Response);

    const res = await diffText({
      left: 'a\nb',
      right: 'a\nc',
      ignoreWhitespace: true,
      ignoreCase: true,
      contextLines: 2,
    });

    expect(globalThis.fetch).toHaveBeenCalledWith('/api/v1/diff/text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        left: 'a\nb',
        right: 'a\nc',
        ignoreWhitespace: true,
        ignoreCase: true,
        contextLines: 2,
      }),
    });
    expect(res).toEqual(mockResponse);
  });

  it('posts json diff payload and throws ApiError on invalid JSON', async () => {
    const errorJson = {
      timestamp: '2026-12-11T13:00:00Z',
      status: 400,
      error: 'Bad Request',
      code: 'INVALID_JSON_SYNTAX',
      message: 'Invalid JSON in right input: Unexpected end-of-input',
      path: '/api/v1/diff/json',
      details: [{ field: 'right', message: 'Unexpected end-of-input', line: 1, column: 8 }],
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => errorJson,
    } as Response);

    await expect(
      diffJson({ left: '{}', right: '{"bad":', ignoreKeyOrder: false, ignoreWhitespace: false })
    ).rejects.toThrow(ApiError);
  });
});
