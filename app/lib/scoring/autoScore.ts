/**
 * 自動採点機能
 * OCR結果と解答テンプレートを比較して自動採点
 */

import { AnswerTemplate, AnswerItem } from '@/app/store/answerTemplateStore';
import { extractQuestionNumber, createQuestionKey, parseQuestionKey } from '@/app/lib/parsers/questionParser';

export interface ScoringResult {
  majorNumber?: number;
  questionNumber: number;
  correctAnswer: string;
  studentAnswer: string;
  isCorrect: boolean;
  points: number;
  earnedPoints: number;
  confidence?: number; // マッチング信頼度 (0-1)
  similarity?: number; // 類似度 (0-1)
  // 自動採点か手動か、確認済みかどうか
  source?: 'auto' | 'manual';
  verified?: boolean;
}

export interface AutoScoreResult {
  totalPoints: number;
  earnedPoints: number;
  percentage: number;
  results: ScoringResult[];
  errors: string[]; // 読み取りエラーなど
}

/**
 * レイアウト情報（枠の位置）を使ってOCR結果から解答を抽出
 * @param ocrText OCR結果のテキスト
 * @param ocrAnnotations OCR結果の座標情報（Google Cloud Vision APIの形式）
 * @param layoutInfo レイアウト情報（正規化された座標）
 */
export function extractAnswersFromLayout(
  ocrText: string,
  ocrAnnotations: any[] | null,
  layoutInfo: {
    layoutType: string;
    containerSize: { width: number; height: number };
    normalizedBoxes: Array<{
      id: string;
      majorNumber?: number;
      questionNumber: number;
      xNorm: number;
      yNorm: number;
      widthNorm: number;
      heightNorm: number;
    }>;
  } | null
): Map<string, string> {
  const answers = new Map<string, string>();

  // レイアウト情報がない場合は従来の方法で抽出
  if (!layoutInfo || !ocrAnnotations || ocrAnnotations.length === 0) {
    return extractAnswersFromOCR(ocrText);
  }

  const { containerSize, normalizedBoxes } = layoutInfo;

  // 各枠に対して、その領域内のテキストを抽出
  for (const box of normalizedBoxes) {
    const boxX = box.xNorm * containerSize.width;
    const boxY = box.yNorm * containerSize.height;
    const boxWidth = box.widthNorm * containerSize.width;
    const boxHeight = box.heightNorm * containerSize.height;

    // OCR結果の座標情報から、この枠内のテキストを抽出
    const textsInBox: string[] = [];

    for (const annotation of ocrAnnotations) {
      if (!annotation.boundingPoly || !annotation.boundingPoly.vertices) {
        continue;
      }

      const vertices = annotation.boundingPoly.vertices;
      if (vertices.length < 2) continue;

      // バウンディングボックスの中心点を計算
      const centerX = vertices.reduce((sum: number, v: any) => sum + (v.x || 0), 0) / vertices.length;
      const centerY = vertices.reduce((sum: number, v: any) => sum + (v.y || 0), 0) / vertices.length;

      // 枠内にあるかチェック
      if (
        centerX >= boxX &&
        centerX <= boxX + boxWidth &&
        centerY >= boxY &&
        centerY <= boxY + boxHeight
      ) {
        const text = annotation.description || '';
        if (text.trim()) {
          textsInBox.push(text.trim());
        }
      }
    }

    // 枠内のテキストを結合
    const answerText = textsInBox.join(' ').trim();

    if (answerText) {
      const key = createQuestionKey(box.majorNumber, box.questionNumber);
      answers.set(key, normalizeAnswer(answerText));
    }
  }

  return answers;
}

/**
 * OCR結果から解答を抽出（従来の方法）
 * 大問・小問番号と解答のペアを抽出する
 */
