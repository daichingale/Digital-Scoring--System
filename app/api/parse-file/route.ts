import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';

export async function POST(request: NextRequest) {
  try {
    // 認証チェック
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json(
        { error: '認証が必要です' },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { error: 'ファイルが提供されていません' },
        { status: 400 }
      );
    }

    const fileType = file.type;
    const fileName = file.name.toLowerCase();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let text = '';
    let questions: Array<{ majorNumber?: number; minorNumber: number; questionText?: string; answer?: string }> | undefined;
    let answers: Record<string, string> | undefined;

    // PDF
    if (fileType === 'application/pdf' || fileName.endsWith('.pdf')) {
      const data = await pdfParse(buffer);
      text = data.text;
      // デバッグ用: 抽出されたテキストの一部をログに出力
      console.log(`[PDF Parse] Extracted text length: ${text.length}`);
      console.log(`[PDF Parse] First 1000 chars:`, text.substring(0, 1000));
      
      // テキストが少ない、または解答らしき内容が見つからない場合
      // 画像として埋め込まれている可能性がある（PythonバックエンドのOCRが必要）
      if (text.length < 100 || !/問|解答|答え|答/i.test(text)) {
        console.log('[PDF Parse] Text extraction insufficient. Image-based PDF may require Python backend OCR.');
      }
    }
    // Word
    else if (
      fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      fileName.endsWith('.docx')
    ) {
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    }
    // Excel
    else if (
      fileType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      fileType === 'application/vnd.ms-excel' ||
      fileName.endsWith('.xlsx') ||
      fileName.endsWith('.xls')
    ) {
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

      text = jsonData
        .map((row: any) => Array.isArray(row) ? row.join('\t') : String(row))
        .join('\n');

      // Excelから問題と解答を抽出
      const extractedQuestions: Array<{ majorNumber?: number; minorNumber: number; questionText?: string; answer?: string }> = [];
      const extractedAnswers: Record<string, string> = {};

      for (let i = 1; i < jsonData.length; i++) {
        const row = jsonData[i] as any[];
        if (row && row.length >= 2) {
          const questionNum = String(row[0] || '').trim();
          const questionText = String(row[1] || '').trim();
          const answer = row.length >= 3 ? String(row[2] || '').trim() : undefined;

          if (questionNum) {
            const numMatch = questionNum.match(/(\d+)[\-\.]?(\d+)?/);
            if (numMatch) {
              const majorNum = numMatch[2] ? parseInt(numMatch[1], 10) : undefined;
              const minorNum = parseInt(numMatch[2] || numMatch[1], 10);

              extractedQuestions.push({
                majorNumber: majorNum,
                minorNumber: minorNum,
                questionText,
                answer,
              });

              if (answer) {
                const key = majorNum !== undefined ? `${majorNum}-${minorNum}` : minorNum.toString();
                extractedAnswers[key] = answer;
              }
            }
          }
        }
      }

      if (extractedQuestions.length > 0) {
        questions = extractedQuestions;
      }
      if (Object.keys(extractedAnswers).length > 0) {
        answers = extractedAnswers;
      }
    } else {
      return NextResponse.json(
        { error: 'サポートされていないファイル形式です' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      text,
      questions,
      answers,
    });
  } catch (error) {
    console.error('File parsing error:', error);
    return NextResponse.json(
      { error: 'ファイルの解析に失敗しました', details: String(error) },
      { status: 500 }
    );
  }
}


