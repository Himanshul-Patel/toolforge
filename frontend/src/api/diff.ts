import { ApiError, type ApiErrorResponse } from './json';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export interface TextDiffRequest {
  left: string;
  right: string;
  ignoreWhitespace?: boolean;
  ignoreCase?: boolean;
  contextLines?: number;
}

export interface DiffSummary {
  added: number;
  removed: number;
  unchanged: number;
  totalChunks: number;
}

export interface DiffChunk {
  type: 'INSERT' | 'DELETE' | 'CHANGE' | string;
  originalStartLine: number;
  originalLineCount: number;
  revisedStartLine: number;
  revisedLineCount: number;
  originalLines: string[];
  revisedLines: string[];
}

export interface DiffRow {
  type: 'EQUAL' | 'INSERT' | 'DELETE' | 'CHANGE' | string;
  leftLineNumber: number | null;
  rightLineNumber: number | null;
  leftText: string | null;
  rightText: string | null;
}

export interface UnifiedDiffLine {
  type: 'HUNK' | 'CONTEXT' | 'INSERT' | 'DELETE' | string;
  leftLineNumber: number | null;
  rightLineNumber: number | null;
  content: string;
}

export interface TextDiffResponse {
  identical: boolean;
  summary: DiffSummary;
  chunks: DiffChunk[];
  sideBySide: DiffRow[];
  unified: UnifiedDiffLine[];
}

export interface JsonDiffRequest {
  left: string;
  right: string;
  ignoreKeyOrder?: boolean;
  ignoreWhitespace?: boolean;
}

export interface JsonDiffSummary {
  added: number;
  removed: number;
  changed: number;
  totalChanges: number;
}

export interface JsonDiffChange {
  path: string;
  type: 'ADDED' | 'REMOVED' | 'CHANGED' | string;
  oldValue: unknown;
  newValue: unknown;
}

export interface JsonDiffResponse {
  identical: boolean;
  summary: JsonDiffSummary;
  changes: JsonDiffChange[];
  normalizedLeft: string;
  normalizedRight: string;
  lineDiff: TextDiffResponse;
}

async function handleDiffResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!response.ok) {
    if (isJson) {
      const errorJson = await response.json();
      const message =
        errorJson.message ||
        (errorJson.details && errorJson.details[0]?.message) ||
        `Request failed with status ${response.status}`;
      throw new ApiError(response.status, message, errorJson as ApiErrorResponse);
    }
    const text = await response.text();
    throw new ApiError(response.status, text || `Request failed with status ${response.status}`);
  }

  return response.json();
}

export async function diffText(request: TextDiffRequest): Promise<TextDiffResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/diff/text`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  return handleDiffResponse<TextDiffResponse>(response);
}

export async function diffJson(request: JsonDiffRequest): Promise<JsonDiffResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/diff/json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  return handleDiffResponse<JsonDiffResponse>(response);
}

export { ApiError };