export function extractAnswersFromOCR(ocrText: string): Map<string, string> {
  const answers = new Map<string, string>();
  const lines = ocrText.split('\n');
  
  let currentMajorNumber: number | undefined;
  
  for (const line of lines) {
    // 大問の検出
    const majorMatch = line.match(/大問\s*(\d+)/);
    if (majorMatch) {
      currentMajorNumber = parseInt(majorMatch[1], 10);
      continue;
    }
    
    // パターン1: "大問1 (1) A" または "1-1: A"
    const pattern1 = /(?:大問\s*(\d+)[\s\-\(（](\d+)[\)）]|(\d+)[\-\.](\d+))[:：]\s*([A-Za-z0-9あ-んア-ン一-龯]+)/;
    let match = line.match(pattern1);
    if (match) {
      const majorNum = match[1] ? parseInt(match[1], 10) : (match[3] ? parseInt(match[3], 10) : currentMajorNumber);
      const minorNum = parseInt(match[2] || match[4] || '0', 10);
      const answer = match[5].trim();
      if (minorNum > 0 && answer) {
        const key = createQuestionKey(majorNum, minorNum);
        answers.set(key, normalizeAnswer(answer));
      }
      continue;
    }
    
    // パターン2: "問題1: A" または "1. A" 形式
    const pattern2 = /(?:問題|問|Q)?\s*(\d+)[:：.]\s*([A-Za-z0-9あ-んア-ン一-龯]+)/;
    match = line.match(pattern2);
    if (match) {
      const questionNum = parseInt(match[1], 10);
      const answer = match[2].trim();
      if (questionNum > 0 && answer) {
        const key = currentMajorNumber !== undefined 
          ? createQuestionKey(currentMajorNumber, questionNum)
          : questionNum.toString();
        answers.set(key, normalizeAnswer(answer));
      }
      continue;
    }
    
    // パターン3: 行ごとに "1 A" 形式
    const pattern3 = /^(\d+)\s+([A-Za-z0-9あ-んア-ン一-龯]+)/;
    match = line.match(pattern3);
    if (match) {
      const questionNum = parseInt(match[1], 10);
      const answer = match[2].trim();
      if (questionNum > 0 && answer) {
        const key = currentMajorNumber !== undefined 
          ? createQuestionKey(currentMajorNumber, questionNum)
          : questionNum.toString();
        answers.set(key, normalizeAnswer(answer));
      }
    }
  }
  
  return answers;
}

/**
 * 記号を正規化（○×、◯✕など）
 * 注意: ✓や✔はOに変換しない（別の記号として扱う）
 */
function normalizeSymbols(text: string): string {
  return text
    // ○、◯ → O（✓や✔は変換しない）
    .replace(/[○◯]/g, 'O')
    // ×、✗、✕、✖ → X
    .replace(/[×✗✕✖]/g, 'X')
    // 全角数字 → 半角数字
    .replace(/[０-９]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xFEE0))
    // 全角英字 → 半角英字
    .replace(/[Ａ-Ｚａ-ｚ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xFEE0));
}

/**
 * 数字の表記を統一（漢数字、全角数字など）
 */
function normalizeNumbers(text: string): string {
  // 漢数字の変換マップ
  const kanjiNumbers: { [key: string]: string } = {
    '零': '0', '一': '1', '二': '2', '三': '3', '四': '4',
    '五': '5', '六': '6', '七': '7', '八': '8', '九': '9',
    '十': '10', '百': '100', '千': '1000', '万': '10000',
  };

  let normalized = text;
  
  // 簡単な漢数字変換（一桁のみ）
  for (const [kanji, num] of Object.entries(kanjiNumbers)) {
    if (kanji.length === 1 && num.length === 1) {
      normalized = normalized.replace(new RegExp(kanji, 'g'), num);
    }
  }
  
  return normalized;
}

/**
 * 解答を正規化（大文字小文字、スペース、全角半角、記号、数字の統一）
 */
function normalizeAnswer(answer: string): string {
  return normalizeNumbers(
    normalizeSymbols(
      answer
        .trim()
        .replace(/\s+/g, ' ') // 複数のスペースを1つに
        .replace(/[　]/g, ' ') // 全角スペースを半角に
        .toUpperCase() // 大文字に統一
    )
  );
}

/**
 * Levenshtein距離を計算（文字列の類似度）
 */
function levenshteinDistance(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;
  const matrix: number[][] = [];

  // 初期化
  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  // 動的プログラミングで距離を計算
  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,      // 削除
        matrix[i][j - 1] + 1,      // 挿入
        matrix[i - 1][j - 1] + cost // 置換
      );
    }
  }

  return matrix[len1][len2];
}

/**
 * 文字列の類似度を計算（0-1の範囲）
 */
function calculateSimilarity(str1: string, str2: string): number {
  if (str1 === str2) return 1.0;
  if (str1.length === 0 || str2.length === 0) return 0.0;

  const maxLen = Math.max(str1.length, str2.length);
  const distance = levenshteinDistance(str1, str2);
  return 1 - distance / maxLen;
}

/**
 * 解答を比較（柔軟なマッチング）と類似度計算
 */
