import React from 'react';
import type { DiffRow } from '../api/diff';

export interface DiffSideBySideViewProps {
  rows: DiffRow[];
  leftTitle?: string;
  rightTitle?: string;
}

export const DiffSideBySideView: React.FC<DiffSideBySideViewProps> = ({
  rows,
  leftTitle = 'Original',
  rightTitle = 'Modified',
}) => {
  if (rows.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        No lines to display.
      </div>
    );
  }

  return (
    <div className="overflow-auto max-h-[520px] editor-scroller font-mono text-xs leading-6">
      <div className="min-w-[720px]">
        {/* Column Headers */}
        <div className="sticky top-0 z-10 grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100/95 dark:bg-slate-900/95 backdrop-blur-xs text-[11px] font-sans font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <div className="px-4 py-2 border-r border-slate-200 dark:border-slate-800">
            {leftTitle}
          </div>
          <div className="px-4 py-2">{rightTitle}</div>
        </div>

        {/* Rows */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {rows.map((row, index) => {
            const isLeftRemoved = row.type === 'DELETE' || row.type === 'CHANGE';
            const isLeftEmpty = row.type === 'INSERT';
            const isRightAdded = row.type === 'INSERT' || row.type === 'CHANGE';
            const isRightEmpty = row.type === 'DELETE';

            const leftCellBg = isLeftRemoved
              ? 'bg-rose-50/90 dark:bg-rose-950/35'
              : isLeftEmpty
                ? 'bg-slate-50/80 dark:bg-slate-900/60'
                : 'bg-white dark:bg-slate-950/30';

            const rightCellBg = isRightAdded
              ? 'bg-emerald-50/90 dark:bg-emerald-950/35'
              : isRightEmpty
                ? 'bg-slate-50/80 dark:bg-slate-900/60'
                : 'bg-white dark:bg-slate-950/30';

            const leftGutterBg = isLeftRemoved
              ? 'bg-rose-100/80 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
              : 'bg-slate-50 dark:bg-slate-900/70 text-slate-400 dark:text-slate-600';

            const rightGutterBg = isRightAdded
              ? 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
              : 'bg-slate-50 dark:bg-slate-900/70 text-slate-400 dark:text-slate-600';

            return (
              <div key={index} className="grid grid-cols-2 items-stretch">
                {/* Left Side */}
                <div
                  className={`flex items-stretch border-r border-slate-200 dark:border-slate-800 min-w-0 ${leftCellBg}`}
                >
                  <span
                    className={`w-12 shrink-0 px-2 text-right select-none border-r border-slate-200/70 dark:border-slate-800/70 ${leftGutterBg}`}
                  >
                    {row.leftLineNumber ?? ''}
                  </span>
                  <span
                    className={`w-6 shrink-0 text-center select-none font-bold ${
                      isLeftRemoved ? 'text-rose-600 dark:text-rose-400' : 'text-transparent'
                    }`}
                  >
                    {isLeftRemoved ? '-' : ''}
                  </span>
                  <pre
                    className={`flex-1 px-2 whitespace-pre overflow-x-auto ${
                      isLeftRemoved
                        ? 'text-rose-950 dark:text-rose-100'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {row.leftText ?? ''}
                  </pre>
                </div>

                {/* Right Side */}
                <div className={`flex items-stretch min-w-0 ${rightCellBg}`}>
                  <span
                    className={`w-12 shrink-0 px-2 text-right select-none border-r border-slate-200/70 dark:border-slate-800/70 ${rightGutterBg}`}
                  >
                    {row.rightLineNumber ?? ''}
                  </span>
                  <span
                    className={`w-6 shrink-0 text-center select-none font-bold ${
                      isRightAdded ? 'text-emerald-600 dark:text-emerald-400' : 'text-transparent'
                    }`}
                  >
                    {isRightAdded ? '+' : ''}
                  </span>
                  <pre
                    className={`flex-1 px-2 whitespace-pre overflow-x-auto ${
                      isRightAdded
                        ? 'text-emerald-950 dark:text-emerald-100'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {row.rightText ?? ''}
                  </pre>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
