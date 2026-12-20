import { ApiError, type ApiErrorResponse } from './json';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
] as const;

export const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.pdf'] as const;

export interface Base64TextRequest {
  input: string;
  urlSafe?: boolean;
}

export interface Base64TextResponse {
  result: string;
  urlSafe: boolean;
}

export interface Base64FileEncodeResponse {
  base64: string;
  dataUri: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  fileName: string;
}

export interface DecodedFileResult {
  blob: Blob;
  mimeType: string;
  extension: string;
}

export function mimeToExtension(mimeType: string): string {
  const normalized = mimeType.split(';')[0].trim().toLowerCase();
  switch (normalized) {
    case 'image/png':
      return 'png';
    case 'image/jpeg':
      return 'jpg';
    case 'image/gif':
      return 'gif';
    case 'image/webp':
      return 'webp';
    case 'application/pdf':
      return 'pdf';
    default:
      return 'bin';
  }
}

export function validateUploadFile(file: File): string | null {
  if (file.size === 0) {
    return 'Selected file is empty.';
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return `File is too large (${sizeMb} MB). Maximum allowed size is 5.00 MB.`;
  }

  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime =
    file.type !== '' && (ALLOWED_MIME_TYPES as readonly string[]).includes(file.type.toLowerCase());

  if (!hasAllowedMime && !hasAllowedExt) {
    return 'Unsupported file type. Please choose a PNG, JPEG, GIF, WebP image, or PDF file.';
  }

  return null;
}

async function parseError(response: Response): Promise<ApiError> {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const errorJson = await response.json();
    const message =
      errorJson.message ||
      (errorJson.details && errorJson.details[0]?.message) ||
      `Request failed with status ${response.status}`;
    return new ApiError(response.status, message, errorJson as ApiErrorResponse);
  }
  const text = await response.text();
  return new ApiError(response.status, text || `Request failed with status ${response.status}`);
}

export async function encodeBase64Text(request: Base64TextRequest): Promise<Base64TextResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/base64/text/encode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function decodeBase64Text(request: Base64TextRequest): Promise<Base64TextResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/base64/text/decode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function encodeFileToBase64(file: File): Promise<Base64FileEncodeResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}/api/v1/base64/image/encode`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function decodeBase64ToFile(input: string): Promise<DecodedFileResult> {
  const response = await fetch(`${API_BASE_URL}/api/v1/base64/image/decode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input }),
  });

  if (!response.ok) {
    throw await parseError(response);
  }

  const blob = await response.blob();
  const contentType = (response.headers.get('content-type') || blob.type || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const mimeType = contentType || 'application/octet-stream';

  return {
    blob,
    mimeType,
    extension: mimeToExtension(mimeType),
  };
}

export { ApiError };
