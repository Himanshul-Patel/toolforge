import React, { useState, useMemo, useCallback } from 'react';

export interface JsonTreeViewProps {
  data: unknown;
  className?: string;
  defaultExpanded?: boolean;
}

type JsonValueType = 'string' | 'number' | 'boolean' | 'null' | 'array' | 'object' | 'undefined';

function getJsonType(val: unknown): JsonValueType {
  if (val === null) return 'null';
  if (Array.isArray(val)) return 'array';
  return typeof val as JsonValueType;
}

interface ExpandSignal {
  id: number;
  expand: boolean;
}

interface JsonTreeNodeProps {
  name?: string | number;
  value: unknown;
  depth: number;
  path: string;
  expandSignal: ExpandSignal;
  filterText: string;
}

const ChevronRightIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const ChevronDownIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const CopyIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg
    className={className}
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
);

const CheckIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

function highlightMatch(text: string, query: string): React.ReactNode {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return text;
  const idx = text.toLowerCase().indexOf(trimmed);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-amber-200 dark:bg-amber-800 text-inherit rounded-xs px-0.5">
        {text.slice(idx, idx + trimmed.length)}
      </mark>
      {text.slice(idx + trimmed.length)}
    </>
  );
}

const CopyNodeButton: React.FC<{ value: unknown; tooltip?: string }> = ({
  value,
  tooltip = 'Copy value',
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        const textToCopy =
          typeof value === 'object' && value !== null
            ? JSON.stringify(value, null, 2)
            : String(value);
        await navigator.clipboard.writeText(textToCopy);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } catch (err) {
        console.error('Failed to copy node value:', err);
      }
    },
    [value]
  );

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? 'Copied!' : tooltip}
      aria-label={copied ? 'Copied' : tooltip}
      className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 rounded"
    >
      {copied ? (
        <span className="text-emerald-600 dark:text-emerald-400">
          <CheckIcon />
        </span>
      ) : (
        <CopyIcon />
      )}
    </button>
  );
};

const JsonTreeNode: React.FC<JsonTreeNodeProps> = ({
  name,
  value,
  depth,
  path,
  expandSignal,
  filterText,
}) => {
  const valueType = getJsonType(value);
  const isArray = valueType === 'array';
  const isObject = valueType === 'object';
  const isComposite = isArray || isObject;

  // Compute children entries for objects or arrays
  const entries: [string, unknown][] = useMemo(() => {
    if (isArray) {
      return (value as unknown[]).map((v, i) => [String(i), v]);
    }
    if (isObject && value !== null) {
      return Object.entries(value as Record<string, unknown>);
    }
    return [];
  }, [isArray, isObject, value]);

  const isEmpty = isComposite && entries.length === 0;

  // Store local override if user manually toggles this node
  const [overrideExpanded, setOverrideExpanded] = useState<boolean | null>(null);
  const [prevSignalId, setPrevSignalId] = useState<number>(expandSignal.id);

  if (expandSignal.id !== prevSignalId) {
    setPrevSignalId(expandSignal.id);
    setOverrideExpanded(null);
  }

  const isExpanded = overrideExpanded ?? expandSignal.expand;

  // If there is filter text and any key or value in this branch matches, keep expanded
  const matchesFilter = useMemo(() => {
    if (!filterText.trim()) return false;
    const lower = filterText.toLowerCase();
    if (name !== undefined && String(name).toLowerCase().includes(lower)) return true;
    if (!isComposite && String(value).toLowerCase().includes(lower)) return true;
    return false;
  }, [filterText, name, isComposite, value]);

  // Key / Index label
  const renderKey = () => {
    if (name === undefined) return null;
    if (typeof name === 'number' || !isNaN(Number(name))) {
      return (
        <span className="text-slate-400 dark:text-slate-500 font-mono text-xs select-none mr-1.5">
          {name}:
        </span>
      );
    }
    return (
      <span className="font-semibold text-indigo-600 dark:text-indigo-400 font-mono text-xs mr-1.5">
        &quot;{highlightMatch(String(name), filterText)}&quot;:
      </span>
    );
  };

  // Primitive leaves
  if (!isComposite) {
    return (
      <div
        className={`flex items-center gap-1.5 py-0.5 px-1.5 rounded hover:bg-slate-100/60 dark:hover:bg-slate-800/40 group font-mono text-xs leading-5 ${
          matchesFilter ? 'bg-amber-50/80 dark:bg-amber-950/30' : ''
        }`}
      >
        <span className="w-4 shrink-0" aria-hidden="true" />
        {renderKey()}
        {valueType === 'string' && (
          <span className="text-emerald-700 dark:text-emerald-400 break-all">
            &quot;{highlightMatch(String(value), filterText)}&quot;
          </span>
        )}
        {valueType === 'number' && (
          <span className="text-amber-600 dark:text-amber-400 font-medium">
            {highlightMatch(String(value), filterText)}
          </span>
        )}
        {valueType === 'boolean' && (
          <span className="text-purple-600 dark:text-purple-400 font-bold">{String(value)}</span>
        )}
        {valueType === 'null' && (
          <span className="text-rose-500 dark:text-rose-400 italic font-medium">null</span>
        )}
        {valueType === 'undefined' && <span className="text-slate-400 italic">undefined</span>}
        <CopyNodeButton value={value} />
      </div>
    );
  }

  // Empty array or empty object
  if (isEmpty) {
    return (
      <div className="flex items-center gap-1.5 py-0.5 px-1.5 rounded hover:bg-slate-100/60 dark:hover:bg-slate-800/40 group font-mono text-xs leading-5">
        <span className="w-4 shrink-0" aria-hidden="true" />
        {renderKey()}
        <span className="text-slate-500 dark:text-slate-400">{isArray ? '[]' : '{}'}</span>
        <CopyNodeButton value={value} />
      </div>
    );
  }

  const openBracket = isArray ? '[' : '{';
  const closeBracket = isArray ? ']' : '}';
  const itemLabel = isArray
    ? `${entries.length} ${entries.length === 1 ? 'item' : 'items'}`
    : `${entries.length} ${entries.length === 1 ? 'key' : 'keys'}`;

  // Collapsed composite
  if (!isExpanded) {
    return (
      <div className="flex items-center gap-1.5 py-0.5 px-1.5 rounded hover:bg-slate-100/60 dark:hover:bg-slate-800/40 group font-mono text-xs leading-5">
        <button
          type="button"
          onClick={() => setOverrideExpanded(true)}
          aria-label={`Expand ${name ?? 'node'}`}
          className="w-4 h-4 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          <ChevronRightIcon />
        </button>
        {renderKey()}
        <button
          type="button"
          onClick={() => setOverrideExpanded(true)}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-400 dark:hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
        >
          <span>{openBracket}</span>
          <span className="text-slate-400 dark:text-slate-500 font-sans">{itemLabel}</span>
          <span>{closeBracket}</span>
        </button>
        <CopyNodeButton value={value} />
      </div>
    );
  }

  // Expanded composite
  return (
    <div className="flex flex-col font-mono text-xs leading-5">
      <div className="flex items-center gap-1.5 py-0.5 px-1.5 rounded hover:bg-slate-100/60 dark:hover:bg-slate-800/40 group">
        <button
          type="button"
          onClick={() => setOverrideExpanded(false)}
          aria-label={`Collapse ${name ?? 'node'}`}
          className="w-4 h-4 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          <ChevronDownIcon />
        </button>
        {renderKey()}
        <span className="text-slate-600 dark:text-slate-300 font-semibold">{openBracket}</span>
        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-sans select-none">
          {itemLabel}
        </span>
        <CopyNodeButton value={value} />
      </div>

      {/* Recursive Children with indent guide */}
      <div className="ml-2 pl-3 border-l border-slate-200/90 dark:border-slate-800 flex flex-col">
        {entries.map(([childKey, childVal]) => (
          <JsonTreeNode
            key={childKey}
            name={isArray ? Number(childKey) : childKey}
            value={childVal}
            depth={depth + 1}
            path={`${path}.${childKey}`}
            expandSignal={expandSignal}
            filterText={filterText}
          />
        ))}
      </div>

      <div className="pl-5 text-slate-600 dark:text-slate-300 font-semibold py-0.5">
        {closeBracket}
      </div>
    </div>
  );
};

