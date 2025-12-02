/**
 * 様々なファイル形式からの問題・解答抽出
 * PDF, Word, Excel, 画像（OCR）に対応
 */

import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';

export interface ParsedContent {
  text: string;
  questions?: Array<{
    majorNumber?: number;
    minorNumber: number;
    questionText?: string;
    answer?: string;
  }>;
  answers?: Map<string, string>;
}

/**
 * PDFファイルをパース
 */
export async function parsePDF(file: File): Promise<ParsedContent> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const data = await pdfParse(buffer);
    
    return {
      text: data.text,
    };
  } catch (error) {
    console.error('PDF parsing error:', error);
    throw new Error('PDFファイルの読み込みに失敗しました');
  }
}

/**
 * Wordファイル（.docx）をパース
 */
export async function parseWord(file: File): Promise<ParsedContent> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    
    return {
      text: result.value,
    };
  } catch (error) {
    console.error('Word parsing error:', error);
    throw new Error('Wordファイルの読み込みに失敗しました');
  }
}

/**
 * Excelファイルをパース
 */
export async function parseExcel(file: File): Promise<ParsedContent> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    
    // 最初のシートを読み込む
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    
    // テキストに変換
    const text = jsonData
      .map((row: any) => Array.isArray(row) ? row.join('\t') : String(row))
      .join('\n');
    
    // 問題と解答を抽出（Excelの構造に応じて調整が必要）
    const questions: Array<{ majorNumber?: number; minorNumber: number; questionText?: string; answer?: string }> = [];
    const answers = new Map<string, string>();
    
    // 一般的なExcel形式: 列A=問題番号, 列B=問題文, 列C=解答
    for (let i = 1; i < jsonData.length; i++) {
      const row = jsonData[i] as any[];
      if (row && row.length >= 2) {
        const questionNum = String(row[0] || '').trim();
        const questionText = String(row[1] || '').trim();
        const answer = row.length >= 3 ? String(row[2] || '').trim() : undefined;
        
        if (questionNum) {
          // 問題番号を解析
          const numMatch = questionNum.match(/(\d+)[\-\.]?(\d+)?/);
          if (numMatch) {
            const majorNum = numMatch[2] ? parseInt(numMatch[1], 10) : undefined;
            const minorNum = parseInt(numMatch[2] || numMatch[1], 10);
            
            questions.push({
              majorNumber: majorNum,
              minorNumber: minorNum,
              questionText,
              answer,
            });
            
            if (answer) {
              const key = majorNum !== undefined ? `${majorNum}-${minorNum}` : minorNum.toString();
              answers.set(key, answer);
            }
          }
        }
      }
    }
    
    return {
      text,
      questions: questions.length > 0 ? questions : undefined,
      answers: answers.size > 0 ? answers : undefined,
    };
  } catch (error) {
    console.error('Excel parsing error:', error);
    throw new Error('Excelファイルの読み込みに失敗しました');
  }
}

/**
 * 画像ファイルをOCRでパース（既存機能を使用）
 */
export async function parseImage(file: File, ocrFunction: (file: File) => Promise<string>): Promise<ParsedContent> {
  try {
    const text = await ocrFunction(file);
    return {
      text,
    };
  } catch (error) {
    console.error('Image OCR error:', error);
    throw new Error('画像のOCR処理に失敗しました');
  }
}

/**
 * ファイルタイプに応じて適切なパーサーを選択
 */
export async function parseFile(
  file: File,
  ocrFunction?: (file: File) => Promise<string>
): Promise<ParsedContent> {
  const fileType = file.type;
  const fileName = file.name.toLowerCase();

  // PDF
  if (fileType === 'application/pdf' || fileName.endsWith('.pdf')) {
    return await parsePDF(file);
  }

  // Word
  if (
    fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    fileName.endsWith('.docx')
  ) {
    return await parseWord(file);
  }

  // Excel
  if (
    fileType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    fileType === 'application/vnd.ms-excel' ||
    fileName.endsWith('.xlsx') ||
    fileName.endsWith('.xls')
  ) {
    return await parseExcel(file);
  }

  // 画像（OCR）
  if (fileType.startsWith('image/') && ocrFunction) {
    return await parseImage(file, ocrFunction);
  }

  throw new Error(`サポートされていないファイル形式です: ${fileType || fileName}`);
}


