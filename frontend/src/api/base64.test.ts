import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  decodeBase64Text,
  decodeBase64ToFile,
  encodeBase64Text,
  encodeFileToBase64,
  MAX_FILE_SIZE_BYTES,
  mimeToExtension,
  validateUploadFile,
} from './base64';

describe('Base64 API Client & Validation', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('validates allowed image/PDF files, empty files, oversize files, and unsupported types', () => {
    expect(validateUploadFile(new File(['png'], 'photo.png', { type: 'image/png' }))).toBeNull();
    expect(
      validateUploadFile(new File(['%PDF-'], 'doc.pdf', { type: 'application/pdf' }))
    ).toBeNull();
    expect(validateUploadFile(new File([], 'empty.png', { type: 'image/png' }))).toMatch(/empty/i);
    expect(validateUploadFile(new File(['hello'], 'notes.txt', { type: 'text/plain' }))).toMatch(
      /Unsupported file type/i
    );

    const oversized = new File([new Uint8Array(MAX_FILE_SIZE_BYTES + 1)], 'huge.pdf', {
      type: 'application/pdf',
    });
    expect(validateUploadFile(oversized)).toMatch(/too large/i);
  });

  it('maps MIME types to extensions accurately', () => {
    expect(mimeToExtension('image/png')).toBe('png');
    expect(mimeToExtension('image/jpeg; charset=binary')).toBe('jpg');
    expect(mimeToExtension('image/gif')).toBe('gif');
    expect(mimeToExtension('image/webp')).toBe('webp');
    expect(mimeToExtension('application/pdf')).toBe('pdf');
    expect(mimeToExtension('application/octet-stream')).toBe('bin');
  });

  it('posts text encode and decode payloads', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ result: 'aGVsbG8=', urlSafe: true }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ result: 'hello', urlSafe: true }),
      } as Response);

    const encoded = await encodeBase64Text({ input: 'hello', urlSafe: true });
    expect(encoded.result).toBe('aGVsbG8=');
    const decoded = await decodeBase64Text({ input: 'aGVsbG8=', urlSafe: true });
    expect(decoded.result).toBe('hello');
  });

  it('uploads FormData for file encode and throws ApiError on failure', async () => {
    const file = new File(['%PDF-1.4'], 'sample.pdf', { type: 'application/pdf' });
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        base64: 'JVBERi0xLjQ=',
        dataUri: 'data:application/pdf;base64,JVBERi0xLjQ=',
        mimeType: 'application/pdf',
        extension: 'pdf',
        sizeBytes: 8,
        fileName: 'sample.pdf',
      }),
    } as Response);

    const res = await encodeFileToBase64(file);
    expect(res.mimeType).toBe('application/pdf');
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/v1/base64/image/encode',
      expect.objectContaining({ method: 'POST', body: expect.any(FormData) })
    );

    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 415,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        timestamp: '2026-12-20T12:00:00Z',
        status: 415,
        error: 'Unsupported Media Type',
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'Unsupported file type.',
        path: '/api/v1/base64/image/encode',
      }),
    } as Response);

    await expect(encodeFileToBase64(file)).rejects.toThrow(ApiError);
  });

  it('decodes Base64 to PDF blob with detected extension', async () => {
    const pdfBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/pdf' }),
      blob: async () => pdfBlob,
    } as Response);

    const result = await decodeBase64ToFile('data:application/pdf;base64,JVBERi0xLjQ=');
    expect(result.mimeType).toBe('application/pdf');
    expect(result.extension).toBe('pdf');
    expect(result.blob.size).toBe(pdfBlob.size);
  });
});
