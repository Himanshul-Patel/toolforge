import { useState } from 'react';
import { formatJson, minifyJson, validateJson, ApiError } from '../api/json';
import { isLikelyPythonDict, pythonDictToJson } from '../utils/pythonDictToJson';

type ActionType = 'format' | 'minify' | 'validate';

export default function JsonPage() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [indent, setIndent] = useState('2');
  const [sortKeys, setSortKeys] = useState(false);
  const [activeAction, setActiveAction] = useState<ActionType>('validate');
  const [copiedInput, setCopiedInput] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    message: string;
    line?: number | null;
    column?: number | null;
  } | null>(null);

  const resetStatus = () => {
    setError(null);
    setValidationResult(null);
  };

  const handleCopyInput = async () => {
    if (!input) return;
    try {
      await navigator.clipboard.writeText(input);
      setCopiedInput(true);
      setTimeout(() => setCopiedInput(false), 2000);
    } catch {
      // Clipboard write failed
    }
  };

  const handleCopyOutput = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopiedOutput(true);
      setTimeout(() => setCopiedOutput(false), 2000);
    } catch {
      // Clipboard write failed
    }
  };

  const handleFormat = async () => {
    setActiveAction('format');
    if (!input.trim()) {
      setError('Please provide JSON input to format.');
      setValidationResult(null);
      return;
    }

    resetStatus();
    setIsLoading(true);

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
        const locationInfo =
          detail.line && detail.column ? ` (Line ${detail.line}, Col ${detail.column})` : '';
        setError(`${detail.message}${locationInfo}`);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred while formatting JSON.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleMinify = async () => {
    setActiveAction('minify');
    if (!input.trim()) {
      setError('Please provide JSON input to minify.');
      setValidationResult(null);
      return;
    }

    resetStatus();
    setIsLoading(true);

    try {
      const response = await minifyJson({ input });
      setOutput(response.result);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errorResponse?.details?.[0]) {
        const detail = err.errorResponse.details[0];
        const locationInfo =
          detail.line && detail.column ? ` (Line ${detail.line}, Col ${detail.column})` : '';
        setError(`${detail.message}${locationInfo}`);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred while minifying JSON.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleValidate = async () => {
    setActiveAction('validate');
    if (!input.trim()) {
      setError('Please provide JSON input to validate.');
      setValidationResult(null);
      return;
    }

    resetStatus();
    setIsLoading(true);

    try {
      const response = await validateJson({ input });
      setValidationResult({
        valid: response.valid,
        message: response.message,
        line: response.line,
        column: response.column,
      });
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred while validating JSON.');
      }
    } finally {
      setIsLoading(false);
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
      });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(`Converted from Python dict, but formatting failed: ${err.message}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const hasSyntaxError = Boolean(error || (validationResult && !validationResult.valid));
  const isPythonDict = hasSyntaxError && isLikelyPythonDict(input);

  const getButtonClass = (action: ActionType) => {
    const isActive = activeAction === action;
    return `px-4 py-2 text-sm font-medium rounded-lg transition-all ${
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
            Validate
          </button>
          <button
            type="button"
            onClick={handleFormat}
            disabled={isLoading}
            className={getButtonClass('format')}
          >
            Format
          </button>
          <button
            type="button"
            onClick={handleMinify}
            disabled={isLoading}
            className={getButtonClass('minify')}
          >
            Minify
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

      {/* Status Feedback (Error or Validation) */}
      {error && (
        <div className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-sm flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <span className="font-bold">Error:</span>
            <span>{error}</span>
          </div>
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
                className="px-3 py-1.5 text-xs font-semibold rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 transition-colors shadow-sm disabled:opacity-50"
              >
                Convert to JSON & Format
              </button>
            </div>
          )}
        </div>
      )}

      {validationResult && (
        <div
          className={`p-4 rounded-xl border text-sm flex flex-col gap-2 ${
            validationResult.valid
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
              : 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
          }`}
        >
          <div className="flex items-start gap-2">
            <span className="font-bold">{validationResult.valid ? '✓ Valid:' : '✕ Invalid:'}</span>
            <span>
              {validationResult.message}
              {!validationResult.valid &&
                validationResult.line &&
                validationResult.column &&
                ` (Line ${validationResult.line}, Column ${validationResult.column})`}
            </span>
          </div>
          {!validationResult.valid && isPythonDict && (
            <div className="mt-1 pt-3 border-t border-amber-200 dark:border-amber-900/60 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-amber-800 dark:text-amber-200 flex items-center gap-1.5 font-medium">
                <span>💡</span>
                <span>Detected Python dictionary syntax (single quotes, True/False/None).</span>
              </span>
              <button
                type="button"
                onClick={handleConvertPythonDict}
                disabled={isLoading}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 transition-colors shadow-sm disabled:opacity-50"
              >
                Convert to JSON & Format
              </button>
            </div>
          )}
        </div>
      )}

      {/* Editor Grid: Input and Output Panes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Input Pane */}
        <div className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Input JSON
            </span>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {input.length.toLocaleString()} chars
              </span>
              <button
                type="button"
                onClick={handleCopyInput}
                disabled={!input}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                title="Copy entire input body"
              >
                {copiedInput ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    ✓ Copied!
                  </span>
                ) : (
                  <span>Copy</span>
                )}
              </button>
            </div>
          </div>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste or type JSON here..."
            spellCheck={false}
            className="w-full h-[460px] p-4 font-mono text-sm leading-relaxed bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 resize-none focus:outline-none"
          />
        </div>

        {/* Output Pane */}
        <div className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Output
            </span>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {output.length.toLocaleString()} chars
              </span>
              <button
                type="button"
                onClick={handleCopyOutput}
                disabled={!output}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                title="Copy entire output body"
              >
                {copiedOutput ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    ✓ Copied!
                  </span>
                ) : (
                  <span>Copy</span>
                )}
              </button>
            </div>
          </div>
          <textarea
            value={output}
            readOnly
            placeholder="Result will appear here after formatting or minifying..."
            spellCheck={false}
            className="w-full h-[460px] p-4 font-mono text-sm leading-relaxed bg-slate-50/50 dark:bg-slate-950/50 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 resize-none focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
