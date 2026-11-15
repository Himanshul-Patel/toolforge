import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { formatJson, minifyJson, validateJson, ApiError } from './json';

describe('JSON API Client', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe('formatJson', () => {
    it('returns formatted JSON on 200 OK', async () => {
      const mockResponse = { result: '{\n  "a": 1\n}' };
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => mockResponse,
      } as Response);

      const res = await formatJson({ input: '{"a":1}', indent: '2', sortKeys: false });

      expect(globalThis.fetch).toHaveBeenCalledWith('/api/v1/json/format', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: '{"a":1}', indent: '2', sortKeys: false }),
      });
      expect(res).toEqual(mockResponse);
    });

    it('throws ApiError with details on 400 Bad Request', async () => {
      const errorJson = {
        timestamp: '2026-11-15T22:00:00Z',
        status: 400,
        error: 'Bad Request',
        code: 'VALIDATION_ERROR',
        message: 'Invalid JSON syntax',
        path: '/api/v1/json/format',
        details: [{ message: 'Unexpected end of input', line: 1, column: 5 }],
      };

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => errorJson,
      } as Response);

      await expect(formatJson({ input: '{"a":' })).rejects.toThrow(ApiError);
      try {
        await formatJson({ input: '{"a":' });
      } catch (err) {
        expect(err).toBeInstanceOf(ApiError);
        const apiErr = err as ApiError;
        expect(apiErr.status).toBe(400);
        expect(apiErr.message).toBe('Invalid JSON syntax');
        expect(apiErr.errorResponse?.details?.[0].line).toBe(1);
      }
    });

    it('throws ApiError on non-JSON server error', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        headers: new Headers({ 'content-type': 'text/plain' }),
        text: async () => 'Bad Gateway',
      } as Response);

      await expect(formatJson({ input: '{}' })).rejects.toThrow('Bad Gateway');
    });
  });

  describe('minifyJson', () => {
    it('returns minified JSON on 200 OK', async () => {
      const mockResponse = { result: '{"a":1}' };
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => mockResponse,
      } as Response);

      const res = await minifyJson({ input: '{\n  "a": 1\n}' });

      expect(globalThis.fetch).toHaveBeenCalledWith('/api/v1/json/minify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: '{\n  "a": 1\n}' }),
      });
      expect(res).toEqual(mockResponse);
    });
  });

  describe('validateJson', () => {
    it('returns validation response when JSON is valid', async () => {
      const mockResponse = {
        valid: true,
        message: 'JSON is valid',
        line: null,
        column: null,
      };

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => mockResponse,
      } as Response);

      const res = await validateJson({ input: '{"valid":true}' });

      expect(res.valid).toBe(true);
      expect(res.message).toBe('JSON is valid');
    });

    it('returns validation failure response on 400 when body contains valid: false', async () => {
      const mockResponse = {
        valid: false,
        message: 'Expected colon after property name',
        line: 2,
        column: 4,
      };

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => mockResponse,
      } as Response);

      const res = await validateJson({ input: '{\n"invalid"\n}' });

      expect(res.valid).toBe(false);
      expect(res.line).toBe(2);
      expect(res.column).toBe(4);
    });

    it('throws ApiError when 400 response is a constraint error without valid property', async () => {
      const errorJson = {
        status: 400,
        error: 'Bad Request',
        message: 'Payload exceeds maximum limit',
      };

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => errorJson,
      } as Response);

      await expect(validateJson({ input: 'huge payload' })).rejects.toThrow(ApiError);
    });
  });
});
