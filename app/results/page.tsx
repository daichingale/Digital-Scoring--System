'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useResultStore } from '@/app/store/resultStore';
import { AuthGuard } from '@/app/components/AuthGuard';
import { ShortcutHelp } from '@/app/components/ShortcutHelp';
import { HelpModal } from '@/app/components/HelpModal';
import { exportToExcel } from '@/app/lib/export/excel';
import { exportToPDF } from '@/app/lib/export/pdf';
import { useUserData } from '@/app/hooks/useUserData';
import { QuestionBasedResultsTable } from '@/app/components/QuestionBasedResultsTable';

type SortKey = 'classNumber' | 'score' | 'percentage' | 'date';
type SortOrder = 'asc' | 'desc';
type ViewMode = 'list' | 'question';

function ResultsPageContent() {
  const { results, clearAll } = useResultStore();
  const { filterByUser } = useUserData();
  const [classFilter, setClassFilter] = useState<string>('');
  const [testFilter, setTestFilter] = useState<string>('');
  const [sortKey, setSortKey] = useState<SortKey>('classNumber');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [viewMode, setViewMode] = useState<ViewMode>('question');
  
  // ユーザーごとのデータ分離
  const userResults = filterByUser(results);

  const filtered = useMemo(() => {
    let list = [...userResults]; // ユーザーごとのデータのみ使用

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
          }, [userResults, classFilter, testFilter, sortKey, sortOrder]);

  const uniqueClasses = useMemo(
    () =>
      Array.from(
        new Set(
          userResults
            .map((r) => r.className || '')
            .filter((v) => v && v.trim().length > 0)
        )
      ).sort((a, b) => a.localeCompare(b, 'ja')),
    [userResults]
  );

  const uniqueTests = useMemo(
    () =>
      Array.from(
        new Set(
          userResults
            .map((r) => r.testName || '')
            .filter((v) => v && v.trim().length > 0)
        )
      ).sort((a, b) => a.localeCompare(b, 'ja')),
    [userResults]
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

    try {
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
    } catch (error) {
      console.error('CSV export error:', error);
      alert('CSVのエクスポートに失敗しました。エラー: ' + (error instanceof Error ? error.message : '不明なエラー'));
    }
  };

  const handleExportExcel = () => {
    if (filtered.length === 0) {
      alert('エクスポートするデータがありません');
      return;
    }

    try {
      exportToExcel(filtered);
    } catch (error) {
      console.error('Excel export error:', error);
      alert('Excelのエクスポートに失敗しました。エラー: ' + (error instanceof Error ? error.message : '不明なエラー'));
    }
  };

  const handleExportPDF = () => {
    if (filtered.length === 0) {
      alert('エクスポートするデータがありません');
      return;
    }

    try {
      exportToPDF(filtered);
    } catch (error) {
      console.error('PDF export error:', error);
      alert('PDFのエクスポートに失敗しました。エラー: ' + (error instanceof Error ? error.message : '不明なエラー'));
    }
  };

  const handleClearAll = () => {
    if (window.confirm('すべての採点結果を削除しますか？この操作は元に戻せません。')) {
      clearAll();
    }
  };

  return (
    <div className="min-h-screen bg-[#1a1a1a]">
      {/* 上部ヘッダー - Ableton Live風 */}
      <div className="sticky top-0 z-50 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors"
            >
              ← トップ
            </Link>
            <Link
              href="/settings"
              className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors"
            >
              設定
            </Link>
            <h1 className="text-base font-semibold text-[#e0e0e0]">採点結果一覧</h1>
                    <span className="text-xs text-[#707070]">
                      {filtered.length}件
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShortcutHelp />
                    <HelpModal />
            <div className="flex items-center gap-1">
              <button
                onClick={handleExportCsv}
                className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                disabled={filtered.length === 0}
                title="CSV形式でエクスポート"
              >
                CSV
              </button>
              <button
                onClick={handleExportExcel}
                className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                disabled={filtered.length === 0}
                title="Excel形式でエクスポート"
              >
                Excel
              </button>
              <button
                onClick={handleExportPDF}
                className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                disabled={filtered.length === 0}
                title="PDF形式でエクスポート"
              >
                PDF
              </button>
            </div>
            <button
              onClick={handleClearAll}
              className="px-3 py-1.5 text-xs border border-[#f87171] text-[#f87171] rounded hover:bg-[#f87171]/10 transition-colors"
            >
              全件削除
            </button>
          </div>
        </div>
      </div>

      {/* メインコンテンツ */}
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-4">

        <section className="bg-[#252525] border border-[#3a3a3a] rounded overflow-hidden">
          {/* フィルタ */}
          <div className="px-4 py-3 border-b border-[#3a3a3a] bg-[#1a1a1a] flex flex-wrap gap-3 items-end">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-[#a0a0a0]">クラスで絞り込み</label>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="min-w-[140px] px-3 py-1.5 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] text-xs focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
              >
                <option value="">すべてのクラス</option>
                {uniqueClasses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-[#a0a0a0]">テストで絞り込み</label>
              <select
                value={testFilter}
                onChange={(e) => {
                  setTestFilter(e.target.value);
                  // テストを選択したら問題ごとの表形式に自動切り替え
                  if (e.target.value) {
                    setViewMode('question');
                  }
                }}
                className="min-w-[160px] px-3 py-1.5 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] text-xs focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
              >
                <option value="">すべてのテスト</option>
                {uniqueTests.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-[#a0a0a0]">表示形式</label>
              <div className="flex gap-1">
                <button
                  onClick={() => setViewMode('question')}
                  className={`px-3 py-1.5 text-xs rounded transition-colors ${
                    viewMode === 'question'
                      ? 'bg-[#ff764d] text-white'
                      : 'bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#444444]'
                  }`}
                >
                  問題ごと
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 text-xs rounded transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[#ff764d] text-white'
                      : 'bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#444444]'
                  }`}
                >
                  一覧
                </button>
              </div>
            </div>
          </div>

          {/* テーブル */}
          {viewMode === 'question' ? (
            <QuestionBasedResultsTable results={filtered} testName={testFilter || undefined} />
          ) : (
          <div className="overflow-auto">
            <table className="min-w-full text-xs">
              <thead className="bg-[#1a1a1a] text-[#a0a0a0] border-b border-[#3a3a3a]">
                <tr>
                  <th
                    className="px-3 py-2 text-left cursor-pointer select-none hover:text-[#e0e0e0] transition-colors"
                    onClick={() => handleChangeSort('classNumber')}
                  >
                    クラス / 番号 {sortKey === 'classNumber' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th className="px-3 py-2 text-left">氏名</th>
                  <th className="px-3 py-2 text-left">テスト名</th>
                  <th
                    className="px-3 py-2 text-right cursor-pointer select-none hover:text-[#e0e0e0] transition-colors"
                    onClick={() => handleChangeSort('score')}
                  >
                    得点 {sortKey === 'score' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th
                    className="px-3 py-2 text-right cursor-pointer select-none hover:text-[#e0e0e0] transition-colors"
                    onClick={() => handleChangeSort('percentage')}
                  >
                    正答率 {sortKey === 'percentage' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th
                    className="px-3 py-2 text-left cursor-pointer select-none hover:text-[#e0e0e0] transition-colors"
                    onClick={() => handleChangeSort('date')}
                  >
                    採点日 {sortKey === 'date' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-[#707070]"
                    >
                      まだ採点結果がありません。採点ページでテストを採点すると、ここに表示されます。
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => (
                    <tr
                      key={r.id}
                      className="border-t border-[#3a3a3a] hover:bg-[#2d2d2d] transition-colors"
                    >
                      <td className="px-3 py-2">
                        <div className="flex flex-col">
                          <span className="font-medium text-[#e0e0e0]">
                            {r.className || '-'}
                          </span>
                          <span className="text-[10px] text-[#707070]">
                            {r.studentNumber != null ? `${r.studentNumber}番` : '番号未設定'}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <span className="text-[#a0a0a0]">
                          {r.studentName || '（未入力）'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col">
                          <span className="text-[#e0e0e0]">
                            {r.testName || 'テスト名未設定'}
                          </span>
                          {r.templateId && (
                            <span className="text-[9px] text-[#707070]">
                              テンプレートID: {r.templateId.slice(0, 6)}…
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span className="font-semibold text-[#ff764d]">
                          {r.earnedPoints} / {r.totalPoints}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span className="text-[#e0e0e0]">
                          {r.percentage.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col text-[10px] text-[#707070]">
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
          )}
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





