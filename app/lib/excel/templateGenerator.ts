/**
 * Excelテンプレート生成・読み込み機能
 * Smarky形式のExcelファイルを生成・編集
 */

import * as XLSX from 'xlsx';
import { AnswerTemplate, AnswerItem } from '@/app/store/answerTemplateStore';

/**
 * Excelテンプレートを生成してダウンロード
 */
export function downloadExcelTemplate(template: AnswerTemplate): void {
  // ワークブックを作成
  const workbook = XLSX.utils.book_new();

  // 問題シートを作成
  const questionData: any[][] = [
    ['問題番号', '大問番号', '小問番号', '問題文', '解答', '配点'],
  ];

  for (const answer of template.answers) {
    questionData.push([
      answer.majorNumber !== undefined
        ? `${answer.majorNumber}-${answer.questionNumber}`
        : answer.questionNumber.toString(),
      answer.majorNumber || '',
      answer.questionNumber,
      '', // 問題文（編集可能）
      answer.answer,
      answer.points || 1,
    ]);
  }

  const questionSheet = XLSX.utils.aoa_to_sheet(questionData);
  XLSX.utils.book_append_sheet(workbook, questionSheet, '問題');

  // メタデータシートを作成
  const metaData: any[][] = [
    ['項目', '値'],
    ['テンプレート名', template.name],
    ['説明', template.description || ''],
    ['問題数', template.answers.length],
    ['満点', template.totalPoints],
    ['作成日', template.createdAt.toISOString()],
  ];

  const metaSheet = XLSX.utils.aoa_to_sheet(metaData);
  XLSX.utils.book_append_sheet(workbook, metaSheet, 'メタデータ');

  // ファイルをダウンロード
  const fileName = `${template.name.replace(/[^\w\s-]/g, '')}_テンプレート.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

/**
 * Excelファイルからテンプレートを読み込む
 */
export function loadTemplateFromExcel(file: File): Promise<Omit<AnswerTemplate, 'id' | 'createdAt' | 'updatedAt'>> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data) {
          reject(new Error('ファイルの読み込みに失敗しました'));
          return;
        }

        const workbook = XLSX.read(data, { type: 'binary' });
        
        // 問題シートを読み込む
        let questionSheet = workbook.Sheets['問題'];
        if (!questionSheet) {
          // 最初のシートを使用
          questionSheet = workbook.Sheets[workbook.SheetNames[0]];
        }

        const jsonData = XLSX.utils.sheet_to_json(questionSheet, { header: 1, defval: '' }) as any[][];

        if (jsonData.length < 2) {
          reject(new Error('有効なデータが見つかりませんでした'));
          return;
        }

        // メタデータシートを読み込む
        let templateName = 'インポートされたテンプレート';
        let description = '';
        
        const metaSheet = workbook.Sheets['メタデータ'];
        if (metaSheet) {
          const metaData = XLSX.utils.sheet_to_json(metaSheet, { header: 1, defval: '' }) as any[][];
          for (const row of metaData) {
            if (row[0] === 'テンプレート名' && row[1]) {
              templateName = String(row[1]);
            }
            if (row[0] === '説明' && row[1]) {
              description = String(row[1]);
            }
          }
        }

        // 問題データを解析
        const answers: AnswerItem[] = [];
        let totalPoints = 0;

        // ヘッダー行をスキップ
        for (let i = 1; i < jsonData.length; i++) {
          const row = jsonData[i];
          if (!row || row.length < 4) continue;

          const questionNum = String(row[0] || '').trim();
          const majorNum = row[1] !== undefined && row[1] !== '' ? Number(row[1]) : undefined;
          const minorNum = Number(row[2] || row[0] || 0);
          const questionText = String(row[3] || '').trim();
          const answer = String(row[4] || '').trim();
          const points = row[5] !== undefined && row[5] !== '' ? Number(row[5]) : 1;

          if (!answer) continue;

          // 問題番号を解析（"1-1" 形式の場合）
          let finalMajorNum = majorNum;
          let finalMinorNum = minorNum;

          if (questionNum && !majorNum && questionNum.includes('-')) {
            const parts = questionNum.split('-');
            if (parts.length === 2) {
              finalMajorNum = parseInt(parts[0], 10);
              finalMinorNum = parseInt(parts[1], 10);
            }
          }

          answers.push({
            majorNumber: finalMajorNum,
            questionNumber: finalMinorNum,
            answer,
            points,
          });

          totalPoints += points;
        }

        if (answers.length === 0) {
          reject(new Error('解答が見つかりませんでした'));
          return;
        }

        resolve({
          name: templateName,
          description: description || undefined,
          answers,
          totalPoints,
        });
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => {
      reject(new Error('ファイルの読み込みに失敗しました'));
    };

    reader.readAsBinaryString(file);
  });
}

/**
 * 空のExcelテンプレートを生成
 */
export function downloadEmptyTemplate(): void {
  const workbook = XLSX.utils.book_new();

  // 問題シート
  const questionData: any[][] = [
    ['問題番号', '大問番号', '小問番号', '問題文', '解答', '配点'],
    ['1', '', 1, '', 'A', 1],
    ['2', '', 2, '', 'B', 1],
    ['3', '', 3, '', 'C', 1],
  ];

  const questionSheet = XLSX.utils.aoa_to_sheet(questionData);
  XLSX.utils.book_append_sheet(workbook, questionSheet, '問題');

  // メタデータシート
  const metaData: any[][] = [
    ['項目', '値'],
    ['テンプレート名', '新規テンプレート'],
    ['説明', ''],
    ['問題数', 3],
    ['満点', 3],
  ];

  const metaSheet = XLSX.utils.aoa_to_sheet(metaData);
  XLSX.utils.book_append_sheet(workbook, metaSheet, 'メタデータ');

  XLSX.writeFile(workbook, 'テンプレート.xlsx');
}


