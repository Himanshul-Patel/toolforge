import { useState, useRef } from 'react';
import { formatJson, minifyJson, validateJson, ApiError } from '../api/json';
import { isLikelyPythonDict, pythonDictToJson } from '../utils/pythonDictToJson';

type ActionType = 'format' | 'minify' | 'validate';

interface ErrorDetails {
  message: string;
  line?: number | null;
  column?: number | null;
}

interface ValidationDetails {
  valid: boolean;
  message: string;
  line?: number | null;
  column?: number | null;
}

export default function JsonPage() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [indent, setIndent] = useState('2');
  const [sortKeys, setSortKeys] = useState(false);
  const [activeAction, setActiveAction] = useState<ActionType>('validate');
  const [copiedInput, setCopiedInput] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingAction, setLoadingAction] = useState<ActionType | 'convert' | null>(null);
  const [error, setError] = useState<ErrorDetails | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationDetails | null>(null);

  const inputTextareaRef = useRef<HTMLTextAreaElement>(null);
  const inputGutterRef = useRef<HTMLDivElement>(null);
  const inputHighlightRef = useRef<HTMLDivElement>(null);

  const outputTextareaRef = useRef<HTMLTextAreaElement>(null);
  const outputGutterRef = useRef<HTMLDivElement>(null);

  const resetStatus = () => {
    setError(null);
    setValidationResult(null);
  };

  const handleInputScroll = () => {
    if (inputTextareaRef.current) {
      const top = inputTextareaRef.current.scrollTop;
      if (inputGutterRef.current) {
        inputGutterRef.current.scrollTop = top;
      }
      if (inputHighlightRef.current) {
        inputHighlightRef.current.scrollTop = top;
      }
    }
  };

  const handleOutputScroll = () => {
    if (outputTextareaRef.current && outputGutterRef.current) {
      outputGutterRef.current.scrollTop = outputTextareaRef.current.scrollTop;
    }
  };

  const copyText = async (text: string): Promise<boolean> => {
    if (!text) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }

    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      textArea.style.left = '-999999px';
      document.body.appendChild(textArea);
      textArea.select();
      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);
      return successful;
    } catch {
      return false;
    }
  };

  const handleCopyInput = async () => {
    if (!input) return;
    const ok = await copyText(input);
    if (ok) {
      setCopiedInput(true);
      setTimeout(() => setCopiedInput(false), 2000);
    }
  };

  const handleCopyOutput = async () => {
    if (!output) return;
    const ok = await copyText(output);
    if (ok) {
      setCopiedOutput(true);
      setTimeout(() => setCopiedOutput(false), 2000);
    }
  };

  const jumpToLine = (line: number, column?: number | null) => {
    if (!inputTextareaRef.current) return;
    const textarea = inputTextareaRef.current;
    const lines = input.split('\n');
    if (line < 1 || line > lines.length) return;

    let charOffset = 0;
    for (let i = 0; i < line - 1; i++) {
      charOffset += lines[i].length + 1; // +1 for '\n'
    }
    const lineLength = lines[line - 1].length;
    const targetCol = column && column > 0 ? Math.min(column - 1, lineLength) : 0;
    const selectionStart = charOffset + targetCol;
    const selectionEnd = charOffset + lineLength;

    textarea.focus();
    textarea.setSelectionRange(selectionStart, selectionEnd);

    // Center the target line in view
    const lineHeight = 24; // 1.5rem = 24px
    const targetScrollTop = Math.max(
      0,
      (line - 1) * lineHeight - textarea.clientHeight / 2 + lineHeight
    );
    textarea.scrollTop = targetScrollTop;
    if (inputGutterRef.current) inputGutterRef.current.scrollTop = targetScrollTop;
    if (inputHighlightRef.current) inputHighlightRef.current.scrollTop = targetScrollTop;
  };

  const getErrorSnippet = (line: number, column?: number | null) => {
    const lines = input.split('\n');
    if (line < 1 || line > lines.length) return null;
    const lineText = lines[line - 1];
    const colIndex = column && column > 0 ? column - 1 : 0;
    const pointerSpaces = ' '.repeat(Math.max(0, colIndex));
    return {
      lineText,
      pointer: `${pointerSpaces}^`,
    };
  };

  const handleFormat = async () => {
    setActiveAction('format');
    if (!input.trim()) {
      setError({ message: 'Please provide JSON input to format.' });
      setValidationResult(null);
      return;
    }

    resetStatus();
    setIsLoading(true);
    setLoadingAction('format');

    try {
      const response = await formatJson({
        input,
        indent,
        sortKeys,
      });
      setOutput(response.result);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errorResponse?.details?.[0]) {
        const detail = err.errorResponse.details[0];
        setError({
          message: detail.message,
          line: detail.line,
          column: detail.column,
        });
        if (detail.line) {
          jumpToLine(detail.line, detail.column);
        }
      } else if (err instanceof Error) {
        setError({ message: err.message });
      } else {
        setError({ message: 'An unexpected error occurred while formatting JSON.' });
      }
    } finally {
      setIsLoading(false);
      setLoadingAction(null);
    }
  };

  const handleMinify = async () => {
    setActiveAction('minify');
    if (!input.trim()) {
      setError({ message: 'Please provide JSON input to minify.' });
      setValidationResult(null);
      return;
    }

    resetStatus();
    setIsLoading(true);
    setLoadingAction('minify');

    try {
      const response = await minifyJson({ input });
      setOutput(response.result);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errorResponse?.details?.[0]) {
        const detail = err.errorResponse.details[0];
        setError({
          message: detail.message,
          line: detail.line,
          column: detail.column,
        });
        if (detail.line) {
          jumpToLine(detail.line, detail.column);
        }
      } else if (err instanceof Error) {
        setError({ message: err.message });
      } else {
        setError({ message: 'An unexpected error occurred while minifying JSON.' });
      }
    } finally {
      setIsLoading(false);
      setLoadingAction(null);
    }
  };

  const handleValidate = async () => {
    setActiveAction('validate');
    if (!input.trim()) {
      setError({ message: 'Please provide JSON input to validate.' });
      setValidationResult(null);
      return;
    }

    resetStatus();
    setIsLoading(true);
    setLoadingAction('validate');

    try {
      const response = await validateJson({ input });
      setValidationResult({
        valid: response.valid,
        message: response.message,
        line: response.line,
        column: response.column,
      });
      if (!response.valid && response.line) {
        jumpToLine(response.line, response.column);
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError({ message: err.message });
      } else if (err instanceof Error) {
        setError({ message: err.message });
      } else {
        setError({ message: 'An unexpected error occurred while validating JSON.' });
      }
    } finally {
      setIsLoading(false);
      setLoadingAction(null);
    }
  };

  const handleLoadSample = () => {
    const sample = JSON.stringify(
      {
        tool: 'ToolForge',
        version: 1.0,
        features: ['Format', 'Minify', 'Validate'],
        meta: {
          author: 'Himanshul Patel',
          license: 'MIT',
          active: true,
        },
      },
      null,
      2
    );
    setInput(sample);
    setOutput('');
    resetStatus();
  };

  const handleClear = () => {
    setInput('');
    setOutput('');
    resetStatus();
  };

  const handleConvertPythonDict = async () => {
    const converted = pythonDictToJson(input);
    setInput(converted);
    resetStatus();
    setIsLoading(true);
    setLoadingAction('convert');
    setActiveAction('format');

    try {
      const response = await formatJson({
        input: converted,
        indent,
        sortKeys,
      });
      setOutput(response.result);
      setValidationResult({
        valid: true,
        message: 'Successfully converted Python dictionary to valid JSON!',
        line: null,
        column: null,
      });
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errorResponse?.details?.[0]) {
        const detail = err.errorResponse.details[0];
        setError({
          message: `Converted from Python dict, but formatting failed: ${detail.message}`,
          line: detail.line,
          column: detail.column,
        });
      } else if (err instanceof Error) {
        setError({
          message: `Converted from Python dict, but formatting failed: ${err.message}`,
        });
      }
    } finally {
      setIsLoading(false);
      setLoadingAction(null);
    }
  };

  const activeError: ErrorDetails | null = error
    ? error
    : validationResult && !validationResult.valid
      ? {
          message: validationResult.message,
          line: validationResult.line,
          column: validationResult.column,
        }
      : null;

  const errorLine = activeError?.line ?? null;
  const errorColumn = activeError?.column ?? null;
  const errorSnippet = errorLine ? getErrorSnippet(errorLine, errorColumn) : null;
  const isPythonDict = Boolean(activeError && isLikelyPythonDict(input));

  const inputLines = input.length > 0 ? input.split('\n') : [''];
  const outputLines = output.length > 0 ? output.split('\n') : [''];

  const getButtonClass = (action: ActionType) => {
    const isActive = activeAction === action;
    return `px-4 py-2 text-sm font-medium rounded-lg transition-all inline-flex items-center gap-1.5 ${
      isActive
        ? 'text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 shadow-sm'
        : 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:bg-slate-300 dark:active:bg-slate-600'
    } disabled:opacity-50 disabled:cursor-not-allowed`;
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          JSON Formatter & Validator
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Format, minify, and validate JSON data with configurable indentation and key sorting.
        </p>
      </div>

      {/* Toolbar / Options */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleValidate}
            disabled={isLoading}
            className={getButtonClass('validate')}
          >
            {loadingAction === 'validate' ? (
              <>
                <svg className="animate-spin -ml-0.5 h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                <span>Validating...</span>
              </>
            ) : (
              <span>Validate</span>
            )}
          </button>
          <button
            type="button"
            onClick={handleFormat}
            disabled={isLoading}
            className={getButtonClass('format')}
          >
            {loadingAction === 'format' ? (
              <>
                <svg className="animate-spin -ml-0.5 h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                <span>Formatting...</span>
              </>
            ) : (
              <span>Format</span>
            )}
          </button>
          <button
            type="button"
            onClick={handleMinify}
            disabled={isLoading}
            className={getButtonClass('minify')}
          >
            {loadingAction === 'minify' ? (
              <>
                <svg className="animate-spin -ml-0.5 h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                <span>Minifying...</span>
              </>
            ) : (
              <span>Minify</span>
            )}
          </button>
        </div>

        {/* Configurations & Secondary Controls */}
        <div className="flex flex-wrap items-center gap-4 text-sm">
          {/* Indent Selector */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="indent-select"
              className="font-medium text-slate-700 dark:text-slate-300"
            >
              Indent:
            </label>
            <select
              id="indent-select"
              value={indent}
              onChange={(e) => setIndent(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="2">2 spaces</option>
              <option value="4">4 spaces</option>
              <option value="tab">Tabs</option>
            </select>
          </div>

          {/* Sort Keys Checkbox */}
          <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={sortKeys}
              onChange={(e) => setSortKeys(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
            Sort keys
          </label>

          {/* Quick Tools */}
          <div className="flex items-center gap-2 border-l border-slate-200 dark:border-slate-700 pl-4">
            <button
              type="button"
              onClick={handleLoadSample}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Load Sample
            </button>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <button
              type="button"
              onClick={handleClear}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400"
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      {/* Active Error Banner with Line, Column, and Code Snippet */}
      {activeError && (
        <div className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 text-sm shadow-sm flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <svg
                className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="font-bold text-red-900 dark:text-red-100">Invalid JSON Syntax</span>
              {errorLine && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-red-200 dark:bg-red-900/80 text-red-900 dark:text-red-100">
                  Line {errorLine}
                  {errorColumn ? `, Col ${errorColumn}` : ''}
                </span>
              )}
            </div>

            {errorLine && (
              <button
                type="button"
                onClick={() => jumpToLine(errorLine, errorColumn)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-white dark:bg-slate-900 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/70 transition-colors shadow-2xs"
              >
                <span>Jump to Line {errorLine}</span>
                <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            )}
          </div>

          <div className="text-sm font-medium text-red-800 dark:text-red-200 break-words">
            {activeError.message}
          </div>

          {errorSnippet && (
            <div className="p-3 rounded-lg bg-red-100/80 dark:bg-red-950/80 font-mono text-xs overflow-x-auto border border-red-200 dark:border-red-900/60">
              <div className="flex">
                <span className="text-slate-400 dark:text-slate-500 select-none pr-3 border-r border-red-200 dark:border-red-800">
                  {errorLine}
                </span>
                <span className="pl-3 text-red-900 dark:text-red-100 whitespace-pre">
                  {errorSnippet.lineText}
                </span>
              </div>
              <div className="flex select-none">
                <span className="text-transparent pr-3 border-r border-transparent">
                  {' '.repeat(String(errorLine).length)}
                </span>
                <span className="pl-3 text-red-600 dark:text-red-400 font-bold whitespace-pre">
                  {errorSnippet.pointer}
                </span>
              </div>
            </div>
          )}

          {isPythonDict && (
            <div className="mt-1 pt-3 border-t border-red-200 dark:border-red-900/60 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-red-800 dark:text-red-200 flex items-center gap-1.5 font-medium">
                <span>💡</span>
                <span>Detected Python dictionary syntax (single quotes, True/False/None).</span>
              </span>
              <button
                type="button"
                onClick={handleConvertPythonDict}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 transition-colors shadow-sm disabled:opacity-50"
              >
                {loadingAction === 'convert' ? (
                  <>
                    <svg
                      className="animate-spin -ml-0.5 h-3.5 w-3.5 text-white"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    <span>Converting...</span>
                  </>
                ) : (
                  <span>Convert to JSON & Format</span>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Success Banner when Validation Passes */}
      {!activeError && validationResult?.valid && (
        <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-sm flex items-center gap-2 shadow-sm">
          <svg
            className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
          <span className="font-bold">Valid JSON:</span>
          <span>{validationResult.message}</span>
        </div>
      )}

      {/* Editor Grid: Input and Output Panes with Line Numbers and Highlighting */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Input Pane */}
        <div className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Input JSON
            </span>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {inputLines.length} {inputLines.length === 1 ? 'line' : 'lines'} ·{' '}
                {input.length.toLocaleString()} chars
              </span>
              <button
                type="button"
                onClick={handleCopyInput}
                disabled={!input}
                aria-label="Copy input to clipboard"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                title="Copy entire input body"
              >
                {copiedInput ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Copied!</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    <span>Copy</span>
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="relative flex flex-1 h-[460px] overflow-hidden font-mono text-sm">
            {/* Line Numbers Gutter */}
            <div
              ref={inputGutterRef}
              className="select-none py-4 px-2.5 min-w-[3rem] text-right bg-slate-100/50 dark:bg-slate-950/50 border-r border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 overflow-hidden shrink-0"
              aria-hidden="true"
            >
              {inputLines.map((_, i) => {
                const lineNum = i + 1;
                const isError = errorLine === lineNum;
                return (
                  <div
                    key={lineNum}
                    onClick={() => jumpToLine(lineNum)}
                    title={isError ? `Error on line ${lineNum}` : `Jump to line ${lineNum}`}
                    className={`h-6 leading-6 text-xs cursor-pointer transition-colors ${
                      isError
                        ? 'text-red-600 dark:text-red-400 font-bold bg-red-100 dark:bg-red-950/80 px-1 rounded -mx-1'
                        : 'hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    {lineNum}
                  </div>
                );
              })}
            </div>

            {/* Editor Area with Background Line Highlights */}
            <div className="relative flex-1 h-full overflow-hidden">
              <div
                ref={inputHighlightRef}
                className="absolute inset-0 pointer-events-none py-4 px-4 overflow-hidden"
                aria-hidden="true"
              >
                {inputLines.map((_, i) => {
                  const lineNum = i + 1;
                  const isError = errorLine === lineNum;
                  return (
                    <div
                      key={lineNum}
                      className={`h-6 leading-6 w-full ${
                        isError
                          ? 'bg-red-500/15 dark:bg-red-500/25 -mx-4 px-4 border-l-2 border-red-500'
                          : ''
                      }`}
                    />
                  );
                })}
              </div>

              <textarea
                ref={inputTextareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onScroll={handleInputScroll}
                placeholder="Paste or type JSON here..."
                wrap="off"
                spellCheck={false}
                className="relative z-10 w-full h-full p-4 font-mono text-sm leading-6 bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 resize-none focus:outline-none overflow-auto"
              />
            </div>
          </div>
        </div>

        {/* Output Pane */}
        <div className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Output
            </span>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {outputLines.length} {outputLines.length === 1 ? 'line' : 'lines'} ·{' '}
                {output.length.toLocaleString()} chars
              </span>
              <button
                type="button"
                onClick={handleCopyOutput}
                disabled={!output}
                aria-label="Copy output to clipboard"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                title="Copy entire output body"
              >
                {copiedOutput ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Copied!</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    <span>Copy</span>
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="relative flex flex-1 h-[460px] overflow-hidden font-mono text-sm bg-slate-50/50 dark:bg-slate-950/50">
            {/* Output Line Numbers Gutter */}
            <div
              ref={outputGutterRef}
              className="select-none py-4 px-2.5 min-w-[3rem] text-right bg-slate-100/50 dark:bg-slate-950/50 border-r border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 overflow-hidden shrink-0"
              aria-hidden="true"
            >
              {outputLines.map((_, i) => (
                <div key={i + 1} className="h-6 leading-6 text-xs">
                  {i + 1}
                </div>
              ))}
            </div>

            <textarea
              ref={outputTextareaRef}
              value={output}
              readOnly
              onScroll={handleOutputScroll}
              placeholder="Result will appear here after formatting or minifying..."
              wrap="off"
              spellCheck={false}
              className="w-full h-full p-4 font-mono text-sm leading-6 bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 resize-none focus:outline-none overflow-auto"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
