import React, { useMemo, useState } from 'react';
import type { JsonDiffChange } from '../api/diff';

export interface JsonStructuralDiffViewProps {
  changes: JsonDiffChange[];
  identical: boolean;
  ignoreKeyOrder?: boolean;
  ignoreWhitespace?: boolean;
}

type ChangeFilter = 'ALL' | 'CHANGED' | 'ADDED' | 'REMOVED';

function formatJsonValue(value: unknown): string {
  if (value === undefined) return '—';
  if (typeof value === 'string') return JSON.stringify(value);
  if (value === null || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value, null, 2);
}

export const JsonStructuralDiffView: React.FC<JsonStructuralDiffViewProps> = ({
  changes,
  identical,
  ignoreKeyOrder = true,
  ignoreWhitespace = true,
}) => {
  const [filterType, setFilterType] = useState<ChangeFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const filteredChanges = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return changes.filter((change) => {
      if (filterType !== 'ALL' && change.type !== filterType) {
        return false;
      }
      if (!q) return true;
      const oldText = formatJsonValue(change.oldValue).toLowerCase();
      const newText = formatJsonValue(change.newValue).toLowerCase();
      return change.path.toLowerCase().includes(q) || oldText.includes(q) || newText.includes(q);
    });
  }, [changes, filterType, searchQuery]);

  const handleCopyPath = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      setCopiedPath(path);
      setTimeout(() => setCopiedPath((prev) => (prev === path ? null : prev)), 1500);
    } catch (err) {
      console.error('Failed to copy path:', err);
    }
  };

  if (identical || changes.length === 0) {
    let identicalNote = 'ignoring key order and whitespace';
    if (ignoreKeyOrder && !ignoreWhitespace) {
      identicalNote = 'ignoring key order; whitespace matches';
    } else if (!ignoreKeyOrder && ignoreWhitespace) {
      identicalNote = 'ignoring whitespace; key order matches';
    } else if (!ignoreKeyOrder && !ignoreWhitespace) {
      identicalNote = 'exact match including key order and whitespace';
    }

    return (
      <div className="p-8 text-center text-sm text-emerald-700 dark:text-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/20">
        No structural differences — both JSON values are semantically identical ({identicalNote}).
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
        <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs">
          {(['ALL', 'CHANGED', 'ADDED', 'REMOVED'] as ChangeFilter[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setFilterType(type)}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                filterType === type
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {type === 'ALL'
                ? 'All'
                : type === 'CHANGED'
                  ? 'Changed'
                  : type === 'ADDED'
                    ? 'Added'
                    : 'Removed'}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter by JSON path or value..."
          aria-label="Filter structural diff changes"
          className="w-full sm:w-64 px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {/* Changes List */}
      <div className="overflow-auto max-h-[520px] editor-scroller divide-y divide-slate-200/80 dark:divide-slate-800">
        {filteredChanges.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No path changes match the current filter.
          </div>
        ) : (
          filteredChanges.map((change, idx) => {
            const isAdded = change.type === 'ADDED';
            const isRemoved = change.type === 'REMOVED';
            const badgeClass = isAdded
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : isRemoved
                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800';

            return (
              <div
                key={`${change.path}-${idx}`}
                className="p-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded border ${badgeClass}`}
                    >
                      {change.type}
                    </span>
                    <code className="font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-300 break-all">
                      {change.path}
                    </code>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyPath(change.path)}
                    className="px-2 py-0.5 text-[11px] font-medium rounded text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    {copiedPath === change.path ? 'Copied!' : 'Copy path'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-xs">
                  {!isAdded && (
                    <div
                      className={`p-2 rounded-lg border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/25 ${
                        isRemoved ? 'md:col-span-2' : ''
                      }`}
                    >
                      <div className="text-[10px] font-sans font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400 mb-1">
                        Old Value
                      </div>
                      <pre className="whitespace-pre-wrap break-all text-rose-950 dark:text-rose-100">
                        {formatJsonValue(change.oldValue)}
                      </pre>
                    </div>
                  )}

                  {!isRemoved && (
                    <div
                      className={`p-2 rounded-lg border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 ${
                        isAdded ? 'md:col-span-2' : ''
                      }`}
                    >
                      <div className="text-[10px] font-sans font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1">
                        New Value
                      </div>
                      <pre className="whitespace-pre-wrap break-all text-emerald-950 dark:text-emerald-100">
                        {formatJsonValue(change.newValue)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
