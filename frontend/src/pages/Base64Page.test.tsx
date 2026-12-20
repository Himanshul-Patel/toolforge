import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as base64Api from '../api/base64';
import Base64Page from './Base64Page';

vi.mock('../api/base64', async () => {
  const actual = await vi.importActual<typeof import('../api/base64')>('../api/base64');
  return {
    ...actual,
    encodeBase64Text: vi.fn(),
    decodeBase64Text: vi.fn(),
    encodeFileToBase64: vi.fn(),
    decodeBase64ToFile: vi.fn(),
  };
});

describe('Base64Page Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:mock-preview-url'),
      revokeObjectURL: vi.fn(),
    });
  });

  it('renders three tabs and preserves input state across tab switches', async () => {
    const user = userEvent.setup();
    render(<Base64Page />);

    expect(screen.getByRole('tab', { name: 'Text' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Image / PDF to Base64' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Base64 to Image / PDF' })).toBeInTheDocument();

    const textInput = screen.getByLabelText('Text input');
    fireEvent.change(textInput, { target: { value: 'keep-this-text' } });

    await user.click(screen.getByRole('tab', { name: 'Image / PDF to Base64' }));
    await user.click(screen.getByRole('tab', { name: 'Base64 to Image / PDF' }));
    fireEvent.change(screen.getByLabelText('Base64 file input'), { target: { value: 'JVBERi0=' } });

    await user.click(screen.getByRole('tab', { name: 'Text' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>('Text input').value).toBe('keep-this-text');

    await user.click(screen.getByRole('tab', { name: 'Base64 to Image / PDF' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>('Base64 file input').value).toBe('JVBERi0=');
  });

  it('encodes and decodes UTF-8 text with URL-safe option', async () => {
    const user = userEvent.setup();
    vi.mocked(base64Api.encodeBase64Text).mockResolvedValueOnce({
      result: 'aGVsbG8td29ybGQ=',
      urlSafe: true,
    });
    vi.mocked(base64Api.decodeBase64Text).mockResolvedValueOnce({
      result: 'hello world',
      urlSafe: true,
    });

    render(<Base64Page />);

    await user.click(screen.getByLabelText(/URL-safe Base64/i));
    fireEvent.change(screen.getByLabelText('Text input'), { target: { value: 'hello world' } });
    await user.click(screen.getByRole('button', { name: 'Encode to Base64' }));

    await waitFor(() => {
      expect(screen.getByLabelText<HTMLTextAreaElement>('Text output').value).toBe(
        'aGVsbG8td29ybGQ='
      );
    });
    expect(base64Api.encodeBase64Text).toHaveBeenCalledWith({
      input: 'hello world',
      urlSafe: true,
    });

    await user.click(screen.getByRole('button', { name: 'Decode from Base64' }));
    await waitFor(() => {
      expect(base64Api.decodeBase64Text).toHaveBeenCalled();
    });
  });

  it('blocks unsupported and oversize files client-side before calling the API', async () => {
    const user = userEvent.setup();
    render(<Base64Page />);

    await user.click(screen.getByRole('tab', { name: 'Image / PDF to Base64' }));

    const fileInput = screen.getByLabelText('File picker');
    const txtFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [txtFile] } });

    expect(await screen.findByRole('alert')).toHaveTextContent(/Unsupported file type/i);
    expect(base64Api.encodeFileToBase64).not.toHaveBeenCalled();

    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(fileInput, { target: { files: [oversized] } });

    expect(await screen.findByRole('alert')).toHaveTextContent(/too large/i);
    expect(base64Api.encodeFileToBase64).not.toHaveBeenCalled();
  });

  it('uploads a PDF file, previews it, and toggles between Data URI and Raw Base64', async () => {
    const user = userEvent.setup();
    vi.mocked(base64Api.encodeFileToBase64).mockResolvedValueOnce({
      base64: 'JVBERi0xLjQ=',
      dataUri: 'data:application/pdf;base64,JVBERi0xLjQ=',
      mimeType: 'application/pdf',
      extension: 'pdf',
      sizeBytes: 8,
      fileName: 'sample.pdf',
    });

    render(<Base64Page />);
    await user.click(screen.getByRole('tab', { name: 'Image / PDF to Base64' }));

    const pdfFile = new File(['%PDF-1.4'], 'sample.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('File picker'), { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(screen.getByLabelText<HTMLTextAreaElement>('Encoded file Base64 output').value).toBe(
        'data:application/pdf;base64,JVBERi0xLjQ='
      );
    });
    expect(screen.getByTitle('sample.pdf')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Raw Base64' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>('Encoded file Base64 output').value).toBe(
      'JVBERi0xLjQ='
    );
  });

  it('decodes Base64 to PDF and renders iframe preview and download button', async () => {
    const user = userEvent.setup();
    vi.mocked(base64Api.decodeBase64ToFile).mockResolvedValueOnce({
      blob: new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
      mimeType: 'application/pdf',
      extension: 'pdf',
    });

    render(<Base64Page />);
    await user.click(screen.getByRole('tab', { name: 'Base64 to Image / PDF' }));

    fireEvent.change(screen.getByLabelText('Base64 file input'), {
      target: { value: 'data:application/pdf;base64,JVBERi0xLjQ=' },
    });
    await user.click(screen.getByRole('button', { name: 'Decode File' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Download decoded.pdf' })).toBeInTheDocument();
    });
    expect(screen.getByTitle('Decoded PDF preview')).toBeInTheDocument();
    expect(screen.getByText('application/pdf')).toBeInTheDocument();
  });
});
