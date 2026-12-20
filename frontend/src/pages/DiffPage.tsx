import { useState, useRef, type KeyboardEvent, type WheelEvent } from 'react';
import {
  diffJson,
  diffText,
  ApiError,
  type JsonDiffResponse,
  type TextDiffResponse,
} from '../api/diff';
import { isLikelyPythonDict, pythonDictToJson } from '../utils/pythonDictToJson';
import { DiffSideBySideView } from '../components/DiffSideBySideView';
import { DiffUnifiedView } from '../components/DiffUnifiedView';
import { JsonStructuralDiffView } from '../components/JsonStructuralDiffView';

type DiffMode = 'json' | 'text';
type ResultView = 'paths' | 'side-by-side' | 'unified';

interface DiffErrorState {
  message: string;
  field?: string | null;
  line?: number | null;
  column?: number | null;
}

const SAMPLE_LEFT_JSON = JSON.stringify(
  {
    service: 'ToolForge',
    version: '1.0.0',
    user: {
      name: 'Alice',
      address: {
        city: 'Mumbai',
        zip: '400001',
      },
    },
    features: ['json', 'diff'],
    legacyMode: true,
  },
  null,
  2
);

const SAMPLE_RIGHT_JSON = JSON.stringify(
  {
    version: '1.1.0',
    service: 'ToolForge',
    features: ['json', 'diff', 'base64'],
    user: {
      name: 'Alice',
      address: {
        city: 'Pune',
        zip: '400001',
        country: 'IN',
      },
    },
  },
  null,
  2
);

const SAMPLE_LEFT_TEXT = [
  'server.port=8080',
  'app.name=ToolForge',
  'app.env=staging',
  'cache.enabled=false',
  'logging.level=INFO',
].join('\n');

const SAMPLE_RIGHT_TEXT = [
  'server.port=8080',
  'app.name=ToolForge',
  'app.env=production',
  'cache.enabled=true',
  'cache.ttl=300',
  'logging.level=INFO',
].join('\n');

