import React from 'react';
import type { UnifiedDiffLine } from '../api/diff';

export interface DiffUnifiedViewProps {
  lines: UnifiedDiffLine[];
  identical?: boolean;
}

export const DiffUnifiedView: React.FC<DiffUnifiedViewProps> = ({ lines, identical = false }) => {
  if (identical || lines.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        No unified diff hunks — both inputs are identical.
      </div>
    );
  }

  return (
    <div className="overflow-auto max-h-[520px] editor-scroller font-mono text-xs leading-6">
      <div className="min-w-[600px] divide-y divide-slate-100/70 dark:divide-slate-800/40">
        {lines.map((line, idx) => {
          if (line.type === 'HUNK') {
            return (
              <div
                key={idx}
                className="flex items-center px-4 py-1.5 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold border-y border-indigo-100 dark:border-indigo-900/60"
              >
                {line.content}
              </div>
            );
          }

          const isInsert = line.type === 'INSERT';
          const isDelete = line.type === 'DELETE';

          const rowBg = isInsert
            ? 'bg-emerald-50/90 dark:bg-emerald-950/35'
            : isDelete
              ? 'bg-rose-50/90 dark:bg-rose-950/35'
              : 'bg-white dark:bg-slate-950/30';

          const gutterBg = isInsert
            ? 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
            : isDelete
              ? 'bg-rose-100/80 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
              : 'bg-slate-50 dark:bg-slate-900/70 text-slate-400 dark:text-slate-600';

          const prefix = isInsert ? '+' : isDelete ? '-' : ' ';
          const prefixClass = isInsert
            ? 'text-emerald-600 dark:text-emerald-400 font-bold'
            : isDelete
              ? 'text-rose-600 dark:text-rose-400 font-bold'
              : 'text-slate-400';

          const textClass = isInsert
            ? 'text-emerald-950 dark:text-emerald-100'
            : isDelete
              ? 'text-rose-950 dark:text-rose-100'
              : 'text-slate-800 dark:text-slate-200';

          return (
            <div key={idx} className={`flex items-stretch ${rowBg}`}>
              <span
                className={`w-12 shrink-0 px-2 text-right select-none border-r border-slate-200/70 dark:border-slate-800/70 ${gutterBg}`}
              >
                {line.leftLineNumber ?? ''}
              </span>
              <span
                className={`w-12 shrink-0 px-2 text-right select-none border-r border-slate-200/70 dark:border-slate-800/70 ${gutterBg}`}
              >
                {line.rightLineNumber ?? ''}
              </span>
              <span className={`w-6 shrink-0 text-center select-none ${prefixClass}`}>
                {prefix}
              </span>
              <pre className={`flex-1 px-2 whitespace-pre overflow-x-auto ${textClass}`}>
                {line.content}
              </pre>
            </div>
          );
        })}
      </div>
    </div>
  );
};
