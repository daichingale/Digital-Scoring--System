import * as XLSX from 'xlsx';
import { ResultRecord } from '@/app/store/resultStore';

/**
 * 採点結果をExcel形式でエクスポート
 */
export function exportToExcel(results: ResultRecord[], filename?: string): void {
  // ワークシート用のデータを準備
  const data = results.map((r) => ({
    'クラス': r.className ?? '',
    '番号': r.studentNumber ?? '',
    '氏名': r.studentName ?? '',
    'テスト名': r.testName ?? '',
    '得点': r.earnedPoints,
    '満点': r.totalPoints,
    '正答率(%)': r.percentage.toFixed(1),
    '実施日': r.examDate ?? '',
    '採点日': new Date(r.scoredAt).toLocaleDateString('ja-JP'),
  }));

  // ワークブックを作成
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);

  // 列幅を調整
  const colWidths = [
    { wch: 15 }, // クラス
    { wch: 8 },  // 番号
    { wch: 20 }, // 氏名
    { wch: 25 }, // テスト名
    { wch: 10 }, // 得点
    { wch: 10 }, // 満点
    { wch: 12 }, // 正答率
    { wch: 12 }, // 実施日
    { wch: 12 }, // 採点日
  ];
  ws['!cols'] = colWidths;

  // ワークシートを追加
  XLSX.utils.book_append_sheet(wb, ws, '採点結果');

  // ファイル名を生成
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const file = filename || `results_${y}${m}${d}.xlsx`;

  // Excelファイルをダウンロード
  XLSX.writeFile(wb, file);
}