export const JsonTreeView: React.FC<JsonTreeViewProps> = ({
  data,
  className = '',
  defaultExpanded = true,
}) => {
  const [expandSignal, setExpandSignal] = useState<ExpandSignal>({
    id: 1,
    expand: defaultExpanded,
  });
  const [filterText, setFilterText] = useState<string>('');
  const [copiedAll, setCopiedAll] = useState<boolean>(false);

  const handleExpandAll = useCallback(() => {
    setExpandSignal({ id: Date.now(), expand: true });
  }, []);

  const handleCollapseAll = useCallback(() => {
    setExpandSignal({ id: Date.now(), expand: false });
  }, []);

  const handleCopyAll = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1500);
    } catch (err) {
      console.error('Failed to copy all JSON:', err);
    }
  }, [data]);

  return (
    <div
      className={`flex flex-col h-full max-h-full min-h-0 bg-white dark:bg-slate-900 ${className}`}
    >
      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 text-xs shrink-0 select-none">
        <div className="flex items-center gap-2">
          {/* Filter Input */}
          <div className="relative">
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter keys or values..."
              className="w-36 sm:w-48 pl-2 pr-6 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
                title="Clear filter"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExpandAll}
            className="inline-flex items-center gap-1 px-2 py-1 rounded font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            title="Expand all nodes"
          >
            <span className="font-bold">+</span>
            <span>Expand all</span>
          </button>
          <button
            type="button"
            onClick={handleCollapseAll}
            className="inline-flex items-center gap-1 px-2 py-1 rounded font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            title="Collapse all nodes"
          >
            <span className="font-bold">−</span>
            <span>Collapse all</span>
          </button>
          <button
            type="button"
            onClick={handleCopyAll}
            className="inline-flex items-center gap-1 px-2 py-1 rounded font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            title="Copy entire JSON formatted"
          >
            {copiedAll ? (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                <CheckIcon />
                <span>Copied!</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <CopyIcon />
                <span>Copy</span>
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Tree Content Area */}
      <div className="flex-1 min-h-0 overflow-auto p-3.5 editor-scroller">
        <JsonTreeNode
          value={data}
          depth={0}
          path="root"
          expandSignal={expandSignal}
          filterText={filterText}
        />
      </div>
    </div>
  );
};
