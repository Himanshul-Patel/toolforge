import { useState, useRef, useMemo, type KeyboardEvent, type WheelEvent } from 'react';
import { formatJson, minifyJson, validateJson, ApiError } from '../api/json';
import { isLikelyPythonDict, pythonDictToJson } from '../utils/pythonDictToJson';
import { JsonTreeView } from '../components/JsonTreeView';

type ModeType = 'validate' | 'format' | 'minify';
type OutputViewType = 'code' | 'tree';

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
  const [activeMode, setActiveMode] = useState<ModeType>('validate');
  const [outputView, setOutputView] = useState<OutputViewType>('code');
  const [copiedInput, setCopiedInput] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingAction, setLoadingAction] = useState<ModeType | 'convert' | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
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
    setInfoNotice(null);
  };

  const handleModeChange = (mode: ModeType) => {
    setActiveMode(mode);
    setInfoNotice(null);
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

  const handleInputGutterWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (inputTextareaRef.current) {
      inputTextareaRef.current.scrollTop += e.deltaY;
    }
  };

  const handleOutputGutterWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (outputTextareaRef.current) {
      outputTextareaRef.current.scrollTop += e.deltaY;
    }
  };

  const scrollToPosition = (target: 'input' | 'output', position: 'top' | 'bottom') => {
    const ref = target === 'input' ? inputTextareaRef.current : outputTextareaRef.current;
    if (!ref) return;
    const top = position === 'top' ? 0 : ref.scrollHeight;
    ref.scrollTo({ top, behavior: 'smooth' });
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

  const handleProcess = () => {
    if (!input.trim()) {
      setInfoNotice(
        `Please enter or paste JSON into the input pane to ${activeMode}, or click "Load Sample".`
      );
      return;
    }

    if (activeMode === 'validate') {
      handleValidate();
    } else if (activeMode === 'format') {
      handleFormat();
    } else if (activeMode === 'minify') {
      handleMinify();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleProcess();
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
    setActiveMode('format');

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

  const activeJsonForTree = useMemo(() => {
    const source = output.trim() || (validationResult?.valid ? input.trim() : '');
    if (!source) return null;
    try {
      return { data: JSON.parse(source), error: null };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : 'Invalid JSON content',
      };
    }
  }, [output, validationResult, input]);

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

      {/* Top Toolbar / Mode Selector & Options */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        {/* Left: Mode Selection Tabs */}
        <div
          role="tablist"
          aria-label="JSON operations"
          className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'validate'}
            onClick={() => handleModeChange('validate')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-all ${
              activeMode === 'validate'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Validate
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'format'}
            onClick={() => handleModeChange('format')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-all ${
              activeMode === 'format'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Format
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'minify'}
            onClick={() => handleModeChange('minify')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-all ${
              activeMode === 'minify'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Minify
          </button>
        </div>

        {/* Right: Configurations & Secondary Controls */}
        <div className="flex flex-wrap items-center gap-4 text-sm">
          {/* Indent Selector (Only shown for Format mode) */}
          {activeMode === 'format' && (
            <>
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
            </>
          )}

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

      {/* Info Notice (e.g. Empty Input) */}
      {infoNotice && (
        <div className="p-3.5 rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 text-sm shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <svg
              className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                clipRule="evenodd"
              />
            </svg>
            <span>{infoNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setInfoNotice(null)}
            className="text-sky-600 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-200 text-xs font-semibold px-2 py-1 rounded"
          >
            Dismiss
          </button>
        </div>
      )}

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
        <div className="flex flex-col h-[520px] max-h-[520px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 shrink-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Input JSON
            </span>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {inputLines.length} {inputLines.length === 1 ? 'line' : 'lines'} ·{' '}
                {input.length.toLocaleString()} chars
              </span>
              {inputLines.length > 20 && (
                <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500 border-r border-slate-200 dark:border-slate-700 pr-2">
                  <button
                    type="button"
                    onClick={() => scrollToPosition('input', 'top')}
                    className="hover:text-indigo-600 dark:hover:text-indigo-400 px-1 py-0.5 rounded transition-colors"
                    title="Scroll to top of input"
                  >
                    ↑ Top
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => scrollToPosition('input', 'bottom')}
                    className="hover:text-indigo-600 dark:hover:text-indigo-400 px-1 py-0.5 rounded transition-colors"
                    title="Scroll to bottom of input"
                  >
                    ↓ Bottom
                  </button>
                </div>
              )}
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

          <div className="relative flex flex-1 min-h-0 h-full overflow-hidden font-mono text-sm">
            {/* Line Numbers Gutter */}
            <div
              ref={inputGutterRef}
              onWheel={handleInputGutterWheel}
              className="select-none py-4 px-2.5 min-w-[3rem] h-full max-h-full text-right bg-slate-100/50 dark:bg-slate-950/50 border-r border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 overflow-hidden shrink-0"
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
            <div className="relative flex-1 h-full max-h-full min-h-0 overflow-hidden">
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
                onChange={(e) => {
                  setInput(e.target.value);
                  if (infoNotice) setInfoNotice(null);
                }}
                onKeyDown={handleKeyDown}
                onScroll={handleInputScroll}
                placeholder="Paste or type JSON here..."
                wrap="off"
                spellCheck={false}
                className="relative z-10 w-full h-full max-h-full p-4 font-mono text-sm leading-6 bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 resize-none focus:outline-none editor-scroller"
              />
            </div>
          </div>
        </div>

        {/* Output Pane */}
        <div className="flex flex-col h-[520px] max-h-[520px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Output
              </span>

              {/* View Switcher: Code vs Tree */}
              <div
                role="tablist"
                aria-label="Output view modes"
                className="inline-flex p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={outputView === 'code'}
                  onClick={() => setOutputView('code')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer ${
                    outputView === 'code'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <svg
                    className="w-3 h-3"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="16 18 22 12 16 6" />
                    <polyline points="8 6 2 12 8 18" />
                  </svg>
                  <span>Code</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={outputView === 'tree'}
                  onClick={() => setOutputView('tree')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer ${
                    outputView === 'tree'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <svg
                    className="w-3 h-3"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="6" y1="3" x2="6" y2="15" />
                    <circle cx="18" cy="6" r="3" />
                    <circle cx="6" cy="18" r="3" />
                    <path d="M18 9a9 9 0 0 1-9 9" />
                  </svg>
                  <span>Tree</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {outputView === 'code' && (
                <>
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    {outputLines.length} {outputLines.length === 1 ? 'line' : 'lines'} ·{' '}
                    {output.length.toLocaleString()} chars
                  </span>
                  {outputLines.length > 20 && (
                    <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500 border-r border-slate-200 dark:border-slate-700 pr-2">
                      <button
                        type="button"
                        onClick={() => scrollToPosition('output', 'top')}
                        className="hover:text-indigo-600 dark:hover:text-indigo-400 px-1 py-0.5 rounded transition-colors"
                        title="Scroll to top of output"
                      >
                        ↑ Top
                      </button>
                      <span>·</span>
                      <button
                        type="button"
                        onClick={() => scrollToPosition('output', 'bottom')}
                        className="hover:text-indigo-600 dark:hover:text-indigo-400 px-1 py-0.5 rounded transition-colors"
                        title="Scroll to bottom of output"
                      >
                        ↓ Bottom
                      </button>
                    </div>
                  )}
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
                </>
              )}
            </div>
          </div>

          {/* Output Content: Code View or Tree View */}
          {outputView === 'code' ? (
            <div className="relative flex flex-1 min-h-0 h-full overflow-hidden font-mono text-sm bg-slate-50/50 dark:bg-slate-950/50">
              {/* Output Line Numbers Gutter */}
              <div
                ref={outputGutterRef}
                onWheel={handleOutputGutterWheel}
                className="select-none py-4 px-2.5 min-w-[3rem] h-full max-h-full text-right bg-slate-100/50 dark:bg-slate-950/50 border-r border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 overflow-hidden shrink-0"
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
                className="w-full h-full max-h-full p-4 font-mono text-sm leading-6 bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 resize-none focus:outline-none editor-scroller"
              />
            </div>
          ) : (
            <div className="flex-1 min-h-0 h-full overflow-hidden bg-white dark:bg-slate-900">
              {activeJsonForTree?.data !== null && activeJsonForTree?.data !== undefined ? (
                <JsonTreeView data={activeJsonForTree.data} />
              ) : activeJsonForTree?.error ? (
                <div className="flex flex-col items-center justify-center h-full p-6 text-center">
                  <span className="p-3 bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400 rounded-full mb-3">
                    <svg
                      className="w-5 h-5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                  </span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 text-sm">
                    Cannot render Tree View
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                    {activeJsonForTree.error}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full p-6 text-center text-slate-400 dark:text-slate-500">
                  <span className="p-3 bg-slate-100 dark:bg-slate-800 rounded-full mb-3 text-slate-400 dark:text-slate-500">
                    <svg
                      className="w-6 h-6"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <line x1="6" y1="3" x2="6" y2="15" />
                      <circle cx="18" cy="6" r="3" />
                      <circle cx="6" cy="18" r="3" />
                      <path d="M18 9a9 9 0 0 1-9 9" />
                    </svg>
                  </span>
                  <p className="font-medium text-slate-700 dark:text-slate-300 text-sm">
                    Tree View Ready
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                    Enter valid JSON and click Format, Minify, or Validate to explore it in this
                    interactive collapsible tree view.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Action Area: Centered Process Button */}
      <div className="flex justify-center pt-2">
        <button
          type="button"
          onClick={handleProcess}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-8 py-3 text-sm font-semibold rounded-xl text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isLoading && loadingAction === activeMode ? (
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
              <span>
                {activeMode === 'validate'
                  ? 'Validating...'
                  : activeMode === 'format'
                    ? 'Formatting...'
                    : 'Minifying...'}
              </span>
            </>
          ) : (
            <>
              {activeMode === 'validate' && (
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
              {activeMode === 'format' && (
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                  <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                  <line x1="12" y1="22.08" x2="12" y2="12" />
                </svg>
              )}
              {activeMode === 'minify' && (
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="4 14 10 14 10 20" />
                  <polyline points="20 10 14 10 14 4" />
                  <line x1="14" y1="10" x2="21" y2="3" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </svg>
              )}
              <span>
                {activeMode === 'validate'
                  ? 'Validate JSON'
                  : activeMode === 'format'
                    ? 'Format JSON'
                    : 'Minify JSON'}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