export default function DiffPage() {
  const [mode, setMode] = useState<DiffMode>('json');
  const [resultView, setResultView] = useState<ResultView>('side-by-side');

  const [leftInput, setLeftInput] = useState('');
  const [rightInput, setRightInput] = useState('');

  // JSON diff options
  const [jsonIgnoreKeyOrder, setJsonIgnoreKeyOrder] = useState(true);
  const [jsonIgnoreWhitespace, setJsonIgnoreWhitespace] = useState(true);
  const [lastJsonOptions, setLastJsonOptions] = useState({
    ignoreKeyOrder: true,
    ignoreWhitespace: true,
  });

  // Text diff options (P3-02)
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [contextLines, setContextLines] = useState(3);

  const [isLoading, setIsLoading] = useState(false);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [error, setError] = useState<DiffErrorState | null>(null);

  const [jsonResult, setJsonResult] = useState<JsonDiffResponse | null>(null);
  const [textResult, setTextResult] = useState<TextDiffResponse | null>(null);

  const [copiedSide, setCopiedSide] = useState<'left' | 'right' | null>(null);

  const leftTextareaRef = useRef<HTMLTextAreaElement>(null);
  const leftGutterRef = useRef<HTMLDivElement>(null);
  const leftHighlightRef = useRef<HTMLDivElement>(null);

  const rightTextareaRef = useRef<HTMLTextAreaElement>(null);
  const rightGutterRef = useRef<HTMLDivElement>(null);
  const rightHighlightRef = useRef<HTMLDivElement>(null);

  const leftLines = leftInput.length > 0 ? leftInput.split('\n') : [''];
  const rightLines = rightInput.length > 0 ? rightInput.split('\n') : [''];

  const handleModeChange = (nextMode: DiffMode) => {
    setMode(nextMode);
    setError(null);
    setInfoNotice(null);
    if (nextMode === 'text' && resultView === 'paths') {
      setResultView('side-by-side');
    }
  };

  const syncScroll = (side: 'left' | 'right') => {
    const textarea = side === 'left' ? leftTextareaRef.current : rightTextareaRef.current;
    const gutter = side === 'left' ? leftGutterRef.current : rightGutterRef.current;
    const highlight = side === 'left' ? leftHighlightRef.current : rightHighlightRef.current;
    if (!textarea) return;
    if (gutter) gutter.scrollTop = textarea.scrollTop;
    if (highlight) highlight.scrollTop = textarea.scrollTop;
  };

  const handleGutterWheel = (side: 'left' | 'right', e: WheelEvent<HTMLDivElement>) => {
    const textarea = side === 'left' ? leftTextareaRef.current : rightTextareaRef.current;
    if (textarea) {
      textarea.scrollTop += e.deltaY;
    }
  };

  const handleCopyPane = async (side: 'left' | 'right') => {
    const text = side === 'left' ? leftInput : rightInput;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSide(side);
      setTimeout(() => setCopiedSide((prev) => (prev === side ? null : prev)), 1500);
    } catch (err) {
      console.error('Failed to copy pane contents:', err);
    }
  };

  const handleLoadSample = () => {
    setError(null);
    setInfoNotice(null);
    setJsonResult(null);
    setTextResult(null);
    if (mode === 'json') {
      setLeftInput(SAMPLE_LEFT_JSON);
      setRightInput(SAMPLE_RIGHT_JSON);
    } else {
      setLeftInput(SAMPLE_LEFT_TEXT);
      setRightInput(SAMPLE_RIGHT_TEXT);
    }
  };

  const handleSwap = () => {
    setLeftInput(rightInput);
    setRightInput(leftInput);
    setError(null);
    setInfoNotice(null);
  };

  const handleClear = () => {
    setLeftInput('');
    setRightInput('');
    setJsonResult(null);
    setTextResult(null);
    setError(null);
    setInfoNotice(null);
  };

  const handleFormatBothJson = () => {
    setError(null);
    setInfoNotice(null);
    try {
      if (leftInput.trim()) {
        const leftSource = isLikelyPythonDict(leftInput) ? pythonDictToJson(leftInput) : leftInput;
        setLeftInput(JSON.stringify(JSON.parse(leftSource), null, 2));
      }
    } catch (err) {
      setError({
        field: 'left',
        message: `Cannot format Original (Left) JSON: ${err instanceof Error ? err.message : 'Invalid JSON'}`,
      });
      return;
    }

    try {
      if (rightInput.trim()) {
        const rightSource = isLikelyPythonDict(rightInput)
          ? pythonDictToJson(rightInput)
          : rightInput;
        setRightInput(JSON.stringify(JSON.parse(rightSource), null, 2));
      }
    } catch (err) {
      setError({
        field: 'right',
        message: `Cannot format Modified (Right) JSON: ${err instanceof Error ? err.message : 'Invalid JSON'}`,
      });
    }
  };

  const runCompare = async (overrideLeft?: string, overrideRight?: string) => {
    const leftVal = overrideLeft ?? leftInput;
    const rightVal = overrideRight ?? rightInput;

    setError(null);
    setInfoNotice(null);

    if (mode === 'json') {
      if (!leftVal.trim() || !rightVal.trim()) {
        setInfoNotice(
          'Please enter JSON in both the Original (Left) and Modified (Right) panes, or click "Load Sample".'
        );
        return;
      }

      setIsLoading(true);
      try {
        const response = await diffJson({
          left: leftVal,
          right: rightVal,
          ignoreKeyOrder: jsonIgnoreKeyOrder,
          ignoreWhitespace: jsonIgnoreWhitespace,
        });
        setLastJsonOptions({
          ignoreKeyOrder: jsonIgnoreKeyOrder,
          ignoreWhitespace: jsonIgnoreWhitespace,
        });
        setJsonResult(response);
        setTextResult(null);
      } catch (err: unknown) {
        setJsonResult(null);
        if (err instanceof ApiError && err.errorResponse?.details?.[0]) {
          const detail = err.errorResponse.details[0];
          setError({
            message: err.errorResponse.message || detail.message,
            field: detail.field,
            line: detail.line,
            column: detail.column,
          });
        } else if (err instanceof Error) {
          setError({ message: err.message });
        } else {
          setError({ message: 'An unexpected error occurred while comparing JSON.' });
        }
      } finally {
        setIsLoading(false);
      }
    } else {
      if (!leftVal && !rightVal) {
        setInfoNotice('Please enter text in at least one pane to compare, or click "Load Sample".');
        return;
      }

      setIsLoading(true);
      try {
        const response = await diffText({
          left: leftVal,
          right: rightVal,
          ignoreWhitespace,
          ignoreCase,
          contextLines,
        });
        setTextResult(response);
        setJsonResult(null);
      } catch (err: unknown) {
        setTextResult(null);
        if (err instanceof ApiError && err.errorResponse?.details?.[0]) {
          const detail = err.errorResponse.details[0];
          setError({
            message: detail.message || err.message,
            field: detail.field,
            line: detail.line,
            column: detail.column,
          });
        } else if (err instanceof Error) {
          setError({ message: err.message });
        } else {
          setError({ message: 'An unexpected error occurred while comparing text.' });
        }
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleConvertPythonDictsAndCompare = async () => {
    const nextLeft = isLikelyPythonDict(leftInput) ? pythonDictToJson(leftInput) : leftInput;
    const nextRight = isLikelyPythonDict(rightInput) ? pythonDictToJson(rightInput) : rightInput;
    setLeftInput(nextLeft);
    setRightInput(nextRight);
    await runCompare(nextLeft, nextRight);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      runCompare();
    }
  };

  const hasPythonDictSyntax = Boolean(
    error && mode === 'json' && (isLikelyPythonDict(leftInput) || isLikelyPythonDict(rightInput))
  );

  const activeLineDiff: TextDiffResponse | null =
    mode === 'json' ? (jsonResult?.lineDiff ?? null) : textResult;

  const hasResults = mode === 'json' ? Boolean(jsonResult) : Boolean(textResult);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Diff Checker
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Compare two JSON objects structurally by path or run line-by-line text diffs in
          side-by-side and unified views.
        </p>
      </div>

      {/* Top Toolbar: Mode Switch, Options & Utilities */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        {/* Mode Switch: JSON vs Text */}
        <div
          role="tablist"
          aria-label="Diff mode"
          className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'json'}
            onClick={() => handleModeChange('json')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-all cursor-pointer ${
              mode === 'json'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            JSON Diff
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'text'}
            onClick={() => handleModeChange('text')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-all cursor-pointer ${
              mode === 'text'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Text Diff
          </button>
        </div>

        {/* Mode-specific Options & Action Links */}
        <div className="flex flex-wrap items-center gap-4 text-sm">
          {mode === 'text' ? (
            <>
              <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={ignoreWhitespace}
                  onChange={(e) => setIgnoreWhitespace(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                Ignore whitespace
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={ignoreCase}
                  onChange={(e) => setIgnoreCase(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                Ignore case
              </label>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="context-lines-select"
                  className="font-medium text-slate-700 dark:text-slate-300"
                >
                  Context:
                </label>
                <select
                  id="context-lines-select"
                  value={contextLines}
                  onChange={(e) => setContextLines(Number(e.target.value))}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value={0}>0 lines</option>
                  <option value={1}>1 line</option>
                  <option value={3}>3 lines</option>
                  <option value={5}>5 lines</option>
                  <option value={10}>10 lines</option>
                </select>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={jsonIgnoreKeyOrder}
                  onChange={(e) => setJsonIgnoreKeyOrder(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                Ignore key order
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={jsonIgnoreWhitespace}
                  onChange={(e) => setJsonIgnoreWhitespace(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                Ignore whitespace
              </label>
              <button
                type="button"
                onClick={handleFormatBothJson}
                className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Format Both
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 border-l border-slate-200 dark:border-slate-700 pl-4">
            <button
              type="button"
              onClick={handleLoadSample}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Load Sample
            </button>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <button
              type="button"
              onClick={handleSwap}
              className="text-xs text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
            >
              Swap
            </button>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <button
              type="button"
              onClick={handleClear}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      {/* Info Notice Banner */}
      {infoNotice && (
        <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-sm flex items-center gap-2.5 shadow-sm">
          <svg className="w-5 h-5 text-amber-500 shrink-0" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
              clipRule="evenodd"
            />
          </svg>
          <span>{infoNotice}</span>
        </div>
      )}

      {/* Error Banner */}
      {error && (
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
              <span className="font-bold text-red-900 dark:text-red-100">
                {error.field === 'left'
                  ? 'Original (Left) Input Error'
                  : error.field === 'right'
                    ? 'Modified (Right) Input Error'
                    : 'Comparison Error'}
              </span>
              {error.line && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-red-200 dark:bg-red-900/80 text-red-900 dark:text-red-100">
                  Line {error.line}
                  {error.column ? `, Col ${error.column}` : ''}
                </span>
              )}
            </div>
          </div>

          <div className="text-sm font-medium text-red-800 dark:text-red-200 break-words">
            {error.message}
          </div>

          {hasPythonDictSyntax && (
            <div className="pt-3 border-t border-red-200 dark:border-red-900/60 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-red-800 dark:text-red-200 flex items-center gap-1.5 font-medium">
                <span>💡</span>
                <span>
                  Detected Python dictionary syntax (single quotes, True/False/None, or \x escapes).
                </span>
              </span>
              <button
                type="button"
                onClick={handleConvertPythonDictsAndCompare}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
              >
                Convert to JSON &amp; Compare
              </button>
            </div>
          )}
        </div>
      )}

      {/* Two Input Panes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left Pane */}
        <div className="flex flex-col h-[340px] max-h-[340px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 shrink-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Original (Left)
            </span>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {leftLines.length} {leftLines.length === 1 ? 'line' : 'lines'} ·{' '}
                {leftInput.length.toLocaleString()} chars
              </span>
              <button
                type="button"
                onClick={() => handleCopyPane('left')}
                disabled={!leftInput}
                aria-label="Copy left input"
                className="px-2 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {copiedSide === 'left' ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="relative flex flex-1 min-h-0 h-full overflow-hidden font-mono text-sm">
            <div
              ref={leftGutterRef}
              onWheel={(e) => handleGutterWheel('left', e)}
              className="select-none py-4 px-2.5 min-w-[3rem] h-full max-h-full text-right bg-slate-100/50 dark:bg-slate-950/50 border-r border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 overflow-hidden shrink-0"
              aria-hidden="true"
            >
              {leftLines.map((_, i) => {
                const lineNum = i + 1;
                const isErrorLine = error?.field === 'left' && error.line === lineNum;
                return (
                  <div
                    key={lineNum}
                    className={`h-6 leading-6 text-xs ${
                      isErrorLine
                        ? 'text-red-600 dark:text-red-400 font-bold bg-red-100 dark:bg-red-950/80 px-1 rounded -mx-1'
                        : ''
                    }`}
                  >
                    {lineNum}
                  </div>
                );
              })}
            </div>

            <div className="relative flex-1 h-full max-h-full min-h-0 overflow-hidden">
              <div
                ref={leftHighlightRef}
                className="absolute inset-0 pointer-events-none py-4 px-4 overflow-hidden"
                aria-hidden="true"
              >
                {leftLines.map((_, i) => {
                  const lineNum = i + 1;
                  const isErrorLine = error?.field === 'left' && error.line === lineNum;
                  return (
                    <div
                      key={lineNum}
                      className={`h-6 leading-6 w-full ${
                        isErrorLine
                          ? 'bg-red-500/15 dark:bg-red-500/25 -mx-4 px-4 border-l-2 border-red-500'
                          : ''
                      }`}
                    />
                  );
                })}
              </div>

              <textarea
                ref={leftTextareaRef}
                value={leftInput}
                onChange={(e) => {
                  setLeftInput(e.target.value);
                  if (infoNotice) setInfoNotice(null);
                }}
                onKeyDown={handleKeyDown}
                onScroll={() => syncScroll('left')}
                placeholder={
                  mode === 'json'
                    ? 'Paste original JSON object here...'
                    : 'Paste original text here...'
                }
                aria-label="Original input"
                wrap="off"
                spellCheck={false}
                className="relative z-10 w-full h-full max-h-full p-4 font-mono text-sm leading-6 bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 resize-none focus:outline-none editor-scroller"
              />
            </div>
          </div>
        </div>

        {/* Right Pane */}
        <div className="flex flex-col h-[340px] max-h-[340px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 shrink-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Modified (Right)
            </span>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {rightLines.length} {rightLines.length === 1 ? 'line' : 'lines'} ·{' '}
                {rightInput.length.toLocaleString()} chars
              </span>
              <button
                type="button"
                onClick={() => handleCopyPane('right')}
                disabled={!rightInput}
                aria-label="Copy right input"
                className="px-2 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {copiedSide === 'right' ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="relative flex flex-1 min-h-0 h-full overflow-hidden font-mono text-sm">
            <div
              ref={rightGutterRef}
              onWheel={(e) => handleGutterWheel('right', e)}
              className="select-none py-4 px-2.5 min-w-[3rem] h-full max-h-full text-right bg-slate-100/50 dark:bg-slate-950/50 border-r border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 overflow-hidden shrink-0"
              aria-hidden="true"
            >
              {rightLines.map((_, i) => {
                const lineNum = i + 1;
                const isErrorLine = error?.field === 'right' && error.line === lineNum;
                return (
                  <div
                    key={lineNum}
                    className={`h-6 leading-6 text-xs ${
                      isErrorLine
                        ? 'text-red-600 dark:text-red-400 font-bold bg-red-100 dark:bg-red-950/80 px-1 rounded -mx-1'
                        : ''
                    }`}
                  >
                    {lineNum}
                  </div>
                );
              })}
            </div>

            <div className="relative flex-1 h-full max-h-full min-h-0 overflow-hidden">
              <div
                ref={rightHighlightRef}
                className="absolute inset-0 pointer-events-none py-4 px-4 overflow-hidden"
                aria-hidden="true"
              >
                {rightLines.map((_, i) => {
                  const lineNum = i + 1;
                  const isErrorLine = error?.field === 'right' && error.line === lineNum;
                  return (
                    <div
                      key={lineNum}
                      className={`h-6 leading-6 w-full ${
                        isErrorLine
                          ? 'bg-red-500/15 dark:bg-red-500/25 -mx-4 px-4 border-l-2 border-red-500'
                          : ''
                      }`}
                    />
                  );
                })}
              </div>

              <textarea
                ref={rightTextareaRef}
                value={rightInput}
                onChange={(e) => {
                  setRightInput(e.target.value);
                  if (infoNotice) setInfoNotice(null);
                }}
                onKeyDown={handleKeyDown}
                onScroll={() => syncScroll('right')}
                placeholder={
                  mode === 'json'
                    ? 'Paste modified JSON object here...'
                    : 'Paste modified text here...'
                }
                aria-label="Modified input"
                wrap="off"
                spellCheck={false}
                className="relative z-10 w-full h-full max-h-full p-4 font-mono text-sm leading-6 bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 resize-none focus:outline-none editor-scroller"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Centered Compare Button */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => runCompare()}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-8 py-3 text-sm font-semibold rounded-xl text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isLoading ? (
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
              <span>Comparing...</span>
            </>
          ) : (
            <span>{mode === 'json' ? 'Compare JSON' : 'Compare Text'}</span>
          )}
        </button>
      </div>

      {/* Results Section: Summary Bar + View Switcher + Diff Output */}
      {hasResults && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          {/* Summary Bar & View Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50">
            {/* Summary Counts */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              {mode === 'json' && jsonResult ? (
                jsonResult.identical ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold">
                    ✓ Identical JSON objects
                  </span>
                ) : (
                  <>
                    <span className="px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold">
                      {jsonResult.summary.changed} changed
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold">
                      +{jsonResult.summary.added} added
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-semibold">
                      -{jsonResult.summary.removed} removed
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 pl-1">
                      ({jsonResult.summary.totalChanges}{' '}
                      {jsonResult.summary.totalChanges === 1 ? 'path' : 'paths'})
                    </span>
                  </>
                )
              ) : textResult ? (
                textResult.identical ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold">
                    ✓ Identical ({textResult.summary.unchanged} unchanged)
                  </span>
                ) : (
                  <>
                    <span className="px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold">
                      +{textResult.summary.added} added
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-semibold">
                      -{textResult.summary.removed} removed
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {textResult.summary.unchanged} unchanged
                    </span>
                  </>
                )
              ) : null}
            </div>

            {/* Result View Toggle */}
            <div
              role="tablist"
              aria-label="Diff output view"
              className="inline-flex p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs"
            >
              {mode === 'json' && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={resultView === 'paths'}
                  onClick={() => setResultView('paths')}
                  className={`px-3 py-1 rounded-md font-medium transition-all cursor-pointer ${
                    resultView === 'paths'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Path Changes
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={resultView === 'side-by-side'}
                onClick={() => setResultView('side-by-side')}
                className={`px-3 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  resultView === 'side-by-side'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Side-by-Side
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={resultView === 'unified'}
                onClick={() => setResultView('unified')}
                className={`px-3 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  resultView === 'unified'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Unified
              </button>
            </div>
          </div>

          {/* Active Diff View */}
          {mode === 'json' && resultView === 'paths' && jsonResult ? (
            <JsonStructuralDiffView
              changes={jsonResult.changes}
              identical={jsonResult.identical}
              ignoreKeyOrder={lastJsonOptions.ignoreKeyOrder}
              ignoreWhitespace={lastJsonOptions.ignoreWhitespace}
            />
          ) : resultView === 'unified' && activeLineDiff ? (
            <DiffUnifiedView lines={activeLineDiff.unified} identical={activeLineDiff.identical} />
          ) : activeLineDiff ? (
            <DiffSideBySideView
              rows={activeLineDiff.sideBySide}
              leftTitle={
                mode === 'json'
                  ? lastJsonOptions.ignoreWhitespace
                    ? 'Original (Normalized JSON)'
                    : 'Original (Raw JSON)'
                  : 'Original'
              }
              rightTitle={
                mode === 'json'
                  ? lastJsonOptions.ignoreWhitespace
                    ? 'Modified (Normalized JSON)'
                    : 'Modified (Raw JSON)'
                  : 'Modified'
              }
            />
          ) : null}
        </div>
      )}
    </div>
  );
}
