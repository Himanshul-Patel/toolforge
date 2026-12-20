import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import DiffPage from './DiffPage';
import * as diffApi from '../api/diff';

vi.mock('../api/diff', () => {
  class MockApiError extends Error {
    status: number;
    errorResponse?: {
      timestamp: string;
      status: number;
      error: string;
      code: string;
      message: string;
      path: string;
      details?: Array<{ field?: string; message: string; line?: number; column?: number }>;
    };

    constructor(
      status: number,
      message: string,
      errorResponse?: {
        timestamp: string;
        status: number;
        error: string;
        code: string;
        message: string;
        path: string;
        details?: Array<{ field?: string; message: string; line?: number; column?: number }>;
      }
    ) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.errorResponse = errorResponse;
    }
  }

  return {
    diffJson: vi.fn(),
    diffText: vi.fn(),
    ApiError: MockApiError,
  };
});

describe('DiffPage Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders header, JSON/Text mode tabs, two input panes, and Compare button', () => {
    render(<DiffPage />);

    expect(screen.getByRole('heading', { name: /Diff Checker/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /JSON Diff/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Text Diff/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Original input/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Modified input/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Compare JSON/i })).toBeInTheDocument();
  });

  it('loads samples, swaps panes, and clears inputs', async () => {
    const user = userEvent.setup();
    render(<DiffPage />);

    await user.click(screen.getByRole('button', { name: /Load Sample/i }));

    const leftInput = screen.getByLabelText<HTMLTextAreaElement>(/Original input/i);
    const rightInput = screen.getByLabelText<HTMLTextAreaElement>(/Modified input/i);
    expect(leftInput.value).toContain('Mumbai');
    expect(rightInput.value).toContain('Pune');

    await user.click(screen.getByRole('button', { name: /Swap/i }));
    expect(leftInput.value).toContain('Pune');
    expect(rightInput.value).toContain('Mumbai');

    await user.click(screen.getByRole('button', { name: /Clear/i }));
    expect(leftInput.value).toBe('');
    expect(rightInput.value).toBe('');
  });

  it('shows info notice when Compare JSON is clicked with empty panes', async () => {
    const user = userEvent.setup();
    render(<DiffPage />);

    await user.click(screen.getByRole('button', { name: /Compare JSON/i }));

    expect(
      screen.getByText(
        /Please enter JSON in both the Original \(Left\) and Modified \(Right\) panes/i
      )
    ).toBeInTheDocument();
    expect(diffApi.diffJson).not.toHaveBeenCalled();
  });

  it('compares two JSON objects structurally and switches between Path Changes, Side-by-Side, and Unified views', async () => {
    const user = userEvent.setup();
    vi.mocked(diffApi.diffJson).mockResolvedValueOnce({
      identical: false,
      summary: { added: 1, removed: 0, changed: 1, totalChanges: 2 },
      changes: [
        {
          path: '$.user.address.city',
          type: 'CHANGED',
          oldValue: 'Mumbai',
          newValue: 'Pune',
        },
        {
          path: '$.user.address.pin',
          type: 'ADDED',
          oldValue: null,
          newValue: 411001,
        },
      ],
      normalizedLeft: '{\n  "user": {\n    "address": {\n      "city": "Mumbai"\n    }\n  }\n}',
      normalizedRight:
        '{\n  "user": {\n    "address": {\n      "city": "Pune",\n      "pin": 411001\n    }\n  }\n}',
      lineDiff: {
        identical: false,
        summary: { added: 2, removed: 1, unchanged: 5, totalChunks: 1 },
        chunks: [],
        sideBySide: [
          {
            type: 'CHANGE',
            leftLineNumber: 4,
            rightLineNumber: 4,
            leftText: '      "city": "Mumbai"',
            rightText: '      "city": "Pune",',
          },
          {
            type: 'INSERT',
            leftLineNumber: null,
            rightLineNumber: 5,
            leftText: null,
            rightText: '      "pin": 411001',
          },
        ],
        unified: [
          {
            type: 'HUNK',
            leftLineNumber: null,
            rightLineNumber: null,
            content: '@@ -3,3 +3,4 @@',
          },
          {
            type: 'DELETE',
            leftLineNumber: 4,
            rightLineNumber: null,
            content: '      "city": "Mumbai"',
          },
          {
            type: 'INSERT',
            leftLineNumber: null,
            rightLineNumber: 4,
            content: '      "city": "Pune",',
          },
        ],
      },
    });

    render(<DiffPage />);

    fireEvent.change(screen.getByLabelText(/Original input/i), {
      target: { value: '{"user":{"address":{"city":"Mumbai"}}}' },
    });
    fireEvent.change(screen.getByLabelText(/Modified input/i), {
      target: { value: '{"user":{"address":{"city":"Pune","pin":411001}}}' },
    });

    await user.click(screen.getByRole('button', { name: /Compare JSON/i }));

    await waitFor(() => {
      expect(screen.getByText('1 changed')).toBeInTheDocument();
    });

    expect(screen.getByText('+1 added')).toBeInTheDocument();
    // Side-by-Side is the default view
    expect(screen.getByText(/Original \(Normalized JSON\)/i)).toBeInTheDocument();

    // Switch to Path Changes view
    await user.click(screen.getByRole('tab', { name: /Path Changes/i }));
    expect(screen.getByText('$.user.address.city')).toBeInTheDocument();
    expect(screen.getByText('$.user.address.pin')).toBeInTheDocument();

    // Switch to Unified view
    await user.click(screen.getByRole('tab', { name: /Unified/i }));
    expect(screen.getByText('@@ -3,3 +3,4 @@')).toBeInTheDocument();
  });

  it('allows disabling Ignore key order and Ignore whitespace in JSON Diff mode', async () => {
    const user = userEvent.setup();
    vi.mocked(diffApi.diffJson).mockResolvedValueOnce({
      identical: true,
      summary: { added: 0, removed: 0, changed: 0, totalChanges: 0 },
      changes: [],
      normalizedLeft: '{"a": 1}',
      normalizedRight: '{"a": 1}',
      lineDiff: {
        identical: true,
        summary: { added: 0, removed: 0, unchanged: 1, totalChunks: 0 },
        chunks: [],
        sideBySide: [
          {
            type: 'EQUAL',
            leftLineNumber: 1,
            rightLineNumber: 1,
            leftText: '{"a": 1}',
            rightText: '{"a": 1}',
          },
        ],
        unified: [],
      },
    });

    render(<DiffPage />);

    const keyOrderCheckbox = screen.getByLabelText(/Ignore key order/i);
    const whitespaceCheckbox = screen.getByLabelText(/Ignore whitespace/i);
    expect(keyOrderCheckbox).toBeChecked();
    expect(whitespaceCheckbox).toBeChecked();

    await user.click(keyOrderCheckbox);
    await user.click(whitespaceCheckbox);
    expect(keyOrderCheckbox).not.toBeChecked();
    expect(whitespaceCheckbox).not.toBeChecked();

    fireEvent.change(screen.getByLabelText(/Original input/i), { target: { value: '{"a": 1}' } });
    fireEvent.change(screen.getByLabelText(/Modified input/i), { target: { value: '{"a": 1}' } });

    await user.click(screen.getByRole('button', { name: /Compare JSON/i }));

    await waitFor(() => {
      expect(diffApi.diffJson).toHaveBeenCalledWith({
        left: '{"a": 1}',
        right: '{"a": 1}',
        ignoreKeyOrder: false,
        ignoreWhitespace: false,
      });
    });

    // Side-by-Side is shown by default with Raw JSON header
    expect(screen.getByText(/Original \(Raw JSON\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Path Changes/i }));
    expect(screen.getByText(/exact match including key order and whitespace/i)).toBeInTheDocument();
  });

  it('switches to Text Diff mode with options and renders side-by-side results', async () => {
    const user = userEvent.setup();
    vi.mocked(diffApi.diffText).mockResolvedValueOnce({
      identical: false,
      summary: { added: 1, removed: 1, unchanged: 1, totalChunks: 1 },
      chunks: [],
      sideBySide: [
        { type: 'EQUAL', leftLineNumber: 1, rightLineNumber: 1, leftText: 'a', rightText: 'a' },
        { type: 'CHANGE', leftLineNumber: 2, rightLineNumber: 2, leftText: 'b', rightText: 'c' },
      ],
      unified: [
        { type: 'HUNK', leftLineNumber: null, rightLineNumber: null, content: '@@ -1,2 +1,2 @@' },
      ],
    });

    render(<DiffPage />);

    await user.click(screen.getByRole('tab', { name: /Text Diff/i }));

    await user.click(screen.getByLabelText(/Ignore whitespace/i));
    await user.click(screen.getByLabelText(/Ignore case/i));
    await user.selectOptions(screen.getByLabelText(/Context:/i), '1');

    fireEvent.change(screen.getByLabelText(/Original input/i), { target: { value: 'a\nb' } });
    fireEvent.change(screen.getByLabelText(/Modified input/i), { target: { value: 'a\nc' } });

    await user.click(screen.getByRole('button', { name: /Compare Text/i }));

    await waitFor(() => {
      expect(diffApi.diffText).toHaveBeenCalledWith({
        left: 'a\nb',
        right: 'a\nc',
        ignoreWhitespace: true,
        ignoreCase: true,
        contextLines: 1,
      });
    });

    expect(screen.getByText('+1 added')).toBeInTheDocument();
    expect(screen.getByText('-1 removed')).toBeInTheDocument();
    expect(screen.getByText('1 unchanged')).toBeInTheDocument();
  });

  it('displays error banner with field/line details and supports Python dict conversion', async () => {
    const user = userEvent.setup();
    const mockError = new diffApi.ApiError(400, 'Invalid JSON in left input', {
      timestamp: '2026-12-11T13:00:00Z',
      status: 400,
      error: 'Bad Request',
      code: 'INVALID_JSON_SYNTAX',
      message: 'Invalid JSON in left input: Unexpected single quote',
      path: '/api/v1/diff/json',
      details: [{ field: 'left', message: 'Unexpected single quote', line: 1, column: 2 }],
    });

    vi.mocked(diffApi.diffJson)
      .mockRejectedValueOnce(mockError)
      .mockResolvedValueOnce({
        identical: true,
        summary: { added: 0, removed: 0, changed: 0, totalChanges: 0 },
        changes: [],
        normalizedLeft: '{\n  "a": 1\n}',
        normalizedRight: '{\n  "a": 1\n}',
        lineDiff: {
          identical: true,
          summary: { added: 0, removed: 0, unchanged: 3, totalChunks: 0 },
          chunks: [],
          sideBySide: [],
          unified: [],
        },
      });

    render(<DiffPage />);

    fireEvent.change(screen.getByLabelText(/Original input/i), { target: { value: "{'a': 1}" } });
    fireEvent.change(screen.getByLabelText(/Modified input/i), { target: { value: '{"a": 1}' } });

    await user.click(screen.getByRole('button', { name: /Compare JSON/i }));

    await waitFor(() => {
      expect(screen.getByText(/Original \(Left\) Input Error/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Line 1, Col 2/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Convert to JSON & Compare/i }));

    await waitFor(() => {
      expect(screen.getByText(/Identical JSON objects/i)).toBeInTheDocument();
    });
  });
});
