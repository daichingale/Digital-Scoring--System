'use client';

import { useMemo, useState } from 'react';
import { useResultStore } from '@/app/store/resultStore';
import { AuthGuard } from '@/app/components/AuthGuard';

type SortKey = 'classNumber' | 'score' | 'percentage' | 'date';
type SortOrder = 'asc' | 'desc';

function ResultsPageContent() {
  const { results, clearAll } = useResultStore();
  const [classFilter, setClassFilter] = useState<string>('');
  const [testFilter, setTestFilter] = useState<string>('');
  const [sortKey, setSortKey] = useState<SortKey>('classNumber');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  const filtered = useMemo(() => {
    let list = [...results];

    if (classFilter.trim()) {
      const key = classFilter.trim().toLowerCase();
      list = list.filter((r) => (r.className || '').toLowerCase().includes(key));
    }
    if (testFilter.trim()) {
      const key = testFilter.trim().toLowerCase();
      list = list.filter((r) => (r.testName || '').toLowerCase().includes(key));
    }

    list.sort((a, b) => {
      const factor = sortOrder === 'asc' ? 1 : -1;
      if (sortKey === 'classNumber') {
        const aClass = a.className || '';
        const bClass = b.className || '';
        if (aClass === bClass) {
          const an = a.studentNumber ?? 0;
          const bn = b.studentNumber ?? 0;
          return (an - bn) * factor;
        }
        return aClass.localeCompare(bClass, 'ja') * factor;
      }
      if (sortKey === 'score') {
        return (a.earnedPoints - b.earnedPoints) * factor;
      }
      if (sortKey === 'percentage') {
        return (a.percentage - b.percentage) * factor;
      }
      if (sortKey === 'date') {
        return (new Date(a.scoredAt).getTime() - new Date(b.scoredAt).getTime()) * factor;
      }
      return 0;
    });

    return list;
  }, [results, classFilter, testFilter, sortKey, sortOrder]);

  const uniqueClasses = useMemo(
    () =>
      Array.from(
        new Set(
          results
            .map((r) => r.className || '')
            .filter((v) => v && v.trim().length > 0)
        )
      ).sort((a, b) => a.localeCompare(b, 'ja')),
    [results]
  );

  const uniqueTests = useMemo(
    () =>
      Array.from(
        new Set(
          results
            .map((r) => r.testName || '')
            .filter((v) => v && v.trim().length > 0)
        )
      ).sort((a, b) => a.localeCompare(b, 'ja')),
    [results]
  );

  const handleChangeSort = (key: SortKey) => {
    setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    setSortKey(key);
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      alert('エクスポートするデータがありません');
      return;
    }

    const header = [
      'class',
      'number',
      'studentName',
      'testName',
      'earnedPoints',
      'totalPoints',
      'percentage',
      'examDate',
      'scoredAt',
    ];

    const rows = filtered.map((r) => [
      r.className ?? '',
      r.studentNumber ?? '',
      r.studentName ?? '',
      r.testName ?? '',
      r.earnedPoints,
      r.totalPoints,
      r.percentage,
      r.examDate ?? '',
      r.scoredAt,
    ]);

    const lines = [
      header.join(','),
      ...rows.map((cols) =>
        cols
          .map((c) => {
            const v = String(c ?? '');
            // カンマや改行を含む場合はダブルクォートで囲む
            if (v.includes(',') || v.includes('\n') || v.includes('"')) {
              return `"${v.replace(/"/g, '""')}"`;
            }
            return v;
          })
          .join(',')
      ),
    ];

    const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    a.download = `results_${y}${m}${d}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleClearAll = () => {
    if (window.confirm('すべての採点結果を削除しますか？この操作は元に戻せません。')) {
      clearAll();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/60 dark:bg-slate-900">
      <div className="max-w-6xl mx-auto px-4 py-6 md:py-8 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
              採点結果一覧
            </h1>
            <p className="text-xs md:text-sm text-slate-600 dark:text-slate-400 mt-1">
              クラスと番号ごとの採点結果を一覧で確認できます。CSVとしてエクスポートも可能です。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs md:text-sm font-medium hover:bg-sky-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              disabled={filtered.length === 0}
            >
              CSVエクスポート
            </button>
            <button
              onClick={handleClearAll}
              className="inline-flex items-center px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 text-xs md:text-sm hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-900/30"
            >
              全件削除
            </button>
          </div>
        </header>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-4 shadow-sm">
          {/* フィルタ */}
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex flex-col gap-1 text-xs md:text-sm">
              <label className="text-slate-600 dark:text-slate-300">クラスで絞り込み</label>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="min-w-[140px] px-3 py-1.5 border rounded-lg bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs md:text-sm"
              >
                <option value="">すべてのクラス</option>
                {uniqueClasses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1 text-xs md:text-sm">
              <label className="text-slate-600 dark:text-slate-300">テストで絞り込み</label>
              <select
                value={testFilter}
                onChange={(e) => setTestFilter(e.target.value)}
                className="min-w-[160px] px-3 py-1.5 border rounded-lg bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs md:text-sm"
              >
                <option value="">すべてのテスト</option>
                {uniqueTests.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1" />
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {filtered.length} 件 / 合計 {results.length} 件
            </div>
          </div>

          {/* テーブル */}
          <div className="overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="min-w-full text-xs md:text-sm bg-white dark:bg-slate-900">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                <tr>
                  <th
                    className="px-3 py-2 text-left cursor-pointer select-none"
                    onClick={() => handleChangeSort('classNumber')}
                  >
                    クラス / 番号
                  </th>
                  <th className="px-3 py-2 text-left">氏名</th>
                  <th className="px-3 py-2 text-left">テスト名</th>
                  <th
                    className="px-3 py-2 text-right cursor-pointer select-none"
                    onClick={() => handleChangeSort('score')}
                  >
                    得点
                  </th>
                  <th
                    className="px-3 py-2 text-right cursor-pointer select-none"
                    onClick={() => handleChangeSort('percentage')}
                  >
                    正答率
                  </th>
                  <th
                    className="px-3 py-2 text-left cursor-pointer select-none"
                    onClick={() => handleChangeSort('date')}
                  >
                    採点日
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-slate-500 dark:text-slate-400"
                    >
                      まだ採点結果がありません。採点ページでテストを採点すると、ここに表示されます。
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => (
                    <tr
                      key={r.id}
                      className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50/80 dark:hover:bg-slate-800/60"
                    >
                      <td className="px-3 py-2">
                        <div className="flex flex-col">
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {r.className || '-'}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {r.studentNumber != null ? `${r.studentNumber}番` : '番号未設定'}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <span className="text-slate-800 dark:text-slate-100">
                          {r.studentName || '（未入力）'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col">
                          <span className="text-slate-800 dark:text-slate-100">
                            {r.testName || 'テスト名未設定'}
                          </span>
                          {r.templateId && (
                            <span className="text-[11px] text-slate-400">
                              テンプレートID: {r.templateId.slice(0, 6)}…
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span className="font-semibold text-slate-900 dark:text-slate-50">
                          {r.earnedPoints} / {r.totalPoints}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span className="text-slate-800 dark:text-slate-100">
                          {r.percentage.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col text-[11px] text-slate-500 dark:text-slate-400">
                          <span>
                            採点日:{' '}
                            {new Date(r.scoredAt).toLocaleDateString('ja-JP', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                            })}
                          </span>
                          {r.examDate && <span>実施日: {r.examDate}</span>}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <AuthGuard>
      <ResultsPageContent />
    </AuthGuard>
  );
}





