import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ApiError,
  decodeBase64Text,
  decodeBase64ToFile,
  encodeBase64Text,
  encodeFileToBase64,
  validateUploadFile,
  type Base64FileEncodeResponse,
} from '../api/base64';

type ActiveTab = 'text' | 'encode-file' | 'decode-file';
type OutputFormat = 'data-uri' | 'raw';

const SAMPLE_TEXT = 'ToolForge — Base64 UTF-8 demo 🚀';
const SAMPLE_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Base64Page() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('text');

  // Text tab state (preserved across tab switches)
  const [textInput, setTextInput] = useState('');
  const [textOutput, setTextOutput] = useState('');
  const [urlSafe, setUrlSafe] = useState(false);
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [textCopied, setTextCopied] = useState(false);

  // File -> Base64 tab state
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [encodeLoading, setEncodeLoading] = useState(false);
  const [encodeError, setEncodeError] = useState<string | null>(null);
  const [encodeResult, setEncodeResult] = useState<Base64FileEncodeResponse | null>(null);
  const [encodePreviewUrl, setEncodePreviewUrl] = useState<string | null>(null);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('data-uri');
  const [fileCopied, setFileCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Base64 -> File tab state
  const [decodeInput, setDecodeInput] = useState('');
  const [decodeLoading, setDecodeLoading] = useState(false);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const [decodedMeta, setDecodedMeta] = useState<{
    mimeType: string;
    extension: string;
    sizeBytes: number;
  } | null>(null);
  const [decodedPreviewUrl, setDecodedPreviewUrl] = useState<string | null>(null);

  // Clean up object URLs on change / unmount
  useEffect(() => {
    return () => {
      if (encodePreviewUrl) URL.revokeObjectURL(encodePreviewUrl);
    };
  }, [encodePreviewUrl]);

  useEffect(() => {
    return () => {
      if (decodedPreviewUrl) URL.revokeObjectURL(decodedPreviewUrl);
    };
  }, [decodedPreviewUrl]);

  const extractErrorMessage = (err: unknown, fallback: string): string => {
    if (err instanceof ApiError && err.errorResponse?.message) {
      return err.errorResponse.message;
    }
    if (err instanceof Error) return err.message;
    return fallback;
  };

  const handleCopy = async (value: string, setFlag: (val: boolean) => void) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setFlag(true);
      setTimeout(() => setFlag(false), 1500);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  // --- Text Tab Handlers ---
  const handleTextEncode = async () => {
    setTextError(null);
    if (!textInput) {
      setTextError('Please enter text to encode.');
      return;
    }
    setTextLoading(true);
    try {
      const res = await encodeBase64Text({ input: textInput, urlSafe });
      setTextOutput(res.result);
    } catch (err) {
      setTextOutput('');
      setTextError(extractErrorMessage(err, 'Failed to encode text.'));
    } finally {
      setTextLoading(false);
    }
  };

  const handleTextDecode = async () => {
    setTextError(null);
    if (!textInput.trim()) {
      setTextError('Please enter Base64 text to decode.');
      return;
    }
    setTextLoading(true);
    try {
      const res = await decodeBase64Text({ input: textInput, urlSafe });
      setTextOutput(res.result);
    } catch (err) {
      setTextOutput('');
      setTextError(extractErrorMessage(err, 'Failed to decode Base64 text.'));
    } finally {
      setTextLoading(false);
    }
  };

  const handleTextSwap = () => {
    setTextInput(textOutput);
    setTextOutput(textInput);
    setTextError(null);
  };

  // --- File -> Base64 Handlers ---
  const processSelectedFile = async (file: File) => {
    setEncodeError(null);
    setEncodeResult(null);
    setSelectedFileName(file.name);

    const validationError = validateUploadFile(file);
    if (validationError) {
      if (encodePreviewUrl) {
        URL.revokeObjectURL(encodePreviewUrl);
        setEncodePreviewUrl(null);
      }
      setEncodeError(validationError);
      return;
    }

    const nextPreview = URL.createObjectURL(file);
    setEncodePreviewUrl(nextPreview);

    setEncodeLoading(true);
    try {
      const res = await encodeFileToBase64(file);
      setEncodeResult(res);
    } catch (err) {
      setEncodeResult(null);
      setEncodeError(extractErrorMessage(err, 'Failed to encode file to Base64.'));
    } finally {
      setEncodeLoading(false);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
    // Reset so selecting the same file again re-triggers onChange
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  };

  const handleClearEncodeFile = () => {
    setSelectedFileName(null);
    setEncodeResult(null);
    setEncodeError(null);
    setEncodePreviewUrl(null);
  };

  const encodedOutputValue = encodeResult
    ? outputFormat === 'data-uri'
      ? encodeResult.dataUri
      : encodeResult.base64
    : '';

  // --- Base64 -> File Handlers ---
  const handleDecodeFile = async () => {
    setDecodeError(null);
    setDecodedMeta(null);

    if (!decodeInput.trim()) {
      setDecodeError('Please paste raw Base64 or a data URI.');
      return;
    }

    setDecodeLoading(true);
    try {
      const res = await decodeBase64ToFile(decodeInput);
      const url = URL.createObjectURL(res.blob);
      setDecodedPreviewUrl(url);
      setDecodedMeta({
        mimeType: res.mimeType,
        extension: res.extension,
        sizeBytes: res.blob.size,
      });
    } catch (err) {
      setDecodedPreviewUrl(null);
      setDecodeError(extractErrorMessage(err, 'Failed to decode Base64 file.'));
    } finally {
      setDecodeLoading(false);
    }
  };

  const handleDownloadDecoded = () => {
    if (!decodedPreviewUrl || !decodedMeta) return;
    const anchor = document.createElement('a');
    anchor.href = decodedPreviewUrl;
    anchor.download = `decoded.${decodedMeta.extension}`;
    anchor.click();
  };

  const handleDownloadEncodedText = () => {
    if (!encodedOutputValue || !encodeResult) return;
    const blob = new Blob([encodedOutputValue], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${encodeResult.fileName}.base64.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const renderFilePreview = (url: string, mimeType: string, altText: string) => {
    if (mimeType === 'application/pdf') {
      return (
        <iframe
          src={url}
          title={altText}
          className="w-full h-72 rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
        />
      );
    }
    return (
      <div className="flex items-center justify-center p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60">
        <img
          src={url}
          alt={altText}
          className="max-h-64 max-w-full object-contain rounded shadow-xs"
        />
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Base64 &amp; File Converter
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Encode and decode UTF-8 text, images (PNG, JPEG, GIF, WebP), and PDFs with magic-byte
          validation (max 5 MB).
        </p>
      </div>

      {/* Tab Bar */}
      <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <div
          role="tablist"
          aria-label="Base64 tool mode"
          className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60 gap-1"
        >
          {(
            [
              { id: 'text', label: 'Text' },
              { id: 'encode-file', label: 'Image / PDF to Base64' },
              { id: 'decode-file', label: 'Base64 to Image / PDF' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 font-semibold shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: Text */}
      {activeTab === 'text' && (
        <div className="space-y-4">
          {textError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 text-sm font-medium"
            >
              {textError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm text-sm">
            <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={urlSafe}
                onChange={(e) => setUrlSafe(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"
              />
              URL-safe Base64
            </label>

            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  setTextInput(SAMPLE_TEXT);
                  setTextError(null);
                }}
                className="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Load Sample
              </button>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <button
                type="button"
                onClick={handleTextSwap}
                className="text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
              >
                Swap
              </button>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <button
                type="button"
                onClick={() => {
                  setTextInput('');
                  setTextOutput('');
                  setTextError(null);
                }}
                className="text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Input
                </span>
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  {textInput.length.toLocaleString()} chars
                </span>
              </div>
              <textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Enter plain text or Base64 string..."
                aria-label="Text input"
                spellCheck={false}
                className="w-full h-60 p-4 font-mono text-sm leading-6 bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 resize-none focus:outline-none"
              />
            </div>

            <div className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Output
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(textOutput, setTextCopied)}
                  disabled={!textOutput}
                  className="px-2 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {textCopied ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <textarea
                value={textOutput}
                readOnly
                placeholder="Result will appear here..."
                aria-label="Text output"
                spellCheck={false}
                className="w-full h-60 p-4 font-mono text-sm leading-6 bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 resize-none focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={handleTextEncode}
              disabled={textLoading}
              className="px-6 py-2.5 text-sm font-semibold rounded-xl text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {textLoading ? 'Working...' : 'Encode to Base64'}
            </button>
            <button
              type="button"
              onClick={handleTextDecode}
              disabled={textLoading}
              className="px-6 py-2.5 text-sm font-semibold rounded-xl text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 disabled:opacity-50 cursor-pointer"
            >
              {textLoading ? 'Working...' : 'Decode from Base64'}
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Image / PDF -> Base64 */}
      {activeTab === 'encode-file' && (
        <div className="space-y-4">
          {encodeError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 text-sm font-medium"
            >
              {encodeError}
            </div>
          )}

          {/* Drag-and-drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            aria-label="Upload image or PDF file"
            className={`p-8 rounded-xl border-2 border-dashed text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp,application/pdf,.png,.jpg,.jpeg,.gif,.webp,.pdf"
              onChange={handleFileInputChange}
              aria-label="File picker"
              className="hidden"
            />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {encodeLoading
                ? 'Encoding file...'
                : selectedFileName
                  ? `Selected: ${selectedFileName}`
                  : 'Drag & drop an image or PDF here, or click to browse'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Supported: PNG, JPEG, GIF, WebP, PDF · Max size 5 MB
            </p>
          </div>

          {(encodeResult || encodePreviewUrl) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Preview Card */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    Preview
                  </span>
                  <button
                    type="button"
                    onClick={handleClearEncodeFile}
                    className="text-xs text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>

                {encodePreviewUrl &&
                  renderFilePreview(
                    encodePreviewUrl,
                    encodeResult?.mimeType ||
                      (selectedFileName?.toLowerCase().endsWith('.pdf')
                        ? 'application/pdf'
                        : 'image/png'),
                    selectedFileName || 'Uploaded file preview'
                  )}

                {encodeResult && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-medium">
                      {encodeResult.mimeType}
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {formatBytes(encodeResult.sizeBytes)}
                    </span>
                  </div>
                )}
              </div>

              {/* Base64 Output Card */}
              <div className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50">
                  <div className="inline-flex p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => setOutputFormat('data-uri')}
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                        outputFormat === 'data-uri'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Data URI
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutputFormat('raw')}
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                        outputFormat === 'raw'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Raw Base64
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadEncodedText}
                      disabled={!encodedOutputValue}
                      className="px-2 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-40 cursor-pointer"
                    >
                      Download .txt
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(encodedOutputValue, setFileCopied)}
                      disabled={!encodedOutputValue}
                      className="px-2 py-1 text-xs font-medium rounded-md text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 disabled:opacity-40 cursor-pointer"
                    >
                      {fileCopied ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                </div>

                <textarea
                  value={encodedOutputValue}
                  readOnly
                  aria-label="Encoded file Base64 output"
                  placeholder={encodeLoading ? 'Encoding...' : 'Encoded Base64 will appear here...'}
                  className="w-full h-72 p-4 font-mono text-xs leading-5 bg-transparent text-slate-900 dark:text-slate-100 resize-none focus:outline-none break-all"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Base64 -> Image / PDF */}
      {activeTab === 'decode-file' && (
        <div className="space-y-4">
          {decodeError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 text-sm font-medium"
            >
              {decodeError}
            </div>
          )}

          <div className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Base64 or Data URI Input
              </span>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setDecodeInput(SAMPLE_PNG_DATA_URI);
                    setDecodeError(null);
                  }}
                  className="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  Load Sample PNG
                </button>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <button
                  type="button"
                  onClick={() => {
                    setDecodeInput('');
                    setDecodeError(null);
                    setDecodedMeta(null);
                    setDecodedPreviewUrl(null);
                  }}
                  className="text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
            <textarea
              value={decodeInput}
              onChange={(e) => setDecodeInput(e.target.value)}
              placeholder="Paste raw Base64 or data:image/png;base64,... / data:application/pdf;base64,..."
              aria-label="Base64 file input"
              spellCheck={false}
              className="w-full h-44 p-4 font-mono text-xs leading-5 bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 resize-none focus:outline-none"
            />
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleDecodeFile}
              disabled={decodeLoading}
              className="px-7 py-2.5 text-sm font-semibold rounded-xl text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {decodeLoading ? 'Decoding...' : 'Decode File'}
            </button>
          </div>

          {decodedPreviewUrl && decodedMeta && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold">
                    {decodedMeta.mimeType}
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {formatBytes(decodedMeta.sizeBytes)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadDecoded}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
                >
                  Download decoded.{decodedMeta.extension}
                </button>
              </div>

              {renderFilePreview(
                decodedPreviewUrl,
                decodedMeta.mimeType,
                `Decoded ${decodedMeta.extension.toUpperCase()} preview`
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
