import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import JsonPage from './JsonPage';
import * as jsonApi from '../api/json';

vi.mock('../api/json', () => {
  class MockApiError extends Error {
    status: number;
    errorResponse?: {
      status: number;
      error: string;
      message: string;
      details?: Array<{ message: string; line?: number; column?: number }>;
    };

    constructor(
      status: number,
      message: string,
      errorResponse?: {
        status: number;
        error: string;
        message: string;
        details?: Array<{ message: string; line?: number; column?: number }>;
      }
    ) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.errorResponse = errorResponse;
    }
  }

  return {
    formatJson: vi.fn(),
    minifyJson: vi.fn(),
    validateJson: vi.fn(),
    ApiError: MockApiError,
  };
});

describe('JsonPage Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the header, default validate mode, and editor panels', () => {
    render(<JsonPage />);

    expect(
      screen.getByRole('heading', { name: /JSON Formatter & Validator/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /validate/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /format/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /minify/i })).toBeInTheDocument();

    // Default action button should be "Validate JSON"
    expect(screen.getByRole('button', { name: /Validate JSON/i })).toBeInTheDocument();

    // Editor textareas
    expect(screen.getByPlaceholderText(/Paste or type JSON here/i)).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Result will appear here after formatting or minifying/i)
    ).toBeInTheDocument();
  });

  it('populates sample JSON when "Load Sample" is clicked and clears on "Clear"', async () => {
    const user = userEvent.setup();
    render(<JsonPage />);

    const textarea = screen.getByPlaceholderText<HTMLTextAreaElement>(/Paste or type JSON here/i);
    expect(textarea.value).toBe('');

    const loadSampleBtn = screen.getByRole('button', { name: /Load Sample/i });
    await user.click(loadSampleBtn);

    expect(textarea.value).toContain('ToolForge');

    const clearBtn = screen.getByRole('button', { name: /Clear/i });
    await user.click(clearBtn);

    expect(textarea.value).toBe('');
  });

  it('switches modes cleanly without triggering API calls or errors', async () => {
    const user = userEvent.setup();
    render(<JsonPage />);

    const formatTab = screen.getByRole('tab', { name: /format/i });
    await user.click(formatTab);

    // Button updates to Format JSON
    expect(screen.getByRole('button', { name: /Format JSON/i })).toBeInTheDocument();
    expect(jsonApi.formatJson).not.toHaveBeenCalled();
    expect(screen.queryByText(/Invalid JSON Syntax/i)).not.toBeInTheDocument();

    const minifyTab = screen.getByRole('tab', { name: /minify/i });
    await user.click(minifyTab);

    // Button updates to Minify JSON
    expect(screen.getByRole('button', { name: /Minify JSON/i })).toBeInTheDocument();
    expect(jsonApi.minifyJson).not.toHaveBeenCalled();
  });

  it('shows info notice when process button is clicked with empty input', async () => {
    const user = userEvent.setup();
    render(<JsonPage />);

    const processBtn = screen.getByRole('button', { name: /Validate JSON/i });
    await user.click(processBtn);

    expect(
      screen.getByText(/Please enter or paste JSON into the input pane to validate/i)
    ).toBeInTheDocument();
    expect(jsonApi.validateJson).not.toHaveBeenCalled();
  });

  describe('Happy Paths', () => {
    it('formats valid JSON and populates the output pane', async () => {
      const user = userEvent.setup();
      vi.mocked(jsonApi.formatJson).mockResolvedValueOnce({
        result: '{\n  "tool": "ToolForge"\n}',
      });

      render(<JsonPage />);

      // Switch to Format mode
      await user.click(screen.getByRole('tab', { name: /format/i }));

      const inputArea = screen.getByPlaceholderText(/Paste or type JSON here/i);
      fireEvent.change(inputArea, { target: { value: '{"tool":"ToolForge"}' } });

      const formatBtn = screen.getByRole('button', { name: /Format JSON/i });
      await user.click(formatBtn);

      await waitFor(() => {
        expect(jsonApi.formatJson).toHaveBeenCalledWith({
          input: '{"tool":"ToolForge"}',
          indent: '2',
          sortKeys: false,
        });
      });

      const outputArea = screen.getByPlaceholderText<HTMLTextAreaElement>(
        /Result will appear here after formatting or minifying/i
      );
      expect(outputArea.value).toBe('{\n  "tool": "ToolForge"\n}');
      expect(screen.queryByText(/Invalid JSON Syntax/i)).not.toBeInTheDocument();
    });

    it('minifies JSON and populates the output pane', async () => {
      const user = userEvent.setup();
      vi.mocked(jsonApi.minifyJson).mockResolvedValueOnce({
        result: '{"tool":"ToolForge"}',
      });

      render(<JsonPage />);

      // Switch to Minify mode
      await user.click(screen.getByRole('tab', { name: /minify/i }));

      const inputArea = screen.getByPlaceholderText(/Paste or type JSON here/i);
      fireEvent.change(inputArea, { target: { value: '{\n  "tool": "ToolForge"\n}' } });

      const minifyBtn = screen.getByRole('button', { name: /Minify JSON/i });
      await user.click(minifyBtn);

      await waitFor(() => {
        expect(jsonApi.minifyJson).toHaveBeenCalledWith({
          input: '{\n  "tool": "ToolForge"\n}',
        });
      });

      const outputArea = screen.getByPlaceholderText<HTMLTextAreaElement>(
        /Result will appear here after formatting or minifying/i
      );
      expect(outputArea.value).toBe('{"tool":"ToolForge"}');
    });

    it('validates valid JSON and displays a green success banner', async () => {
      const user = userEvent.setup();
      vi.mocked(jsonApi.validateJson).mockResolvedValueOnce({
        valid: true,
        message: 'JSON is valid',
        line: null,
        column: null,
      });

      render(<JsonPage />);

      const inputArea = screen.getByPlaceholderText(/Paste or type JSON here/i);
      fireEvent.change(inputArea, { target: { value: '{"valid":true}' } });

      const validateBtn = screen.getByRole('button', { name: /Validate JSON/i });
      await user.click(validateBtn);

      await waitFor(() => {
        expect(jsonApi.validateJson).toHaveBeenCalledWith({
          input: '{"valid":true}',
        });
      });

      expect(screen.getByText('JSON is valid')).toBeInTheDocument();
      expect(screen.queryByText(/Invalid JSON Syntax/i)).not.toBeInTheDocument();
    });

    it('toggles output view between Code and Tree view', async () => {
      const user = userEvent.setup();
      vi.mocked(jsonApi.formatJson).mockResolvedValueOnce({
        result: JSON.stringify({ name: 'ToolForge', stars: 100 }),
      });

      render(<JsonPage />);

      await user.click(screen.getByRole('tab', { name: /format/i }));
      const inputArea = screen.getByPlaceholderText(/Paste or type JSON here/i);
      fireEvent.change(inputArea, {
        target: { value: '{"name":"ToolForge","stars":100}' },
      });
      await user.click(screen.getByRole('button', { name: /Format JSON/i }));

      await waitFor(() => {
        expect(jsonApi.formatJson).toHaveBeenCalled();
      });

      // Toggle to Tree view in output header
      const treeViewBtn = screen.getByRole('tab', { name: /tree/i });
      await user.click(treeViewBtn);

      // Verify tree view displays toolbar controls and elements
      expect(screen.getByText(/Expand all/i)).toBeInTheDocument();
      expect(screen.getAllByText(/"name":/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/"ToolForge"/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/"stars":/i).length).toBeGreaterThanOrEqual(1);

      // Switch back to Code view
      const codeViewBtn = screen.getByRole('tab', { name: /code/i });
      await user.click(codeViewBtn);

      expect(
        screen.getByPlaceholderText(/Result will appear here after formatting or minifying/i)
      ).toBeInTheDocument();
    });
  });

  describe('Error Paths', () => {
    it('shows error banner when formatting fails with syntax error and line/column details', async () => {
      const user = userEvent.setup();
      const mockError = new jsonApi.ApiError(400, 'Invalid JSON syntax', {
        timestamp: '2026-11-15T22:00:00Z',
        code: 'VALIDATION_ERROR',
        path: '/api/v1/json/format',
        status: 400,
        error: 'Bad Request',
        message: 'Invalid JSON syntax',
        details: [
          {
            message: 'Unexpected end of JSON input',
            line: 1,
            column: 12,
          },
        ],
      });

      vi.mocked(jsonApi.formatJson).mockRejectedValueOnce(mockError);

      render(<JsonPage />);

      await user.click(screen.getByRole('tab', { name: /format/i }));
      const inputArea = screen.getByPlaceholderText(/Paste or type JSON here/i);
      fireEvent.change(inputArea, { target: { value: '{"broken": ' } });

      const formatBtn = screen.getByRole('button', { name: /Format JSON/i });
      await user.click(formatBtn);

      await waitFor(() => {
        expect(screen.getByText(/Invalid JSON Syntax/i)).toBeInTheDocument();
      });

      expect(screen.getByText(/Unexpected end of JSON input/i)).toBeInTheDocument();
      expect(screen.getByText(/Line 1, Col 12/i)).toBeInTheDocument();
    });

    it('shows error banner when validation fails', async () => {
      const user = userEvent.setup();
      vi.mocked(jsonApi.validateJson).mockResolvedValueOnce({
        valid: false,
        message: 'Expected colon after property name',
        line: 2,
        column: 5,
      });

      render(<JsonPage />);

      const inputArea = screen.getByPlaceholderText(/Paste or type JSON here/i);
      fireEvent.change(inputArea, { target: { value: '{\n"invalid"\n}' } });

      const validateBtn = screen.getByRole('button', { name: /Validate JSON/i });
      await user.click(validateBtn);

      await waitFor(() => {
        expect(screen.getByText(/Invalid JSON Syntax/i)).toBeInTheDocument();
      });

      expect(screen.getByText(/Expected colon after property name/i)).toBeInTheDocument();
      expect(screen.getByText(/Line 2, Col 5/i)).toBeInTheDocument();
    });

    it('detects Python dict format and provides Convert & Format action', async () => {
      const user = userEvent.setup();
      const mockError = new jsonApi.ApiError(400, 'Invalid JSON syntax', {
        timestamp: '2026-11-15T22:00:00Z',
        code: 'VALIDATION_ERROR',
        path: '/api/v1/json/format',
        status: 400,
        error: 'Bad Request',
        message: 'Invalid JSON syntax',
        details: [{ message: 'Unexpected single quote', line: 1, column: 2 }],
      });

      vi.mocked(jsonApi.formatJson).mockRejectedValueOnce(mockError).mockResolvedValueOnce({
        result: '{\n  "name": "ToolForge",\n  "active": true\n}',
      });

      render(<JsonPage />);

      await user.click(screen.getByRole('tab', { name: /format/i }));
      const inputArea = screen.getByPlaceholderText(/Paste or type JSON here/i);
      fireEvent.change(inputArea, {
        target: { value: "{'name': 'ToolForge', 'active': True}" },
      });

      await user.click(screen.getByRole('button', { name: /Format JSON/i }));

      // Python Dict Banner should appear
      await waitFor(() => {
        expect(screen.getByText(/Detected Python dictionary syntax/i)).toBeInTheDocument();
      });

      const convertBtn = screen.getByRole('button', { name: /Convert to JSON & Format/i });
      await user.click(convertBtn);

      // Verify that formatting succeeds after conversion
      await waitFor(() => {
        const outputArea = screen.getByPlaceholderText<HTMLTextAreaElement>(
          /Result will appear here after formatting or minifying/i
        );
        expect(outputArea.value).toContain('ToolForge');
      });
    });
  });
});
