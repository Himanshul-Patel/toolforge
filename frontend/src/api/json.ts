const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export interface JsonFormatRequest {
  input: string;
  indent?: string;
  sortKeys?: boolean;
}

export interface JsonFormatResponse {
  result: string;
}

export interface JsonMinifyRequest {
  input: string;
}

export interface JsonMinifyResponse {
  result: string;
}

export interface JsonValidateRequest {
  input: string;
}

export interface JsonValidateResponse {
  valid: boolean;
  line: number | null;
  column: number | null;
  message: string;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
  line?: number;
  column?: number;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  code: string;
  message: string;
  path: string;
  details?: ApiErrorDetail[];
}

export class ApiError extends Error {
  status: number;
  errorResponse?: ApiErrorResponse;

  constructor(status: number, message: string, errorResponse?: ApiErrorResponse) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorResponse = errorResponse;
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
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

export async function formatJson(request: JsonFormatRequest): Promise<JsonFormatResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/json/format`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  return handleResponse<JsonFormatResponse>(response);
}

export async function minifyJson(request: JsonMinifyRequest): Promise<JsonMinifyResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/json/minify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  return handleResponse<JsonMinifyResponse>(response);
}

export async function validateJson(request: JsonValidateRequest): Promise<JsonValidateResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/json/validate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await response.json();
    // /validate returns HTTP 200 on valid, HTTP 400 with JsonValidateResponse on syntax error,
    // or standard ApiErrorResponse on validation constraint failure / size limit.
    if ('valid' in data) {
      return data as JsonValidateResponse;
    }
    const message = data.message || `Validation request failed with status ${response.status}`;
    throw new ApiError(response.status, message, data as ApiErrorResponse);
  }

  if (!response.ok) {
    throw new ApiError(response.status, `Validation request failed with status ${response.status}`);
  }

  return response.json();
}