function compareAnswers(
  correct: string,
  student: string,
  strict: boolean = false
): { isCorrect: boolean; similarity: number; confidence: number } {
  const normalizedCorrect = normalizeAnswer(correct);
  const normalizedStudent = normalizeAnswer(student);
  
  // 類似度を計算
  const similarity = calculateSimilarity(normalizedCorrect, normalizedStudent);
  
  if (strict) {
    const isCorrect = normalizedCorrect === normalizedStudent;
    return {
      isCorrect,
      similarity,
      confidence: isCorrect ? 1.0 : 0.0,
    };
  }
  
  // 柔軟な比較
  // 1. 完全一致
  if (normalizedCorrect === normalizedStudent) {
    return {
      isCorrect: true,
      similarity: 1.0,
      confidence: 1.0,
    };
  }
  
  // 2. 類似度が高い（0.9以上）
  if (similarity >= 0.9) {
    return {
      isCorrect: true,
      similarity,
      confidence: similarity,
    };
  }
  
  // 3. 部分一致（学生の解答が正解を含む、またはその逆）
  if (normalizedCorrect.includes(normalizedStudent) || normalizedStudent.includes(normalizedCorrect)) {
    const partialConfidence = Math.min(
      normalizedStudent.length / normalizedCorrect.length,
      normalizedCorrect.length / normalizedStudent.length
    );
    return {
      isCorrect: true,
      similarity,
      confidence: Math.max(similarity, partialConfidence * 0.8),
    };
  }
  
  // 4. 数字の比較（"42" と "42.0" など）
  const correctNum = parseFloat(normalizedCorrect);
  const studentNum = parseFloat(normalizedStudent);
  if (!isNaN(correctNum) && !isNaN(studentNum)) {
    const numDiff = Math.abs(correctNum - studentNum);
    const numSimilarity = numDiff < 0.01 ? 1.0 : Math.max(0, 1 - numDiff / Math.max(Math.abs(correctNum), 1));
    return {
      isCorrect: numDiff < 0.01,
      similarity: numSimilarity,
      confidence: numSimilarity,
    };
  }
  
  // 5. 類似度が中程度（0.7以上）で、短い文字列の場合は許容
  if (similarity >= 0.7 && normalizedCorrect.length <= 3 && normalizedStudent.length <= 3) {
    return {
      isCorrect: true,
      similarity,
      confidence: similarity * 0.9,
    };
  }
  
  return {
    isCorrect: false,
    similarity,
    confidence: similarity,
  };
}

/**
 * 記号1文字問題かどうかを判定
 * - アルファベット（大文字・小文字は区別）
 * - 数字
 * - ひらがな / カタカナ
 */
function isSymbolQuestion(correctAnswer: string): boolean {
  const trimmed = correctAnswer.trim();
  if (trimmed.length !== 1) return false;
  // アルファベット, 数字, ひらがな, カタカナのみを対象
  return /[A-Za-z0-9ぁ-んァ-ン]/.test(trimmed);
}

/**
 * 記号1文字用の前処理
 * - 全角英数 → 半角（大文字小文字はそのまま）
 * - 全角スペース → 半角スペース
 * - 前後のスペース除去
 */
function normalizeForSymbolOneChar(text: string): string {
  let normalized = text
    .replace(/[　]/g, ' ')
    .trim();

  // 全角数字 → 半角数字
  normalized = normalized.replace(/[０-９]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0xFEE0),
  );

  // 全角英字 → 半角英字（大文字・小文字はそのまま維持）
  normalized = normalized.replace(/[Ａ-Ｚａ-ｚ]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0xFEE0),
  );

  return normalized;
}

/**
 * 記号1文字問題用の比較（大文字・小文字、ひらがな/カタカナを区別）
 */
function compareSymbolAnswers(
  correct: string,
  student: string,
): { isCorrect: boolean; similarity: number; confidence: number } {
  const normCorrect = normalizeForSymbolOneChar(correct);
  const normStudent = normalizeForSymbolOneChar(student);

  const correctChar = normCorrect.charAt(0) || '';
  const studentChar = normStudent.charAt(0) || '';

  const isCorrect = correctChar !== '' && correctChar === studentChar;
  return {
    isCorrect,
    similarity: isCorrect ? 1.0 : 0.0,
    confidence: isCorrect ? 1.0 : 0.0,
  };
}

/**
 * 自動採点を実行
 * - OCRテキストのみ、またはレイアウト情報＋座標付きOCR結果を使って解答抽出
 */
