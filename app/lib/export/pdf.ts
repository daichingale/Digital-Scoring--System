import { jsPDF } from 'jspdf';
import { ResultRecord } from '@/app/store/resultStore';

/**
 * 採点結果をPDF形式でエクスポート
 */
export function exportToPDF(results: ResultRecord[], filename?: string): void {
  const doc = new jsPDF({
    orientation: 'landscape', // 横向き
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const startY = margin + 10;
  let currentY = startY;

  // タイトル
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('採点結果一覧', pageWidth / 2, currentY, { align: 'center' });
  currentY += 10;

  // 日付
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const now = new Date();
  doc.text(
    `出力日時: ${now.toLocaleString('ja-JP')}`,
    pageWidth - margin,
    currentY,
    { align: 'right' }
  );
  currentY += 8;

  // テーブルヘッダー
  const headers = ['クラス', '番号', '氏名', 'テスト名', '得点', '満点', '正答率', '実施日', '採点日'];
  const colWidths = [25, 15, 30, 35, 15, 15, 20, 25, 25];
  const colPositions = [margin];
  for (let i = 1; i < colWidths.length; i++) {
    colPositions.push(colPositions[i - 1] + colWidths[i - 1]);
  }

  // ヘッダー行の描画
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setFillColor(240, 240, 240);
  doc.rect(margin, currentY, pageWidth - margin * 2, 8, 'F');
  
  headers.forEach((header, i) => {
    doc.text(header, colPositions[i] + 2, currentY + 5);
  });
  currentY += 8;

  // データ行の描画
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  
  results.forEach((r, index) => {
    // ページを超える場合は新しいページを作成
    if (currentY > pageHeight - 20) {
      doc.addPage();
      currentY = margin + 10;
      
      // ヘッダーを再描画
      doc.setFont('helvetica', 'bold');
      doc.setFillColor(240, 240, 240);
      doc.rect(margin, currentY, pageWidth - margin * 2, 8, 'F');
      headers.forEach((header, i) => {
        doc.text(header, colPositions[i] + 2, currentY + 5);
      });
      currentY += 8;
      doc.setFont('helvetica', 'normal');
    }

    const row = [
      r.className ?? '',
      r.studentNumber?.toString() ?? '',
      r.studentName ?? '',
      r.testName ?? '',
      r.earnedPoints.toString(),
      r.totalPoints.toString(),
      `${r.percentage.toFixed(1)}%`,
      r.examDate ?? '',
      new Date(r.scoredAt).toLocaleDateString('ja-JP'),
    ];

    // 交互に背景色を変更
    if (index % 2 === 0) {
      doc.setFillColor(250, 250, 250);
      doc.rect(margin, currentY, pageWidth - margin * 2, 6, 'F');
    }

    row.forEach((cell, i) => {
      // 長いテキストは切り詰め
      const maxWidth = colWidths[i] - 4;
      let text = cell;
      if (doc.getTextWidth(text) > maxWidth) {
        text = doc.splitTextToSize(text, maxWidth)[0] + '...';
      }
      doc.text(text, colPositions[i] + 2, currentY + 4);
    });

    currentY += 6;
  });

  // 統計情報を追加（最後のページに）
  if (results.length > 0) {
    const total = results.length;
    const avgScore = results.reduce((sum, r) => sum + r.earnedPoints, 0) / total;
    const avgPercentage = results.reduce((sum, r) => sum + r.percentage, 0) / total;
    const maxScore = Math.max(...results.map((r) => r.earnedPoints));
    const minScore = Math.min(...results.map((r) => r.earnedPoints));

    // 新しいページに統計を追加
    doc.addPage();
    currentY = margin + 10;
    
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('統計情報', pageWidth / 2, currentY, { align: 'center' });
    currentY += 15;

    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(`総件数: ${total}件`, margin + 5, currentY);
    currentY += 8;
    doc.text(`平均得点: ${avgScore.toFixed(1)}点`, margin + 5, currentY);
    currentY += 8;
    doc.text(`平均正答率: ${avgPercentage.toFixed(1)}%`, margin + 5, currentY);
    currentY += 8;
    doc.text(`最高点: ${maxScore}点`, margin + 5, currentY);
    currentY += 8;
    doc.text(`最低点: ${minScore}点`, margin + 5, currentY);
  }

  // ファイル名を生成
  const exportDate = new Date();
  const y = exportDate.getFullYear();
  const m = String(exportDate.getMonth() + 1).padStart(2, '0');
  const d = String(exportDate.getDate()).padStart(2, '0');
  const file = filename || `results_${y}${m}${d}.pdf`;

  // PDFファイルをダウンロード
  doc.save(file);
}