export function autoScore(
  ocrText: string,
  template: AnswerTemplate,
  strictMode: boolean = false,
  ocrAnnotations?: any[] | null,
  layoutInfo?: {
    layoutType: string;
    containerSize: { width: number; height: number };
    normalizedBoxes: Array<{
      id: string;
      majorNumber?: number;
      questionNumber: number;
      xNorm: number;
      yNorm: number;
      widthNorm: number;
      heightNorm: number;
    }>;
  } | null,
): AutoScoreResult {
  const studentAnswers =
    layoutInfo && ocrAnnotations && ocrAnnotations.length > 0
      ? extractAnswersFromLayout(ocrText, ocrAnnotations, layoutInfo)
      : extractAnswersFromOCR(ocrText);
  const results: ScoringResult[] = [];
  const errors: string[] = [];
  
  let totalPoints = 0;
  let earnedPoints = 0;
  
  for (const answerItem of template.answers) {
    const questionKey = createQuestionKey(answerItem.majorNumber, answerItem.questionNumber);
    const correctAnswer = answerItem.answer;
    const points = answerItem.points || 1;
    
    totalPoints += points;
    
    const studentAnswer = studentAnswers.get(questionKey);
    
    if (!studentAnswer) {
      // 解答が見つからない
      const questionLabel = answerItem.majorNumber !== undefined
        ? `大問${answerItem.majorNumber} (${answerItem.questionNumber})`
        : `問題${answerItem.questionNumber}`;
      
      results.push({
        majorNumber: answerItem.majorNumber,
        questionNumber: answerItem.questionNumber,
        correctAnswer,
        studentAnswer: '(未回答)',
        isCorrect: false,
        points,
        earnedPoints: 0,
        source: 'auto',
        verified: false,
      });
      errors.push(`${questionLabel}: 解答が見つかりませんでした`);
      continue;
    }
    
    // 記号1文字問題かどうかを判定
    const isSymbol = isSymbolQuestion(correctAnswer);

    const comparison = isSymbol
      ? compareSymbolAnswers(correctAnswer, studentAnswer)
      : compareAnswers(correctAnswer, studentAnswer, strictMode);
    const { isCorrect, similarity, confidence } = comparison;
    
    // 部分点の自動計算
    let earned = 0;
    if (isSymbol) {
      // 記号1文字問題は部分点なし（○ or ×）
      earned = isCorrect ? points : 0;
    } else {
      if (isCorrect) {
        earned = points;
      } else {
        // 部分点の計算ロジック
        const normalizedCorrect = normalizeAnswer(correctAnswer);
        const normalizedStudent = normalizeAnswer(studentAnswer);
        
        // 1. 類似度が90%以上: 満点
        if (similarity >= 0.9) {
          earned = points;
        }
        // 2. 類似度が70%以上: 類似度に応じた部分点（最大90%）
        else if (similarity >= 0.7) {
          earned = Math.round(points * similarity * 0.9);
        }
        // 3. 類似度が50%以上: 類似度に応じた部分点（最大70%）
        else if (similarity >= 0.5) {
          earned = Math.round(points * similarity * 0.7);
        }
        // 4. 部分一致: 正解の一部が含まれている場合
        else if (normalizedCorrect.includes(normalizedStudent) || normalizedStudent.includes(normalizedCorrect)) {
          const partialRatio = Math.min(
            normalizedStudent.length / normalizedCorrect.length,
            normalizedCorrect.length / normalizedStudent.length
          );
          earned = Math.round(points * partialRatio * 0.5); // 最大50%の部分点
        }
        // 5. 数字が近い場合（数値問題）
        else {
          const correctNum = parseFloat(normalizedCorrect);
          const studentNum = parseFloat(normalizedStudent);
          if (!isNaN(correctNum) && !isNaN(studentNum) && correctNum !== 0) {
            const numDiff = Math.abs(correctNum - studentNum);
            const numRatio = Math.max(0, 1 - numDiff / Math.abs(correctNum));
            if (numRatio >= 0.5) {
              earned = Math.round(points * numRatio * 0.6); // 最大60%の部分点
            }
          }
        }
      }
    }
    
    earnedPoints += earned;
    
    results.push({
      majorNumber: answerItem.majorNumber,
      questionNumber: answerItem.questionNumber,
      correctAnswer,
      studentAnswer,
      isCorrect,
      points,
      earnedPoints: earned,
      similarity: Math.round(similarity * 1000) / 1000, // 小数点3桁まで
      confidence: Math.round(confidence * 1000) / 1000,
      source: 'auto',
      verified: false,
    });
  }
  
  const percentage = totalPoints > 0 ? (earnedPoints / totalPoints) * 100 : 0;
  
  return {
    totalPoints,
    earnedPoints,
    percentage: Math.round(percentage * 100) / 100,
    results,
    errors,
  };
}

/**
 * 解答テンプレートを簡単に作成するヘルパー関数
 */
export function createSimpleTemplate(
  name: string,
  answers: string[],
  pointsPerQuestion: number = 1
): Omit<AnswerTemplate, 'id' | 'createdAt' | 'updatedAt'> {
  const answerItems: AnswerItem[] = answers.map((answer, index) => ({
    questionNumber: index + 1,
    answer: answer.trim(),
    points: pointsPerQuestion,
  }));
  
  const totalPoints = answerItems.reduce((sum, item) => sum + (item.points || 1), 0);
  
  return {
    name,
    answers: answerItems,
    totalPoints,
  };
}

